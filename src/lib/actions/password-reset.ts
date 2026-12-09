"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, lt, or, sql } from "drizzle-orm";
import { getDb, getEnv } from "@/db";
import { passwordResetChallenges, users } from "@/db/schema";
import {
  createUserSession,
  hashPassword,
  revokeAllUserSessions,
  sanitizeNextPath,
  verifyPassword,
} from "@/lib/auth";
import { sendPasswordResetEmail, getEmailConfigStatus } from "@/lib/email";
import { gmailCanonicalLocal } from "@/lib/gmail";
import {
  assertSameOrigin,
  getClientIp,
  looksAutomated,
  rateLimit,
  turnstileRejected,
} from "@/lib/security";
import { fieldErrors, type ActionState } from "@/lib/validation";
import {
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
} from "@/lib/validation/articles";

const RESET_OTP_TTL_MINUTES = 15;
const RESET_OTP_MAX_ATTEMPTS = 5;

/** Same shape as the signup mask: enough to spot the inbox, not to leak it. */
function maskEmail(email: string) {
  const [local = "", domain = "gmail.com"] = email.split("@");
  const head = local.slice(0, 2);
  return `${head}${"*".repeat(Math.max(2, local.length - head.length))}@${domain}`;
}

function makeResetCode() {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
  return String(value % 1_000_000).padStart(6, "0");
}

async function resetOrigin() {
  const env = await getEnv();
  const configured = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin") ?? "";
  return origin.replace(/\/$/, "");
}

async function deliverResetCode(params: {
  email: string;
  name: string;
  code: string;
  challengeId: string;
}) {
  const origin = await resetOrigin();
  const resetUrl = `${origin}/reset-password?challenge=${params.challengeId}`;
  const delivery = await sendPasswordResetEmail({
    toEmail: params.email,
    recipientName: params.name,
    code: params.code,
    expiresMinutes: RESET_OTP_TTL_MINUTES,
    resetUrl,
  });
  if (delivery === "sent") return true;
  // Local development: print the code so the flow is testable without a
  // provider. Production still fails silently into the generic response.
  if (process.env.NODE_ENV !== "production") {
    console.info(`[password-reset] development code for ${params.email}: ${params.code}`);
    return true;
  }
  return false;
}

