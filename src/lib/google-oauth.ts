import "server-only";
import { eq, or, sql } from "drizzle-orm";
import { getDb, getEnv } from "@/db";
import { users } from "@/db/schema";
import { gmailCanonicalLocal } from "@/lib/gmail";
import { isCanonicalOAuthHost, requestPublicHost } from "@/lib/oauth-host";
import { usernameSchema } from "@/lib/validation/articles";

const encoder = new TextEncoder();

export const GOOGLE_OAUTH_COOKIE = "bs_google_oauth";

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function randomOAuthToken(byteLength = 32) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

export async function pkceChallenge(verifier: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(verifier));
  return toBase64Url(new Uint8Array(digest));
}

export async function getGoogleOAuthConfig() {
  const env = await getEnv();
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  return {
    enabled: Boolean(clientId && clientSecret),
    clientId: clientId ?? "",
    clientSecret: clientSecret ?? "",
    siteUrl: env.NEXT_PUBLIC_SITE_URL?.trim(),
  };
}

/**
 * OAuth state lives in a cookie scoped to the host that started the flow.
 * Redirecting a preview deploy through the production callback URL would land
 * on a host where that cookie does not exist, so Google sign-in is limited to
 * the configured canonical host (plus localhost for development).
 */
export function isGoogleOAuthHostAllowed(request: Request, configuredSiteUrl?: string) {
  return isCanonicalOAuthHost(requestPublicHost(request), configuredSiteUrl);
}

export function resolveGoogleCallbackUrl(request: Request, configuredSiteUrl?: string) {
  const host = requestPublicHost(request);
  if (host.startsWith("localhost") || host.startsWith("127.0.0.1")) {
    return `http://${host}/api/auth/google/callback`;
  }
  if (configuredSiteUrl) {
    return `${configuredSiteUrl.replace(/\/$/, "")}/api/auth/google/callback`;
  }
  return `https://${host}/api/auth/google/callback`;
}

export function sanitizeGooglePicture(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed.length > 1000) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

async function allocateUniqueUsername(name: string, email: string): Promise<string> {
  const db = await getDb();
  const localPart = email.split("@")[0] ?? "student";
  const seed = (name || localPart)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 22);
  const base = seed.length >= 3 ? seed : "student";

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate =
      attempt === 0
        ? base
        : `${base}-${crypto.randomUUID().slice(0, 4)}`;
    // Google sign-up must follow the same public username rules as the form:
    // no reserved route names, no leading underscore, no all-digit handles.
    if (!usernameSchema.safeParse(candidate).success) continue;
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.username}) = ${candidate.toLowerCase()}`)
      .limit(1);
    if (!existing) return candidate;
  }

  const fallback = `student-${crypto.randomUUID().slice(0, 8)}`;
  const [taken] = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.username}) = ${fallback}`)
    .limit(1);
  return taken ? `${fallback}-${crypto.randomUUID().slice(0, 4)}` : fallback;
}

export async function findOrCreateGoogleUser({
  googleId,
  email,
  name,
  avatarUrl,
}: {
  googleId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}): Promise<{
  userId: string | null;
  banned: boolean;
  conflict?: boolean;
  hasPassword: boolean;
}> {
  const db = await getDb();
  const normalizedEmail = email.trim().toLowerCase();
  const cleanName = name.trim().slice(0, 50) || normalizedEmail.split("@")[0] || "Student";
  const now = new Date().toISOString();
  // Gmail ignores dots in the local part and everything after a +tag, so
  // john.doe+notes@gmail.com and johndoe@gmail.com are the same mailbox.
  const gmailKey = gmailCanonicalLocal(normalizedEmail);

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      googleId: users.googleId,
      avatarUrl: users.avatarUrl,
      name: users.name,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(
      or(
        eq(users.googleId, googleId),
        eq(users.email, normalizedEmail),
        gmailKey === null
          ? undefined
          : sql`lower(${users.email}) like '%@gmail.com' and replace(substr(lower(${users.email}), 1, case when instr(lower(${users.email}), '+') > 0 and instr(lower(${users.email}), '+') < instr(lower(${users.email}), '@') then instr(lower(${users.email}), '+') - 1 else instr(lower(${users.email}), '@') - 1 end), '.', '') = ${gmailKey}`,
      ),
    )
    .orderBy(
      sql`case when ${users.googleId} = ${googleId} then 0 when lower(${users.email}) = ${normalizedEmail} then 1 else 2 end`,
    )
    .limit(2);

  // Never auto-link when two accounts share one Gmail mailbox and neither row
  // is the Google id or the exact spelling. Picking one at random is how a
  // password account silently turns into the wrong Google account.
  const strongMatch = rows.find(
    (row) => row.googleId === googleId || row.email?.toLowerCase() === normalizedEmail,
  );
  if (!strongMatch && rows.length > 1) {
    return { userId: null, banned: false, conflict: true, hasPassword: false };
  }
  const existing = strongMatch ?? rows[0];

  if (existing) {
    if (existing.role === "banned") {
      return {
        userId: existing.id,
        banned: true,
        hasPassword: Boolean(existing.passwordHash),
      };
    }
    // Never replace a custom uploaded avatar with Google's low-res s96-c image
    // on every sign-in. Only fill the avatar when the account has none or is
    // still using a Google-hosted one.
    const hasCustomAvatar =
      Boolean(existing.avatarUrl) &&
      !existing.avatarUrl!.includes("googleusercontent.com");
    await db
      .update(users)
      .set({
        googleId: existing.googleId ?? googleId,
        avatarUrl: hasCustomAvatar ? existing.avatarUrl : (avatarUrl ?? existing.avatarUrl),
        name: existing.name || cleanName,
        updatedAt: now,
      })
      .where(eq(users.id, existing.id));
    return {
      userId: existing.id,
      banned: false,
      hasPassword: Boolean(existing.passwordHash),
    };
  }

  const userId = crypto.randomUUID();
  const username = await allocateUniqueUsername(cleanName, normalizedEmail);

  await db.insert(users).values({
    id: userId,
    name: cleanName,
    username,
    email: normalizedEmail,
    passwordHash: null,
    googleId,
    avatarUrl,
    role: "member",
    createdAt: now,
    updatedAt: now,
  });

  return { userId, banned: false, hasPassword: false };
}
