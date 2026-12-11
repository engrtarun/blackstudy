import "server-only";
import { cookies, headers } from "next/headers";
import { and, eq, gt, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { userSessions, users } from "@/db/schema";
import { safeEqual, sha256Hex } from "@/lib/security";
import {
  captureSessionMetadata,
  type SessionAuthMethod,
} from "@/lib/session-metadata";
import { AUTH_GEN_COOKIE } from "@/lib/cache/auth-gen";

export const USER_COOKIE = "bs_user";
const ACCOUNT_COOKIE_PREFIX = "bs_account_";
const USER_SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
/** How long a password confirmation unlocks device management. */
export const SESSION_REAUTH_TTL_MS = 15 * 60 * 1000;
// Cloudflare Workers Web Crypto supports PBKDF2 up to 100,000 iterations.
const PBKDF2_ITERATIONS = 100_000;
const encoder = new TextEncoder();

export function isReauthFresh(value: string | null | undefined, now = Date.now()) {
  if (!value) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && now - time <= SESSION_REAUTH_TTL_MS;
}


export type SessionUser = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  phone: string | null;
  googleId: string | null;
  hasPassword: boolean;
  avatarUrl: string | null;
  avatarUrlSecondary: string | null;
  bio: string | null;
  gender: string | null;
  pronouns: string | null;
  website: string | null;
  location: string | null;
  socialLinks: string;
  verifiedBadge: boolean;
  yellowBadge: boolean;
  role: "member" | "trusted" | "banned";
  createdAt: string;
};

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string) {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function randomTokenHex(byteLength = 32) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function derivePbkdf2(password: string, salt: Uint8Array, iterations: number) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt.buffer.slice(salt.byteOffset, salt.byteOffset + salt.byteLength) as ArrayBuffer,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256,
  );
  return new Uint8Array(derived);
}