export async function requestPasswordReset(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  if (process.env.NODE_ENV === "production" && !getEmailConfigStatus().configured) {
    return {
      status: "error",
      message: "Password reset is unavailable right now. Contact support.",
    };
  }

  if (looksAutomated(formData.get("website"), formData.get("startedAt"))) {
    return { status: "error", message: "That submission looked automated. Try again from the form." };
  }

  const parsed = passwordResetRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter the Gmail address linked to your account.",
      errors: fieldErrors(parsed.error),
    };
  }

  const ip = await getClientIp();
  const normalizedEmail = parsed.data.email.toLowerCase();
  const gmailKey = gmailCanonicalLocal(normalizedEmail);
  // Key limits on the canonical mailbox, not the typed spelling: otherwise
  // `name+1@gmail.com`, `n.ame@gmail.com` and `NAME@gmail.com` each get a fresh
  // quota and the victim gets bombed with codes.
  const mailboxKey = gmailKey ? `${gmailKey}@gmail.com` : normalizedEmail;
  const limit = await rateLimit("password-reset-request", `${ip}:${mailboxKey}`, 5, 3600);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many reset requests. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }
  // A second, IP-independent ceiling covers an attacker rotating networks; it
  // stays high enough that switching Wi-Fi to mobile is not a lockout.
  const mailboxLimit = await rateLimit(
    "password-reset-request-mailbox",
    mailboxKey,
    10,
    3600,
  );
  if (!mailboxLimit.allowed) {
    return {
      status: "error",
      message: `Too many reset requests for this Gmail. Try again in ${Math.ceil(mailboxLimit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  if (await turnstileRejected(formData.get("cf-turnstile-response"), ip)) {
    return { status: "error", message: "The spam check did not pass. Please try again." };
  }

  const db = await getDb();
  const rows = await db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role })
    .from(users)
    .where(
      or(
        eq(users.email, normalizedEmail),
        gmailKey === null
          ? undefined
          : sql`lower(${users.email}) like '%@gmail.com' and replace(substr(lower(${users.email}), 1, case when instr(lower(${users.email}), '+') > 0 and instr(lower(${users.email}), '+') < instr(lower(${users.email}), '@') then instr(lower(${users.email}), '+') - 1 else instr(lower(${users.email}), '@') - 1 end), '.', '') = ${gmailKey}`,
      ),
    )
    .limit(2);

  const exact = rows.find((row) => row.email?.toLowerCase() === normalizedEmail);
  // Ambiguous canonical matches get no email: linking one of several accounts
  // by guessing is how a reset turns into the wrong person's inbox.
  const target = exact ?? (rows.length === 1 ? rows[0] : undefined);

  const challengeId = crypto.randomUUID();
  const code = makeResetCode();
  const codeHash = await hashPassword(code);
  const now = Date.now();
  const nextPath = sanitizeNextPath(parsed.data.next, "/articles");

  // One live challenge per mailbox: a second request invalidates the first
  // code, including when the same account was typed with dots or a +tag.
  await db
    .delete(passwordResetChallenges)
    .where(
      target
        ? or(
            eq(passwordResetChallenges.userId, target.id),
            eq(passwordResetChallenges.email, normalizedEmail),
          )
        : eq(passwordResetChallenges.email, normalizedEmail),
    )
    .catch(() => undefined);
  // Expired rows for every address are cheap to sweep here (indexed delete) and
  // stop an attacker from growing the table with arbitrary Gmail spellings.
  await db
    .delete(passwordResetChallenges)
    .where(lt(passwordResetChallenges.expiresAt, new Date(now).toISOString()))
    .catch(() => undefined);

  await db.insert(passwordResetChallenges).values({
    id: challengeId,
    userId: target?.id ?? null,
    email: normalizedEmail,
    nextPath,
    codeHash,
    attempts: 0,
    expiresAt: new Date(now + RESET_OTP_TTL_MINUTES * 60_000).toISOString(),
    createdAt: new Date(now).toISOString(),
  });

  if (target) {
    const delivered = await deliverResetCode({
      email: target.email ?? normalizedEmail,
      name: target.name,
      code,
      challengeId,
    });
    if (!delivered) {
      // Keep the row: the caller sees the same generic response either way, so
      // a delivery outage is not an account-existence oracle.
      console.error("[password-reset] Could not deliver a reset email.");
    }
  }

  const masked = maskEmail(normalizedEmail);
  return {
    status: "otp",
    message: `If that Gmail has an account, a 6-digit code is on its way to ${masked}.`,
    challengeId,
    maskedEmail: masked,
  };
}

export async function confirmPasswordReset(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const parsed = passwordResetConfirmSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the code and the new password.",
      errors: fieldErrors(parsed.error),
    };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("password-reset-confirm", `${ip}:${parsed.data.challengeId}`, 10, 900);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  const db = await getDb();
  const [challenge] = await db
    .select()
    .from(passwordResetChallenges)
    .where(eq(passwordResetChallenges.id, parsed.data.challengeId))
    .limit(1);

  if (!challenge) {
    return { status: "error", message: "That reset code expired. Request a new one." };
  }
  if (challenge.expiresAt <= new Date().toISOString()) {
    await db
      .delete(passwordResetChallenges)
      .where(eq(passwordResetChallenges.id, challenge.id))
      .catch(() => undefined);
    return { status: "error", message: "That reset code expired. Request a new one." };
  }
  if (challenge.attempts >= RESET_OTP_MAX_ATTEMPTS) {
    await db
      .delete(passwordResetChallenges)
      .where(eq(passwordResetChallenges.id, challenge.id))
      .catch(() => undefined);
    return { status: "error", message: "Too many wrong codes. Request a new one." };
  }

  if (!(await verifyPassword(parsed.data.code, challenge.codeHash))) {
    const [claim] = await db
      .update(passwordResetChallenges)
      .set({ attempts: sql`${passwordResetChallenges.attempts} + 1` })
      .where(
        and(
          eq(passwordResetChallenges.id, challenge.id),
          lt(passwordResetChallenges.attempts, RESET_OTP_MAX_ATTEMPTS),
        ),
      )
      .returning({ attempts: passwordResetChallenges.attempts });

    if (!claim) {
      await db
        .delete(passwordResetChallenges)
        .where(eq(passwordResetChallenges.id, challenge.id))
        .catch(() => undefined);
      return { status: "error", message: "Too many wrong codes. Request a new one." };
    }
    return { status: "error", message: "That code is not correct. Check the email and try again." };
  }

  if (!challenge.userId) {
    await db
      .delete(passwordResetChallenges)
      .where(eq(passwordResetChallenges.id, challenge.id))
      .catch(() => undefined);
    return { status: "error", message: "That reset code expired. Request a new one." };
  }

  const [account] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, challenge.userId))
    .limit(1);

  if (!account || account.role === "banned") {
    await db
      .delete(passwordResetChallenges)
      .where(eq(passwordResetChallenges.id, challenge.id))
      .catch(() => undefined);
    return {
      status: "error",
      message: "This account cannot reset its password. Contact support.",
    };
  }

  const newHash = await hashPassword(parsed.data.password);
  await db
    .update(users)
    .set({ passwordHash: newHash, updatedAt: new Date().toISOString() })
    .where(eq(users.id, account.id));

  await db
    .delete(passwordResetChallenges)
    .where(
      or(
        eq(passwordResetChallenges.userId, account.id),
        eq(passwordResetChallenges.email, challenge.email),
      ),
    )
    .catch(() => undefined);

  // A reset exists to lock an attacker out. Drop every old session before
  // issuing the fresh one.
  await revokeAllUserSessions(account.id);

  try {
    await createUserSession(account.id, "password_reset");
  } catch {
    return {
      status: "error",
      message: "Password updated, but we could not sign you in. Go to the login page.",
    };
  }

  const destination = sanitizeNextPath(
    parsed.data.next ?? challenge.nextPath,
    "/articles",
  );
  revalidatePath("/", "layout");
  redirect(destination);
}
