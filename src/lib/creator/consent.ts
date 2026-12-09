import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  CREATOR_SCOPES,
  auditCreatorEvent,
  creatorEndpoints,
  getClient,
  issueAuthorizationCode,
  redirectUriMatches,
  resourceParamValid,
  validateRedirectUri,
} from "@/lib/creator/oauth";

/**
 * Consent-screen logic for /mcp/creator/authorize.
 *
 * Kept out of the route so the page component and the form handler share one
 * parse path and the validation rules cannot drift between them.
 */

export type AuthorizeValues = {
  clientId: string;
  redirectUri: string;
  scope: string;
  codeChallenge: string;
  state: string;
  /** RFC 8707 audience the client asked for, empty when it sent none. */
  resource: string;
  /** Where to send the user back after a hard failure (login, bad request). */
  returnTo: string;
};

/**
 * Google's custom-app flow sends an encrypted `state` blob that is well past
 * 512 bytes. State is never stored server-side: it is echoed back verbatim, so
 * the cap only guards against absurd payloads. 8 KB leaves room for the long
 * Google value and still keeps the redirect URL within browser limits.
 */
const MAX_STATE = 8192;

export function authorizeFormValues(payload: Record<string, unknown>):
  | { ok: true; values: AuthorizeValues }
  | { ok: false; error: string } {
  const read = (key: string) => {
    const raw = payload[key];
    return typeof raw === "string" ? raw.trim() : "";
  };

  const clientId = read("client_id");
  const redirectUri = read("redirect_uri");
  const scope = read("scope");
  const codeChallenge = read("code_challenge");
  const codeChallengeMethod = read("code_challenge_method");
  const responseType = read("response_type");
  const state = read("state");
  const resource = read("resource");
  const returnTo = read("return_to");

  if (!clientId || !redirectUri) {
    return { ok: false, error: "client_id and redirect_uri are required." };
  }
  if (responseType && responseType !== "code") {
    return { ok: false, error: "Only response_type=code is supported." };
  }
  if (codeChallengeMethod && codeChallengeMethod.toUpperCase() !== "S256") {
    return { ok: false, error: "Only PKCE S256 is supported." };
  }
  if (!resourceParamValid(resource)) {
    return { ok: false, error: "resource does not identify this MCP server." };
  }
  if (!codeChallenge || codeChallenge.length < 43 || codeChallenge.length > 128) {
    return { ok: false, error: "A PKCE code_challenge (S256, 43-128 chars) is required." };
  }
  if (state.length > MAX_STATE) {
    return { ok: false, error: "state is too long." };
  }

  const redirectIssue = validateRedirectUri(redirectUri);
  if (redirectIssue) return { ok: false, error: redirectIssue };

  const requested = scope.split(/\s+/).filter((item) =>
    (CREATOR_SCOPES as readonly string[]).includes(item),
  );
  const resolvedScope = Array.from(new Set(requested.length > 0 ? requested : CREATOR_SCOPES)).join(" ");

  return {
    ok: true,
    values: {
      clientId,
      redirectUri,
      scope: resolvedScope,
      codeChallenge,
      state,
      resource,
      returnTo: sanitizeReturnTo(returnTo),
    },
  };
}

/** Only same-site paths come back through the consent form. */
function sanitizeReturnTo(value: string) {
  if (value.startsWith("/") && !value.startsWith("//")) return value.slice(0, 300);
  return "/creator-mcp";
}

/**
 * Validates the client against its registered redirect URI and mints the
 * single-use code. Failures never redirect: echoing an error to an arbitrary
 * redirect_uri would hand the reason to whoever crafted the request.
 */
export async function issueCodeForUser(
  userId: string,
  values: AuthorizeValues,
): Promise<{ ok: true; redirect: string } | { ok: false; error: string }> {
  const client = await getClient(values.clientId);
  if (!client) return { ok: false, error: "Unknown OAuth client. Register it first." };
  if (!redirectUriMatches(client, values.redirectUri)) {
    return { ok: false, error: "redirect_uri is not registered for this client." };
  }

  const db = await getDb();
  const [account] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!account) return { ok: false, error: "Account not found." };
  if (account.role === "banned") return { ok: false, error: "This account cannot authorize apps." };

  const code = await issueAuthorizationCode({
    clientId: client.id,
    userId,
    redirectUri: values.redirectUri,
    scope: values.scope,
    codeChallenge: values.codeChallenge,
  });

  await auditCreatorEvent({
    userId,
    event: "oauth_granted",
    detail: `${client.name} · ${values.scope}`,
  });

  const redirect = new URL(values.redirectUri);
  redirect.searchParams.set("code", code);
  if (values.state) redirect.searchParams.set("state", values.state);
  // RFC 9207: identify the authorization server so a client cannot be tricked
  // into redeeming a code minted by a different issuer (mix-up attack).
  redirect.searchParams.set("iss", creatorEndpoints().issuer);
  return { ok: true, redirect: redirect.toString() };
}
