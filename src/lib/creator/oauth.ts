import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  creatorAccessTokens,
  creatorMcpAudit,
  creatorOauthClients,
  creatorOauthCodes,
  users,
} from "@/db/schema";
import { sha256Hex } from "@/lib/security";
import { siteBase } from "@/lib/seo/site";

/**
 * OAuth 2.1 + PKCE issuing and verification for the Creator MCP.
 *
 * This server is both the authorization server and the resource server, so
 * every credential accepted at POST /mcp/creator is minted here: no foreign
 * tokens are accepted and no token is passed through to anything else. Only
 * sha256(token) ever reaches D1, mirroring the user_sessions discipline.
 *
 * Audience binding (RFC 8707): the only resource we issue for is
 * `${origin}/mcp/creator`. Token requests may carry a `resource` parameter —
 * when present it must equal that value, and tokens are only ever usable at
 * that endpoint by construction.
 */

export const CREATOR_SCOPES = [
  "articles:read",
  "articles:write",
  "articles:publish",
  "calendar:read",
  "calendar:write",
] as const;
export type CreatorScope = (typeof CREATOR_SCOPES)[number];

export const DEFAULT_SCOPE = CREATOR_SCOPES.join(" ");

const AUTH_CODE_TTL_SECONDS = 600;
const ACCESS_TOKEN_TTL_SECONDS = 12 * 60 * 60;
const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;
const LAST_USED_WRITE_INTERVAL_MS = 5 * 60 * 1000;

const TOKEN_PREFIX = {
  access: "bs_at_",
  refresh: "bs_rt_",
  pat: "bs_pat_",
} as const;

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function randomToken(prefix: string) {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return `${prefix}${bytesToHex(bytes)}`;
}

function isoFromNow(seconds: number) {
  return new Date(Date.now() + seconds * 1000).toISOString();
}

/* -------------------------------------------------------------------------- */
/* Endpoints and metadata                                                     */
/* -------------------------------------------------------------------------- */

export function creatorResourceUri() {
  return `${siteBase()}/mcp/creator`;
}

/**
 * RFC 8707 audience check. MCP clients send `resource` on the authorization
 * and token requests; when present it must name this server and nothing else,
 * otherwise a token minted here could be aimed at a different audience.
 * Absence is tolerated for older clients (Gemini does not send it today) —
 * the issued token is still unusable anywhere except /mcp/creator.
 */
export function resourceParamValid(value: string) {
  if (!value) return true;
  return value.replace(/\/+$/, "") === creatorResourceUri();
}

export function creatorEndpoints() {
  const base = siteBase();
  return {
    issuer: base,
    resource: `${base}/mcp/creator`,
    authorization: `${base}/mcp/creator/authorize`,
    token: `${base}/mcp/creator/token`,
    register: `${base}/mcp/creator/register`,
    resourceMetadata: `${base}/.well-known/oauth-protected-resource/mcp/creator`,
    serviceDocs: `${base}/creator-mcp`,
  };
}

/** RFC 9728 Protected Resource Metadata for POST /mcp/creator. */
export function protectedResourceMetadata() {
  const endpoints = creatorEndpoints();
  return {
    resource: endpoints.resource,
    authorization_servers: [endpoints.issuer],
    resource_name: "BlackStudy Creator MCP",
    // Raster first: several connector consoles render SVG as a broken tile.
    logo_uri: `${endpoints.issuer}/creator-mcp/blackstudy-icon-512.png`,
    bearer_methods_supported: ["header"],
    scopes_supported: [...CREATOR_SCOPES],
    resource_documentation: endpoints.serviceDocs,
  };
}

/** RFC 8414 Authorization Server Metadata. PKCE S256 only, no implicit flow. */
export function authorizationServerMetadata() {
  const endpoints = creatorEndpoints();
  return {
    issuer: endpoints.issuer,
    authorization_endpoint: endpoints.authorization,
    token_endpoint: endpoints.token,
    registration_endpoint: endpoints.register,
    revocation_endpoint: `${endpoints.issuer}/mcp/creator/revoke`,
    service_documentation: endpoints.serviceDocs,
    logo_uri: `${endpoints.issuer}/creator-mcp/blackstudy-icon-512.png`,
    scopes_supported: [...CREATOR_SCOPES],
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none", "client_secret_post"],
    revocation_endpoint_auth_methods_supported: ["none", "client_secret_post"],
  };
}

