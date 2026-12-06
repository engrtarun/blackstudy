import "server-only";
import { cookies, headers } from "next/headers";
import { and, eq, gt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { userSessions, users } from "@/db/schema";
import { safeEqual, sha256Hex } from "@/lib/security";

export const USER_COOKIE = "bs_user";
const USER_SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
// Cloudflare Workers Web Crypto supports PBKDF2 up to 100,000 iterations.
const PBKDF2_ITERATIONS = 100_000;
const encoder = new TextEncoder();

export type SessionUser = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  phone: string | null;
  googleId: string | null;
  hasPassword: boolean;
  avatarUrl: string | null;
  bio: string | null;
  website: string | null;
  location: string | null;
  socialLinks: string;
  verifiedBadge: boolean;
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

export async function createUserSession(userId: string) {
  const db = await getDb();
  const sessionId = crypto.randomUUID();
  const rawSecret = randomTokenHex(32);
  const tokenHash = await sha256Hex(rawSecret);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + USER_SESSION_TTL_SECONDS * 1000).toISOString();

  await db.insert(userSessions).values({
    id: sessionId,
    userId,
    tokenHash,
    expiresAt,
    createdAt: now.toISOString(),
  });

  // Prune expired sessions opportunistically so the table stays lean.
  void db
    .delete(userSessions)
    .where(sql`${userSessions.expiresAt} < ${now.toISOString()}`)
    .catch(() => undefined);

  await setUserSessionCookie(`${sessionId}.${rawSecret}`);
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
      user: {
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        phone: users.phone,
        googleId: users.googleId,
        passwordHash: users.passwordHash,
        avatarUrl: users.avatarUrl,
        bio: users.bio,
        website: users.website,
        location: users.location,
        socialLinks: users.socialLinks,
        verifiedBadge: users.verifiedBadge,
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

  return {
    id: row.user.id,
    name: row.user.name,
    username: row.user.username,
    email: row.user.email,
    phone: row.user.phone,
    googleId: row.user.googleId,
    hasPassword: Boolean(row.user.passwordHash),
    avatarUrl: row.user.avatarUrl,
    bio: row.user.bio,
    website: row.user.website,
    location: row.user.location,
    socialLinks: row.user.socialLinks,
    verifiedBadge: row.user.verifiedBadge === 1,
    role: row.user.role,
    createdAt: row.user.createdAt,
  };
}

/**
 * Only single-leading-slash relative paths are accepted for post-login
 * redirects; protocol-relative (`//evil.com`) and external URLs are rejected.
 */
export function sanitizeNextPath(value: unknown, fallback = "/articles") {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  return trimmed;
}
