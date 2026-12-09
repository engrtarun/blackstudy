import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { creatorAccessTokens } from "@/db/schema";
import { apiRateLimit } from "@/lib/api/response";
import {
  auditCreatorEvent,
  clientSecretMatches,
  creatorResourceUri,
  getClient,
  issueTokenPair,
  redeemAuthorizationCode,
  refreshAccessToken,
  resourceParamValid,
  revokeTokenRow,
  touchClient,
} from "@/lib/creator/oauth";
import { sha256Hex } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * POST /mcp/creator/token — OAuth 2.1 token endpoint (RFC 6749 §3.2).
 *
 * Supported grants: `authorization_code` (PKCE S256 required) and
 * `refresh_token` (persistent: same refresh token, extended expiry, per
 * Google's Connected Apps "Persistent Linking"). `client_secret` is optional:
 * public clients (Claude Desktop, mcp-remote, Cursor) send none, confidential
 * ones must. Also accepts `token_type_hint=access_token` for RFC 7009
 * revocation, so an AI client can disconnect without the user opening the site.
 */

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type, authorization",
  "x-content-type-options": "nosniff",
} as const;

function oauthError(status: number, code: string, description?: string) {
  const body = description ? { error: code, error_description: description } : { error: code };
  return NextResponse.json(body, {
    status,
    headers: { ...CORS, "cache-control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  // The token endpoint is the one credential-minting surface: keep it tight.
  const limited = await apiRateLimit("mcp:token", 30, 60);
  if (limited) return limited;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return oauthError(400, "invalid_request", "Expected an application/x-www-form-urlencoded body.");
  }
  const field = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value.trim() : "";
  };

  const grantType = field("grant_type");
  const clientId = field("client_id");
  const clientSecret = field("client_secret") || undefined;

  if (!clientId) return oauthError(400, "invalid_request", "client_id is required.");

  const client = await getClient(clientId);
  if (!client) return oauthError(401, "invalid_client", "Unknown client.");
  if (!(await clientSecretMatches(client, clientSecret))) {
    return oauthError(401, "invalid_client", "Client authentication failed.");
  }

  // RFC 8707: validate the audience when the client declares one.
  const resource = field("resource");
  if (!resourceParamValid(resource)) {
    return oauthError(
      400,
      "invalid_target",
      `resource must be ${creatorResourceUri()} when provided.`,
    );
  }

  if (grantType === "authorization_code") {
    const code = field("code");
    const redirectUri = field("redirect_uri");
    const codeVerifier = field("code_verifier");
    if (!code || !redirectUri || !codeVerifier) {
      return oauthError(400, "invalid_request", "code, redirect_uri and code_verifier are required.");
    }
    // PKCE is mandatory here (OAuth 2.1); no plain/none challenge is accepted.
    if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(codeVerifier)) {
      return oauthError(400, "invalid_request", "code_verifier must be 43-128 PKCE characters.");
    }

    const redeemed = await redeemAuthorizationCode({ code, clientId, redirectUri, codeVerifier });
    if ("error" in redeemed) {
      return oauthError(400, redeemed.error, "The authorization code is invalid, expired or already used.");
    }

    const tokens = await issueForUser(redeemed.userId, clientId, redeemed.scope);
    await touchClient(clientId);
    return NextResponse.json(tokens, { headers: { ...CORS, "cache-control": "no-store" } });
  }

  if (grantType === "refresh_token") {
    const refreshToken = field("refresh_token");
    if (!refreshToken) return oauthError(400, "invalid_request", "refresh_token is required.");
    const rotated = await refreshAccessToken({ refreshToken, clientId });
    if ("error" in rotated) {
      return oauthError(400, rotated.error, "The refresh token is invalid, expired or revoked.");
    }
    await touchClient(clientId);
    return NextResponse.json(rotated, { headers: { ...CORS, "cache-control": "no-store" } });
  }

  if (grantType === "urn:ietf:params:oauth:grant-type:token-introspection") {
    return oauthError(400, "unsupported_grant_type", "Use DELETE with token=… for revocation.");
  }

  return oauthError(400, "unsupported_grant_type", `Unsupported grant_type: ${grantType || "(empty)"}.`);
}

/** RFC 7009 single-token revocation. Unknown tokens still return 200. */
export async function DELETE(request: NextRequest) {
  const limited = await apiRateLimit("mcp:token", 30, 60);
  if (limited) return limited;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return oauthError(400, "invalid_request", "Expected a form body.");
  }
  const read = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const token = read("token");
  const clientId = read("client_id");
  if (!token || !clientId) return oauthError(400, "invalid_request", "token and client_id are required.");

  const client = await getClient(clientId);
  if (!client) return oauthError(401, "invalid_client", "Unknown client.");
  const secret = read("client_secret") || undefined;
  if (!(await clientSecretMatches(client, secret))) {
    return oauthError(401, "invalid_client", "Client authentication failed.");
  }

  await revokeByRawToken(token);
  return new Response(null, { status: 200, headers: { ...CORS, "cache-control": "no-store" } });
}

export function GET() {
  return new Response("Token endpoint. POST grant_type=authorization_code or refresh_token.", {
    status: 405,
    headers: { ...CORS, allow: "POST, DELETE, OPTIONS", "content-type": "text/plain; charset=utf-8" },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

/* -------------------------------------------------------------------------- */
/* Local helpers                                                              */
/* -------------------------------------------------------------------------- */

async function issueForUser(userId: string, clientId: string, scope: string) {
  const tokens = await issueTokenPair({ userId, clientId, scope });
  await auditCreatorEvent({
    userId,
    event: "oauth_granted",
    detail: `token endpoint · ${scope}`,
  });
  return {
    access_token: tokens.accessToken,
    token_type: "Bearer",
    expires_in: tokens.expiresIn,
    refresh_token: tokens.refreshToken,
    scope: tokens.scope,
  };
}

async function revokeByRawToken(token: string) {
  try {
    const db = await getDb();
    const hash = await sha256Hex(token);
    const [row] = await db
      .select({ id: creatorAccessTokens.id, userId: creatorAccessTokens.userId })
      .from(creatorAccessTokens)
      .where(eq(creatorAccessTokens.tokenHash, hash))
      .limit(1);
    if (!row) return;
    await revokeTokenRow(row.id, row.userId);
    await auditCreatorEvent({ userId: row.userId, event: "token_revoked", detail: "revocation endpoint" });
  } catch {
    // RFC 7009: revocation failures are not reported to the caller.
  }
}