/* -------------------------------------------------------------------------- */
/* Clients (dynamic registration)                                             */
/* -------------------------------------------------------------------------- */

function parseRedirectUris(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function isLoopbackUrl(url: URL) {
  return (
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]")
  );
}

/**
 * OAuth 2.1 allows only https or loopback http redirect URIs, and the spec
 * requires an exact match against the registered value — no prefix or wildcard
 * comparison, which is what stops redirect-based code theft.
 */
export function validateRedirectUri(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "Redirect URI must be an absolute URL.";
  }
  if (url.hash) return "Redirect URI must not contain a fragment.";
  const loopback = isLoopbackUrl(url);
  if (url.protocol !== "https:" && !loopback) {
    return "Redirect URI must use https (or http://localhost for local clients).";
  }
  if (url.protocol === "http:" && !loopback) {
    return "Only localhost may use http redirect URIs.";
  }
  return null;
}

export type RegisteredClient = {
  id: string;
  name: string;
  secretHash: string | null;
  redirectUris: string[];
};

export async function registerClient(input: {
  name: string;
  redirectUris: string[];
  confidential: boolean;
}): Promise<{ client: RegisteredClient; clientSecret?: string }> {
  if (!input.name.trim()) throw new Error("client_name is required.");
  if (input.redirectUris.length === 0) throw new Error("redirect_uris must not be empty.");
  if (input.redirectUris.length > 10) throw new Error("Too many redirect URIs.");
  for (const uri of input.redirectUris) {
    const issue = validateRedirectUri(uri);
    if (issue) throw new Error(`${issue} (${uri})`);
  }

  const id = `bs_client_${bytesToHex(crypto.getRandomValues(new Uint8Array(16)))}`;
  let clientSecret: string | undefined;
  let secretHash: string | null = null;
  if (input.confidential) {
    clientSecret = randomToken("bs_cs_");
    secretHash = await sha256Hex(clientSecret);
  }

  const db = await getDb();
  await db.insert(creatorOauthClients).values({
    id,
    name: input.name.trim().slice(0, 80),
    secretHash,
    redirectUris: JSON.stringify(input.redirectUris),
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
  });

  const client: RegisteredClient = {
    id,
    name: input.name.trim().slice(0, 80),
    secretHash,
    redirectUris: input.redirectUris,
  };
  return clientSecret ? { client, clientSecret } : { client };
}

export async function getClient(clientId: string): Promise<RegisteredClient | null> {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(creatorOauthClients)
    .where(eq(creatorOauthClients.id, clientId))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    secretHash: row.secretHash,
    redirectUris: parseRedirectUris(row.redirectUris),
  };
}

/**
 * Loopback redirects are the one exception to exact matching. RFC 8252 §7.3
 * lets a native client listen on an ephemeral port, and Claude Code / mcp-remote
 * rely on it: the registered `http://127.0.0.1:33418/callback` must still match
 * the same client on `:41297`. Host, path and query remain exact.
 */
export function redirectUriMatches(client: RegisteredClient, redirectUri: string) {
  if (client.redirectUris.includes(redirectUri)) return true;

  let presented: URL;
  try {
    presented = new URL(redirectUri);
  } catch {
    return false;
  }
  if (!isLoopbackUrl(presented)) return false;

  return client.redirectUris.some((registered) => {
    try {
      const candidate = new URL(registered);
      return (
        isLoopbackUrl(candidate) &&
        candidate.hostname === presented.hostname &&
        candidate.pathname === presented.pathname &&
        candidate.search === presented.search
      );
    } catch {
      return false;
    }
  });
}

export async function clientSecretMatches(client: RegisteredClient, secret: string | undefined) {
  if (!client.secretHash) return secret === undefined || secret === "";
  if (!secret) return false;
  return (await sha256Hex(secret)) === client.secretHash;
}

export async function touchClient(clientId: string) {
  const db = await getDb();
  await db
    .update(creatorOauthClients)
    .set({ lastUsedAt: new Date().toISOString() })
    .where(eq(creatorOauthClients.id, clientId))
    .catch(() => undefined);
}

/* -------------------------------------------------------------------------- */
/* Authorization codes (PKCE S256, single use)                                */
/* -------------------------------------------------------------------------- */