export async function hashPassword(password: string) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hash = await derivePbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(hash)}`;
}

export async function verifyPassword(password: string, storedHash: string | null | undefined) {
  if (!storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number.parseInt(parts[1] ?? "", 10);
  if (!Number.isFinite(iterations) || iterations < 10_000 || iterations > 200_000) return false;
  const salt = hexToBytes(parts[2] ?? "");
  const expected = hexToBytes(parts[3] ?? "");
  if (!salt || !expected) return false;
  const derived = await derivePbkdf2(password, salt, iterations);
  return safeEqual(derived, expected);
}

async function setUserSessionCookie(cookieValue: string) {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const store = await cookies();
  store.set(USER_COOKIE, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: !local,
    path: "/",
    maxAge: USER_SESSION_TTL_SECONDS,
  });
}

async function setRememberedAccountCookie(sessionId: string, cookieValue: string) {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const store = await cookies();
  store.set(`${ACCOUNT_COOKIE_PREFIX}${sessionId}`, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: !local,
    path: "/",
    maxAge: USER_SESSION_TTL_SECONDS,
  });
  const aliases = store.getAll()
    .filter((cookie) => cookie.name.startsWith(ACCOUNT_COOKIE_PREFIX) && cookie.name !== `${ACCOUNT_COOKIE_PREFIX}${sessionId}`)
    .sort((a, b) => a.name.localeCompare(b.name));
  while (aliases.length >= 8) {
    const oldest = aliases.shift();
    if (oldest) await removeRememberedAccountCookie(oldest.name.slice(ACCOUNT_COOKIE_PREFIX.length));
  }
}

async function removeRememberedAccountCookie(sessionId: string) {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const store = await cookies();
  store.set(`${ACCOUNT_COOKIE_PREFIX}${sessionId}`, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: !local,
    path: "/",
    maxAge: 0,
  });
}

/** Public wrapper for actions that revoke a session outside this module. */
export async function clearRememberedSessionCookie(sessionId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return;
  await removeRememberedAccountCookie(sessionId);
}


function sessionParts(raw: string | undefined) {
  if (!raw) return null;
  const dotIndex = raw.indexOf(".");
  if (dotIndex <= 0) return null;
  const sessionId = raw.slice(0, dotIndex);
  const rawSecret = raw.slice(dotIndex + 1);
  if (!/^[0-9a-f-]{36}$/i.test(sessionId) || rawSecret.length < 32) return null;
  return { sessionId, rawSecret };
}

async function isValidSessionSecret(sessionId: string, rawSecret: string) {
  const db = await getDb();
  const [row] = await db
    .select({ tokenHash: userSessions.tokenHash })
    .from(userSessions)
    .where(and(eq(userSessions.id, sessionId), gt(userSessions.expiresAt, new Date().toISOString())))
    .limit(1);
  if (!row) return false;
  const expected = hexToBytes(row.tokenHash);
  const candidate = hexToBytes(await sha256Hex(rawSecret));
  return Boolean(expected && candidate && safeEqual(candidate, expected));
}

/** Keep the current login in an HttpOnly cookie when another account signs in. */
async function rememberCurrentAccount(newUserId: string) {
  const store = await cookies();
  const raw = store.get(USER_COOKIE)?.value;
  const parts = sessionParts(raw);
  if (!raw || !parts || !(await isValidSessionSecret(parts.sessionId, parts.rawSecret))) return;

  const db = await getDb();
  const [session] = await db
    .select({ userId: userSessions.userId })
    .from(userSessions)
    .where(eq(userSessions.id, parts.sessionId))
    .limit(1);
  if (!session) return;
  if (session.userId === newUserId) {
    await db.delete(userSessions).where(eq(userSessions.id, parts.sessionId)).catch(() => undefined);
    return;
  }
  await setRememberedAccountCookie(parts.sessionId, raw);
}

export type RememberedAccount = {
  sessionId: string;
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  avatarUrlSecondary: string | null;
};

export async function getRememberedAccounts(): Promise<RememberedAccount[]> {
  const store = await cookies();
  const remembered = store.getAll().filter((cookie) => cookie.name.startsWith(ACCOUNT_COOKIE_PREFIX));
  if (!remembered.length) return [];

  const db = await getDb();
  const accounts: RememberedAccount[] = [];
  const seenAccountIds = new Set<string>();
  for (const cookie of remembered.slice(0, 8)) {
    const sessionId = cookie.name.slice(ACCOUNT_COOKIE_PREFIX.length);
    const parts = sessionParts(cookie.value);
    if (!parts || parts.sessionId !== sessionId) continue;
    const [row] = await db
      .select({
        tokenHash: userSessions.tokenHash,
        id: users.id,
        name: users.name,
        username: users.username,
        avatarUrl: users.avatarUrl,
        avatarUrlSecondary: users.avatarUrlSecondary,
        verifiedBadge: users.verifiedBadge,
        role: users.role,
      })
      .from(userSessions)
      .innerJoin(users, eq(userSessions.userId, users.id))
      .where(and(eq(userSessions.id, sessionId), gt(userSessions.expiresAt, new Date().toISOString())))
      .limit(1);
    const expected = row ? hexToBytes(row.tokenHash) : null;
    const candidate = hexToBytes(await sha256Hex(parts.rawSecret));
    if (!row || row.role === "banned" || !expected || !candidate || !safeEqual(candidate, expected)) {
      await removeRememberedAccountCookie(sessionId);
      continue;
    }
    if (seenAccountIds.has(row.id)) {
      await removeRememberedAccountCookie(sessionId);
      continue;
    }
    seenAccountIds.add(row.id);
    accounts.push({ sessionId, id: row.id, name: row.name, username: row.username, avatarUrl: row.avatarUrl, avatarUrlSecondary: row.verifiedBadge === 1 ? row.avatarUrlSecondary : null });
  }
  return accounts;
}

export async function clearRememberedAccountsForUser(userId: string) {
  const store = await cookies();
  const remembered = store.getAll().filter((cookie) => cookie.name.startsWith(ACCOUNT_COOKIE_PREFIX));
  if (!remembered.length) return;
  const db = await getDb();
  for (const cookie of remembered) {
    const sessionId = cookie.name.slice(ACCOUNT_COOKIE_PREFIX.length);
    const [session] = await db
      .select({ userId: userSessions.userId })
      .from(userSessions)
      .where(eq(userSessions.id, sessionId))
      .limit(1);
    if (session?.userId === userId) await removeRememberedAccountCookie(sessionId);
  }
}

export type SwitchedAccount = {
  id: string;
  name: string;
  username: string;
};

export async function switchToRememberedAccount(
  sessionId: string,
): Promise<SwitchedAccount | false> {
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return false;
  const store = await cookies();
  const rememberedRaw = store.get(`${ACCOUNT_COOKIE_PREFIX}${sessionId}`)?.value;
  const parts = sessionParts(rememberedRaw);
  if (!rememberedRaw || !parts || parts.sessionId !== sessionId) return false;
  const db = await getDb();
  const [account] = await db
    .select({
      tokenHash: userSessions.tokenHash,
      role: users.role,
      id: users.id,
      name: users.name,
      username: users.username,
    })
    .from(userSessions)
    .innerJoin(users, eq(userSessions.userId, users.id))
    .where(and(eq(userSessions.id, sessionId), gt(userSessions.expiresAt, new Date().toISOString())))
    .limit(1);
  const expected = account ? hexToBytes(account.tokenHash) : null;
  const candidate = hexToBytes(await sha256Hex(parts.rawSecret));
  if (!account || account.role === "banned" || !expected || !candidate || !safeEqual(candidate, expected)) {
    await removeRememberedAccountCookie(sessionId);
    return false;
  }

  const active = store.get(USER_COOKIE)?.value;
  const activeParts = sessionParts(active);
  if (active && activeParts && activeParts.sessionId !== sessionId &&
      await isValidSessionSecret(activeParts.sessionId, activeParts.rawSecret)) {
    await setRememberedAccountCookie(activeParts.sessionId, active);
  }
  await setUserSessionCookie(rememberedRaw);
  await removeRememberedAccountCookie(sessionId);
  return { id: account.id, name: account.name, username: account.username };
}

/** Remove one saved login from this browser without deleting the user account. */
export async function removeRememberedAccountSession(sessionId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) return false;
  const store = await cookies();
  const cookieName = `${ACCOUNT_COOKIE_PREFIX}${sessionId}`;
  const raw = store.get(cookieName)?.value;
  const parts = sessionParts(raw);
  if (!raw || !parts || parts.sessionId !== sessionId || !(await isValidSessionSecret(sessionId, parts.rawSecret))) {
    await removeRememberedAccountCookie(sessionId);
    return false;
  }

  const db = await getDb();
  const [session] = await db
    .select({ id: userSessions.id })
    .from(userSessions)
    .where(eq(userSessions.id, sessionId))
    .limit(1);
  if (!session) {
    await removeRememberedAccountCookie(sessionId);
    return false;
  }
  await db.delete(userSessions).where(eq(userSessions.id, sessionId));
  await removeRememberedAccountCookie(sessionId);
  return true;
}

export async function clearUserSessionCookie() {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const store = await cookies();
  store.set(USER_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: !local,
    path: "/",
    maxAge: 0,
  });
}

/**
 * Bump the client-visible auth generation cookie whenever a session is
 * created or revoked. The client cache composes `/api/auth/me` keys with
 * this value (see `src/lib/cache/auth-gen.ts`), so login, logout and account
 * switches invalidate cached auth state without any client-side hook.
 * Carries only a timestamp — never a secret.
 */
async function bumpAuthGeneration() {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const store = await cookies();
  store.set(AUTH_GEN_COOKIE, Date.now().toString(36), {
    httpOnly: false,
    sameSite: "lax",
    secure: !local,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function createUserSession(
  userId: string,
  authMethod: SessionAuthMethod = "password",
) {
  await rememberCurrentAccount(userId);
  const db = await getDb();
  const metadata = await captureSessionMetadata(authMethod);
  const sessionId = crypto.randomUUID();
  const rawSecret = randomTokenHex(32);
  const tokenHash = await sha256Hex(rawSecret);
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + USER_SESSION_TTL_SECONDS * 1000).toISOString();

  await db.insert(userSessions).values({
    id: sessionId,
    userId,
    tokenHash,
    authMethod: metadata.authMethod,
    userAgent: metadata.userAgent,
    ipHash: metadata.ipHash,
    country: metadata.country,
    region: metadata.region,
    city: metadata.city,
    lastSeenAt: nowIso,
    // A fresh sign-in is already a password/Google proof, so device management
    // starts unlocked and asks for the password again only after 15 minutes.
    reauthedAt: nowIso,
    expiresAt,
    createdAt: nowIso,
  });

  // Prune expired sessions opportunistically so the table stays lean. Await it:
  // a floating promise can be cancelled when the Worker finishes the response.
  await db
    .delete(userSessions)
    .where(sql`${userSessions.expiresAt} < ${nowIso}`)
    .catch(() => undefined);

  await setUserSessionCookie(`${sessionId}.${rawSecret}`);
  await bumpAuthGeneration();
}

export async function revokeCurrentUserSession() {
  const store = await cookies();
  const raw = store.get(USER_COOKIE)?.value;
  if (raw) {
    const [sessionId] = raw.split(".");
    if (sessionId) {
      const db = await getDb();
      await db
        .delete(userSessions)
        .where(eq(userSessions.id, sessionId))
        .catch(() => undefined);
    }
  }
  await clearUserSessionCookie();
  await bumpAuthGeneration();
}

/**
 * Revoke every other browser session for a user, keeping the current one
 * signed in. Called after a password change so a stolen cookie cannot outlive
 * the reset.
 */
export async function revokeOtherUserSessions(userId: string) {
  const store = await cookies();
  const raw = store.get(USER_COOKIE)?.value;
  const currentSessionId = raw?.split(".")[0] ?? "";
  const db = await getDb();
  const condition = currentSessionId
    ? and(eq(userSessions.userId, userId), ne(userSessions.id, currentSessionId))
    : eq(userSessions.userId, userId);
  await db.delete(userSessions).where(condition).catch(() => undefined);
}

/** Revoke every session, including this browser. Used by “sign out everywhere”. */
export async function revokeAllUserSessions(userId: string) {
  const db = await getDb();
  await db
    .delete(userSessions)
    .where(eq(userSessions.userId, userId))
    .catch(() => undefined);
}

/**
 * Session id from the cookie without re-verifying the secret. Callers must
 * already have authenticated with `getCurrentUser`; this is only a lookup key.
 */
export async function getCurrentSessionId(): Promise<string | null> {
  const store = await cookies();
  const raw = store.get(USER_COOKIE)?.value;
  if (!raw) return null;
  const dotIndex = raw.indexOf(".");
  if (dotIndex <= 0) return null;
  const sessionId = raw.slice(0, dotIndex);
  return /^[0-9a-f-]{36}$/i.test(sessionId) ? sessionId : null;
}

export type CurrentSessionState = {
  id: string;
  reauthedAt: string | null;
  reauthFresh: boolean;
};

/** Current session row for the signed-in user, including the step-up state. */
export async function getCurrentSessionState(
  userId: string,
): Promise<CurrentSessionState | null> {
  const sessionId = await getCurrentSessionId();
  if (!sessionId) return null;

  const db = await getDb();
  const [row] = await db
    .select({ reauthedAt: userSessions.reauthedAt })
    .from(userSessions)
    .where(
      and(
        eq(userSessions.id, sessionId),
        eq(userSessions.userId, userId),
        gt(userSessions.expiresAt, new Date().toISOString()),
      ),
    )
    .limit(1);

  if (!row) return null;
  return {
    id: sessionId,
    reauthedAt: row.reauthedAt,
    reauthFresh: isReauthFresh(row.reauthedAt),
  };
}

/** Mark this browser as having re-entered the account password recently. */
export async function markCurrentSessionReauthenticated(userId: string) {
  const sessionId = await getCurrentSessionId();
  if (!sessionId) return false;

  const db = await getDb();
  const updated = await db
    .update(userSessions)
    .set({ reauthedAt: new Date().toISOString() })
    .where(and(eq(userSessions.id, sessionId), eq(userSessions.userId, userId)))
    .returning({ id: userSessions.id });
  return updated.length > 0;
}


export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const raw = store.get(USER_COOKIE)?.value;
  if (!raw) return null;

  const dotIndex = raw.indexOf(".");
  if (dotIndex <= 0) return null;
  const sessionId = raw.slice(0, dotIndex);
  const rawSecret = raw.slice(dotIndex + 1);
  if (!sessionId || !rawSecret || rawSecret.length < 32) return null;

  const db = await getDb();
  const nowIso = new Date().toISOString();
  const [row] = await db
    .select({
      sessionId: userSessions.id,
      tokenHash: userSessions.tokenHash,
      lastSeenAt: userSessions.lastSeenAt,
      user: {
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        phone: users.phone,
        googleId: users.googleId,
        passwordHash: users.passwordHash,
        avatarUrl: users.avatarUrl,
        avatarUrlSecondary: users.avatarUrlSecondary,
        bio: users.bio,
        gender: users.gender,
        pronouns: users.pronouns,
        website: users.website,
        location: users.location,
        socialLinks: users.socialLinks,
        verifiedBadge: users.verifiedBadge,
        yellowBadge: users.yellowBadge,
        role: users.role,
        createdAt: users.createdAt,
      },
    })
    .from(userSessions)
    .innerJoin(users, eq(userSessions.userId, users.id))
    .where(and(eq(userSessions.id, sessionId), gt(userSessions.expiresAt, nowIso)))
    .limit(1);

  if (!row || row.user.role === "banned") return null;

  const candidateHash = await sha256Hex(rawSecret);
  const expectedBytes = hexToBytes(row.tokenHash);
  const candidateBytes = hexToBytes(candidateHash);
  if (!expectedBytes || !candidateBytes || !safeEqual(candidateBytes, expectedBytes)) {
    return null;
  }

  // Keep "last active" honest without writing on every page view. A 15-minute
  // floor is enough for the security screen and admin sign-in list.
  const lastSeen = row.lastSeenAt ? Date.parse(row.lastSeenAt) : 0;
  if (!Number.isFinite(lastSeen) || Date.now() - lastSeen > SESSION_REAUTH_TTL_MS) {
    await db
      .update(userSessions)
      .set({ lastSeenAt: nowIso })
      .where(eq(userSessions.id, sessionId))
      .catch(() => undefined);
  }

  return {
    id: row.user.id,
    name: row.user.name,
    username: row.user.username,
    email: row.user.email,
    phone: row.user.phone,
    googleId: row.user.googleId,
    hasPassword: Boolean(row.user.passwordHash),
    avatarUrl: row.user.avatarUrl,
    avatarUrlSecondary: row.user.avatarUrlSecondary,
    bio: row.user.bio,
    gender: row.user.gender,
    pronouns: row.user.pronouns,
    website: row.user.website,
    location: row.user.location,
    socialLinks: row.user.socialLinks,
    verifiedBadge: row.user.verifiedBadge === 1,
    yellowBadge: row.user.yellowBadge === 1,
    role: row.user.role,
    createdAt: row.user.createdAt,
  };
}

// Kept as a re-export so every existing `@/lib/auth` import keeps working.
export { sanitizeNextPath } from "@/lib/next-path";
