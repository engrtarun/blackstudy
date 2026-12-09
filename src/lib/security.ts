import "server-only";
import { cookies, headers } from "next/headers";
import { sql } from "drizzle-orm";
import { getDb, getEnv } from "@/db";
import { rateLimits } from "@/db/schema";

export const ADMIN_COOKIE = "bs_admin";
const SESSION_TTL_SECONDS = 60 * 60 * 8;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function safeEqual(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function digest(value: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

export async function sha256Hex(value: string) {
  const hash = await digest(value);
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Password comparison happens over digests of equal length, so neither the
 * password nor its length leaks through timing. The password itself is never
 * stored or logged; only the environment variable holds the expected value.
 */
export async function verifyAdminPassword(candidate: string, expected: string) {
  if (!candidate || !expected) return false;
  const [left, right] = await Promise.all([digest(candidate), digest(expected)]);
  return safeEqual(left, right);
}

async function hmacKey(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function createSessionToken(secret: string, ttl = SESSION_TTL_SECONDS) {
  const payload = {
    exp: Math.floor(Date.now() / 1000) + ttl,
    nonce: crypto.randomUUID(),
  };
  const encoded = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(encoded));
  return `${encoded}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifySessionToken(token: string | undefined, secret: string | undefined) {
  if (!token || !secret) return false;
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return false;
  try {
    const valid = await crypto.subtle.verify(
      "HMAC",
      await hmacKey(secret),
      fromBase64Url(signature),
      encoder.encode(encoded),
    );
    if (!valid) return false;
    const payload = JSON.parse(decoder.decode(fromBase64Url(encoded))) as {
      exp?: unknown;
      nonce?: unknown;
    };
    return (
      typeof payload.exp === "number" &&
      payload.exp > Math.floor(Date.now() / 1000) &&
      typeof payload.nonce === "string"
    );
  } catch {
    return false;
  }
}

export async function adminConfig() {
  const env = await getEnv();
  const password = env.ADMIN_PASSWORD;
  const secret = env.ADMIN_SESSION_SECRET;
  return {
    enabled: Boolean(password && secret && password.length >= 12 && secret.length >= 24),
    password,
    secret,
  };
}

export async function getAdminSession() {
  const config = await adminConfig();
  if (!config.enabled) return false;
  const store = await cookies();
  return verifySessionToken(store.get(ADMIN_COOKIE)?.value, config.secret);
}

export async function setAdminSessionCookie(token: string) {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const store = await cookies();
  store.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: !local,
    path: "/admin",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearAdminSessionCookie() {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const store = await cookies();
  store.set(ADMIN_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: !local,
    path: "/admin",
    maxAge: 0,
  });
}

/**
 * Server Actions are POST endpoints reachable by any origin. Browsers send an
 * Origin header on form posts; requiring it to match the request host blocks
 * cross-site submissions even if a cookie is present.
 */
export async function assertSameOrigin() {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  const host = requestHeaders.get("host");
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host && (parsed.protocol === "https:" || parsed.protocol === "http:");
  } catch {
    return false;
  }
}

/**
 * Origin-vs-Host check for cookie-authenticated POST routes that already hold
 * a `Request`. Same rule as `assertSameOrigin` (which reads `next/headers`),
 * but usable inside route handlers and testable without a request scope.
 */
export function requestIsSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host && (parsed.protocol === "https:" || parsed.protocol === "http:");
  } catch {
    return false;
  }
}

export async function getClientIp() {
  const requestHeaders = await headers();
  // Cloudflare overwrites cf-connecting-ip at the edge. On Render/containers
  // the platform proxy sets x-forwarded-for; using the first hop avoids one
  // shared "unknown" bucket that locks every visitor out at once.
  const cfIp = requestHeaders.get("cf-connecting-ip");
  if (cfIp) return cfIp;
  const realIp = requestHeaders.get("x-real-ip");
  if (realIp) return realIp;
  const forwarded = requestHeaders.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || "unknown";
}

export async function hashIp(ip: string) {
  const env = await getEnv();
  const salt = env.RATE_LIMIT_SALT;
  if (!salt) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("RATE_LIMIT_SALT is not configured.");
    }
    return sha256Hex(`${ip}:blackstudy-local-salt`);
  }
  return sha256Hex(`${ip}:${salt}`);
}

type RateLimitResult = {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSeconds: number;
};

/**
 * D1-backed fixed-window counter. Using the database instead of isolate memory
 * means the limit is shared across all Worker instances and survives restarts.
 */
export async function rateLimit(
  bucket: string,
  identifier: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const db = await getDb();
  const key = `${bucket}:${await hashIp(identifier)}`;
  const now = Date.now();
  const windowStart = Math.floor(now / 1000 / windowSeconds) * windowSeconds;
  const updatedAt = new Date(now).toISOString();

  const [row] = await db
    .insert(rateLimits)
    .values({ key, windowStart, count: 1, updatedAt })
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1`, updatedAt },
    })
    .returning({ count: rateLimits.count });

  const count = row?.count ?? 1;
  if (count === 1) {
    // One cheap indexed delete per new window keeps the table from growing.
    void db
      .delete(rateLimits)
      .where(sql`${rateLimits.windowStart} < ${windowStart - 172_800}`)
      .catch(() => undefined);
  }

  return {
    allowed: count <= limit,
    count,
    limit,
    retryAfterSeconds: Math.max(1, windowStart + windowSeconds - Math.floor(now / 1000)),
  };
}

