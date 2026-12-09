import { getCurrentUser } from "@/lib/auth";
import { CREATOR_SCOPES, getClient, resourceParamValid } from "@/lib/creator/oauth";
import { absoluteUrl } from "@/lib/seo/site";
import { ConsentCard } from "@/components/creator/consent-card";

export const dynamic = "force-dynamic";

/**
 * GET /mcp/creator/authorize — the OAuth consent screen.
 *
 * This is the only page in the whole Creator MCP flow a human ever sees: the
 * AI client opens it, the user signs in (or already is), confirms, and is
 * bounced back to the client with a PKCE code. Everything else — token
 * refresh, tool calls, publishing — happens without them.
 */

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pick(params: Record<string, string | string[] | undefined>, key: string): string {
  const value = params[key];
  return typeof value === "string" ? value : "";
}

export default async function AuthorizePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;

  const clientId = pick(params, "client_id");
  const redirectUri = pick(params, "redirect_uri");
  const codeChallenge = pick(params, "code_challenge");
  const codeChallengeMethod = pick(params, "code_challenge_method");
  const state = pick(params, "state");
  const scope = pick(params, "scope");
  const resource = pick(params, "resource");

  if (!clientId || !redirectUri || !codeChallenge) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center px-6 py-16">
        <h1 className="font-serif text-3xl tracking-tight">Incomplete authorization request</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          The app that sent you here did not include <code>client_id</code>,{" "}
          <code>redirect_uri</code> and <code>code_challenge</code>. Close this tab and reconnect
          from the app instead.
        </p>
        <a className="mt-6 w-fit text-sm underline underline-offset-4" href="/creator-mcp">
          About the Creator MCP
        </a>
      </main>
    );
  }

  if (codeChallengeMethod && codeChallengeMethod !== "S256") {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center px-6 py-16">
        <h1 className="font-serif text-3xl tracking-tight">Unsupported PKCE method</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          BlackStudy only accepts <code>S256</code>. The app requested{" "}
          <code>{codeChallengeMethod}</code>, so the connection was refused.
        </p>
      </main>
    );
  }

  const client = await getClient(clientId);
  if (!client || !client.redirectUris.includes(redirectUri)) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center px-6 py-16">
        <h1 className="font-serif text-3xl tracking-tight">Unknown app</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          No registered app matches this request. If you pasted a URL by hand, start again from
          the app&apos;s connector settings.
        </p>
      </main>
    );
  }

  const user = await getCurrentUser();
  const requestedScopes = (scope || CREATOR_SCOPES.join(" "))
    .split(/\s+/)
    .filter((item) => (CREATOR_SCOPES as readonly string[]).includes(item));

  // RFC 8707: if the client declared a resource it must be this MCP server.
  // A mismatch means the token would be sent somewhere we do not control.
  const resourceMismatch = !resourceParamValid(resource);

  return (
    <ConsentCard
      clientName={client.name}
      signedIn={Boolean(user)}
      userName={user?.name ?? ""}
      username={user?.username ?? ""}
      scopes={requestedScopes}
      returnTo={`/mcp/creator/authorize?${new URLSearchParams(
        Object.fromEntries(
          Object.entries({
            client_id: clientId,
            redirect_uri: redirectUri,
            code_challenge: codeChallenge,
            code_challenge_method: codeChallengeMethod || "S256",
            state,
            scope: requestedScopes.join(" "),
            resource,
          }).filter(([, value]) => value !== ""),
        ),
      ).toString()}`}
      form={{
        clientId,
        redirectUri,
        codeChallenge,
        state,
        scope: requestedScopes.join(" "),
        resource,
      }}
      resourceMismatch={resourceMismatch}
      privacyUrl={absoluteUrl("/privacy")}
    />
  );
}