export async function issueAuthorizationCode(input: {
  clientId: string;
  userId: string;
  redirectUri: string;
  scope: string;
  codeChallenge: string;
}): Promise<string> {
  const db = await getDb();
  const code = randomToken("bs_code_");
  await db.insert(creatorOauthCodes).values({
    // The code travels in a URL; only its hash sits in D1. A database dump
    // therefore cannot be replayed before the ten-minute window closes.
    id: await sha256Hex(code),
    clientId: input.clientId,
    userId: input.userId,
    redirectUri: input.redirectUri,
    scope: input.scope,
    codeChallenge: input.codeChallenge,
    expiresAt: isoFromNow(AUTH_CODE_TTL_SECONDS),
    usedAt: null,
    createdAt: new Date().toISOString(),
  });
  return code;
}

async function base64UrlSha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * Burns the code in the same UPDATE that claims it, so two parallel redemptions
 * cannot both win. PKCE failure still consumes the code: an attacker who
 * guessed it gets nothing and the legitimate exchange is invalidated rather
 * than left open for a second try.
 */
export async function redeemAuthorizationCode(input: {
  code: string;
  clientId: string;
  redirectUri: string;
  codeVerifier: string;
}): Promise<{ userId: string; scope: string } | { error: string }> {
  const db = await getDb();
  const now = new Date().toISOString();
  const [claimed] = await db
    .update(creatorOauthCodes)
    .set({ usedAt: now })
    .where(and(eq(creatorOauthCodes.id, await sha256Hex(input.code)), isNull(creatorOauthCodes.usedAt)))
    .returning();

  if (!claimed) return { error: "invalid_grant" };
  if (claimed.clientId !== input.clientId) return { error: "invalid_grant" };
  if (claimed.redirectUri !== input.redirectUri) return { error: "invalid_grant" };
  if (Date.parse(claimed.expiresAt) <= Date.now()) return { error: "invalid_grant" };
  if (input.codeVerifier.length < 43 || input.codeVerifier.length > 128) {
    return { error: "invalid_grant" };
  }
  const computed = await base64UrlSha256(input.codeVerifier);
  if (computed !== claimed.codeChallenge) return { error: "invalid_grant" };
  return { userId: claimed.userId, scope: claimed.scope };
}

/* -------------------------------------------------------------------------- */
/* Tokens                                                                     */
/* -------------------------------------------------------------------------- */

export type IssuedTokens = {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  scope: string;
};

async function insertToken(row: {
  kind: "access" | "refresh";
  clientId: string | null;
  userId: string;
  scope: string;
  expiresAt: string | null;
}) {
  const db = await getDb();
  const token = randomToken(TOKEN_PREFIX[row.kind]);
  const id = crypto.randomUUID();
  await db.insert(creatorAccessTokens).values({
    id,
    tokenHash: await sha256Hex(token),
    kind: row.kind,
    clientId: row.clientId,
    userId: row.userId,
    scope: row.scope,
    expiresAt: row.expiresAt,
    revokedAt: null,
    lastUsedAt: null,
    createdAt: new Date().toISOString(),
  });
  return { id, token };
}

export async function issueTokenPair(input: {
  userId: string;
  clientId: string;
  scope: string;
}): Promise<IssuedTokens> {
  const access = await insertToken({
    kind: "access",
    clientId: input.clientId,
    userId: input.userId,
    scope: input.scope,
    expiresAt: isoFromNow(ACCESS_TOKEN_TTL_SECONDS),
  });
  const refresh = await insertToken({
    kind: "refresh",
    clientId: input.clientId,
    userId: input.userId,
    scope: input.scope,
    expiresAt: isoFromNow(REFRESH_TOKEN_TTL_SECONDS),
  });
  return {
    accessToken: access.token,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    refreshToken: refresh.token,
    scope: input.scope,
  };
}

/**
 * Refresh grant with Google-style "Persistent Linking".
 *
 * Gemini's Connected Apps guide is explicit: on `grant_type=refresh_token`
 * the server must return the *same* refresh token with an extended expiry,
 * not rotate it — rotating breaks their linking and forces the user to
 * re-authenticate. So the presented refresh row is kept alive and only its
 * window slides forward; a new access token is minted alongside.
 *
 * The blast radius of a stolen refresh token stays bounded because tokens are
 * stored hashed, expire after `REFRESH_TOKEN_TTL_SECONDS` of disuse, and can
 * be revoked instantly (revoke endpoint, /creator-mcp, or account ban).
 * OAuth 2.1 rotation is offered only for clients that explicitly ask for it
 * via `rotate=true`, which no Google surface does.
 */