/**
 * Honeypot plus a minimum fill time. Bots that fill every field or submit
 * instantly are rejected before they reach the database.
 */
export function looksAutomated(website: FormDataEntryValue | null, startedAt: FormDataEntryValue | null) {
  if (typeof website === "string" && website.trim().length > 0) return true;
  const started = Number(startedAt);
  if (!Number.isFinite(started) || started <= 0) return true;
  const elapsed = Date.now() - started;
  return elapsed < 1200 || elapsed > 7_200_000;
}

export type TurnstileResult = "passed" | "failed" | "unavailable";

/**
 * The only outbound fetch in the application, to a fixed Cloudflare endpoint.
 *
 * "unavailable" means the browser never produced a token: the widget could not
 * load (adblocker, VPN, in-app browser, Cloudflare challenge outage) or the
 * keys are not configured. That is not the same as a forged/expired token, so
 * callers fall back to the honeypot and per-IP rate limit instead of locking
 * every real user out. A token that is present but rejected is "failed" and is
 * always refused.
 */
export async function verifyTurnstile(
  token: FormDataEntryValue | null,
  ip: string,
): Promise<TurnstileResult> {
  const env = await getEnv();
  const secret = env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    // A missing secret is a deployment error, not a broken browser. Keep the
    // original fail-closed behaviour in production so a misconfigured release
    // cannot silently open every public form.
    return process.env.NODE_ENV === "production" ? "failed" : "unavailable";
  }
  if (typeof token !== "string" || token.length < 10 || token.length > 2048) {
    // With a configured secret in production the widget is expected. A missing
    // token is then a failed challenge, not a free pass for a bot that simply
    // omits the field. Service outages (fetch errors) still fall back below.
    return process.env.NODE_ENV === "production" ? "failed" : "unavailable";
  }
  try {
    const body = new URLSearchParams({ secret, response: token });
    if (ip !== "unknown") body.set("remoteip", ip);
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return "unavailable";
    const result = (await response.json()) as { success?: unknown };
    return result.success === true ? "passed" : "failed";
  } catch {
    return "unavailable";
  }
}

export async function turnstileRejected(token: FormDataEntryValue | null, ip: string) {
  return (await verifyTurnstile(token, ip)) === "failed";
}

export async function getTurnstileSiteKey() {
  const env = await getEnv();
  return env.TURNSTILE_SITE_KEY ?? null;
}