export async function refreshAccessToken(input: {
  refreshToken: string;
  clientId: string;
  rotate?: boolean;
}): Promise<IssuedTokens | { error: string }> {
  const db = await getDb();
  const hash = await sha256Hex(input.refreshToken);
  const [row] = await db
    .select()
    .from(creatorAccessTokens)
    .where(eq(creatorAccessTokens.tokenHash, hash))
    .limit(1);

  if (!row || row.kind !== "refresh") return { error: "invalid_grant" };
  if (row.clientId !== input.clientId) return { error: "invalid_grant" };

  const now = new Date().toISOString();
  if (row.revokedAt) {
    // Replay of an already-revoked refresh token: burn everything this client
    // holds for the user so a thief cannot keep using a stale copy.
    await db
      .update(creatorAccessTokens)
      .set({ revokedAt: now })
      .where(
        and(
          eq(creatorAccessTokens.userId, row.userId),
          eq(creatorAccessTokens.clientId, input.clientId),
          isNull(creatorAccessTokens.revokedAt),
        ),
      );
    return { error: "invalid_grant" };
  }
  if (!row.expiresAt || Date.parse(row.expiresAt) <= Date.now()) {
    return { error: "invalid_grant" };
  }

  const access = await insertToken({
    kind: "access",
    clientId: input.clientId,
    userId: row.userId,
    scope: row.scope,
    expiresAt: isoFromNow(ACCESS_TOKEN_TTL_SECONDS),
  });

  if (input.rotate) {
    await db
      .update(creatorAccessTokens)
      .set({ revokedAt: now })
      .where(eq(creatorAccessTokens.id, row.id));
    const refresh = await insertToken({
      kind: "refresh",
      clientId: input.clientId,
      userId: row.userId,
      scope: row.scope,
      expiresAt: isoFromNow(REFRESH_TOKEN_TTL_SECONDS),
    });
    return {
      accessToken: access.token,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      refreshToken: refresh.token,
      scope: row.scope,
    };
  }

  await db
    .update(creatorAccessTokens)
    .set({ expiresAt: isoFromNow(REFRESH_TOKEN_TTL_SECONDS) })
    .where(eq(creatorAccessTokens.id, row.id));

  return {
    accessToken: access.token,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    refreshToken: input.refreshToken,
    scope: row.scope,
  };
}

export async function revokeTokenRow(tokenId: string, userId: string) {
  const db = await getDb();
  await db
    .update(creatorAccessTokens)
    .set({ revokedAt: new Date().toISOString() })
    .where(and(eq(creatorAccessTokens.id, tokenId), eq(creatorAccessTokens.userId, userId)));
}

export async function revokeAllForUser(userId: string) {
  const db = await getDb();
  await db
    .update(creatorAccessTokens)
    .set({ revokedAt: new Date().toISOString() })
    .where(and(eq(creatorAccessTokens.userId, userId), isNull(creatorAccessTokens.revokedAt)));
}

/* -------------------------------------------------------------------------- */
/* Bearer verification at the MCP endpoint                                    */
/* -------------------------------------------------------------------------- */

export type AuthenticatedActor = {
  tokenId: string;
  userId: string;
  username: string;
  name: string;
  role: "member" | "trusted" | "banned";
  verifiedBadge: boolean;
  scope: Set<string>;
  kind: "access" | "pat";
  clientId: string | null;
};

function parseScope(raw: string) {
  return new Set(raw.split(/\s+/).filter(Boolean));
}

/**
 * Resolves `Authorization: Bearer …` to the acting user. Expired, revoked and
 * banned cases return null; the route turns that into a 401/403 challenge.
 * `last_used_at` is written at most once every five minutes so a chatty client
 * does not turn every tool call into an extra UPDATE.
 */
export async function verifyBearerToken(
  header: string | null,
): Promise<AuthenticatedActor | "expired" | null> {
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return null;
  const raw = match[1]!.trim();
  if (!raw.startsWith("bs_at_") && !raw.startsWith("bs_pat_")) return null;

  const db = await getDb();
  const hash = await sha256Hex(raw);
  const [row] = await db
    .select({
      token: creatorAccessTokens,
      user: {
        id: users.id,
        username: users.username,
        name: users.name,
        role: users.role,
        verifiedBadge: users.verifiedBadge,
      },
    })
    .from(creatorAccessTokens)
    .innerJoin(users, eq(creatorAccessTokens.userId, users.id))
    .where(eq(creatorAccessTokens.tokenHash, hash))
    .limit(1);

  if (!row) return null;
  if (row.token.kind !== "access" && row.token.kind !== "pat") return null;
  if (row.token.revokedAt) return null;
  if (row.token.expiresAt && Date.parse(row.token.expiresAt) <= Date.now()) return "expired";
  if (row.user.role === "banned") return null;

  const lastUsed = row.token.lastUsedAt ? Date.parse(row.token.lastUsedAt) : 0;
  if (Date.now() - lastUsed > LAST_USED_WRITE_INTERVAL_MS) {
    await db
      .update(creatorAccessTokens)
      .set({ lastUsedAt: new Date().toISOString() })
      .where(eq(creatorAccessTokens.id, row.token.id))
      .catch(() => undefined);
  }

  return {
    tokenId: row.token.id,
    userId: row.user.id,
    username: row.user.username,
    name: row.user.name,
    role: row.user.role,
    verifiedBadge: Boolean(row.user.verifiedBadge),
    scope: parseScope(row.token.scope),
    kind: row.token.kind === "pat" ? "pat" : "access",
    clientId: row.token.clientId,
  };
}

export function hasScope(actor: AuthenticatedActor, scope: CreatorScope) {
  return actor.scope.has(scope);
}

/* -------------------------------------------------------------------------- */
/* Personal access tokens (manual setup, no OAuth dance)                      */
/* -------------------------------------------------------------------------- */

export async function createPersonalToken(userId: string): Promise<string> {
  const token = randomToken(TOKEN_PREFIX.pat);
  const db = await getDb();
  await db.insert(creatorAccessTokens).values({
    id: crypto.randomUUID(),
    tokenHash: await sha256Hex(token),
    kind: "pat",
    clientId: null,
    userId,
    scope: DEFAULT_SCOPE,
    expiresAt: null,
    revokedAt: null,
    lastUsedAt: null,
    createdAt: new Date().toISOString(),
  });
  return token;
}

export type PersonalTokenSummary = {
  id: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

export async function listPersonalTokens(userId: string): Promise<PersonalTokenSummary[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: creatorAccessTokens.id,
      createdAt: creatorAccessTokens.createdAt,
      lastUsedAt: creatorAccessTokens.lastUsedAt,
      revokedAt: creatorAccessTokens.revokedAt,
    })
    .from(creatorAccessTokens)
    .where(and(eq(creatorAccessTokens.userId, userId), eq(creatorAccessTokens.kind, "pat")))
    .orderBy(sql`${creatorAccessTokens.createdAt} desc`)
    .limit(20);
  return rows;
}

/**
 * Revokes a personal token. The user id is part of the WHERE clause so a
 * crafted token id from someone else's account can never be revoked through
 * this path; the caller only ever sees its own rows.
 */
export async function revokePersonalToken(userId: string, tokenId: string) {
  const db = await getDb();
  const now = new Date().toISOString();
  const result = await db
    .update(creatorAccessTokens)
    .set({ revokedAt: now })
    .where(
      and(
        eq(creatorAccessTokens.id, tokenId),
        eq(creatorAccessTokens.userId, userId),
        eq(creatorAccessTokens.kind, "pat"),
        isNull(creatorAccessTokens.revokedAt),
      ),
    )
    .returning({ id: creatorAccessTokens.id });
  if (result.length > 0) {
    await auditCreatorEvent({ userId, event: "token_revoked", detail: "personal token" });
  }
  return result.length > 0;
}

/* -------------------------------------------------------------------------- */
/* Audit                                                                      */
/* -------------------------------------------------------------------------- */

export async function auditCreatorEvent(input: {
  userId: string;
  tokenId?: string | null;
  event:
    | "oauth_granted"
    | "pat_granted"
    | "token_revoked"
    | "draft_saved"
    | "article_published"
    | "article_scheduled"
    | "image_uploaded"
    | "file_uploaded"
    | "material_submitted"
    | "profile_updated"
    | "avatar_uploaded";
  detail?: string;
}) {
  const db = await getDb();
  await db
    .insert(creatorMcpAudit)
    .values({
      id: crypto.randomUUID(),
      userId: input.userId,
      tokenId: input.tokenId ?? null,
      event: input.event,
      detail: input.detail ? input.detail.slice(0, 300) : null,
      createdAt: new Date().toISOString(),
    })
    .catch(() => undefined);
}
