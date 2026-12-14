"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, gt, inArray, lt } from "drizzle-orm";
import { getDb, getEnv } from "@/db";
import {
  diaryBiometricCredentials,
  diaryLockRecoveries,
  diaryLocks,
  diaryMcpGrants,
  diaryWebauthnChallenges,
  users,
} from "@/db/schema";
import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
import { getEmailConfigStatus, sendDiaryPinResetEmail } from "@/lib/email";
import {
  assertSameOrigin,
  getClientIp,
  looksAutomated,
  rateLimit,
  sha256Hex,
  turnstileRejected,
} from "@/lib/security";
import { getDiaryRecoveryGrant } from "@/lib/diary-recovery";
import { fieldErrors, type ActionState } from "@/lib/validation";
import {
  diaryGrantDecisionSchema,
  diaryAutoLockSchema,
  diaryPasswordUnlockSchema,
  diaryPinChangeSchema,
  diaryPinRecoveryCompleteSchema,
  diaryPinRecoveryRequestSchema,
  diaryPinRecoveryVerifySchema,
  diaryPinRemoveSchema,
  diaryPinSetSchema,
  diaryPinUnlockSchema,
} from "@/lib/validation/diary-lock";
import {
  approveDiaryGrant,
  checkDiaryPin,
  clearDiaryUnlocks,
  clearOtherDiaryUnlocks,
  denyDiaryGrant,
  DIARY_RECOVERY_TTL_MS,
  logDiaryLockEvent,
  lockClock,
  markDiaryUnlocked,
  pinIssue,
  revokeDiaryGrants,
} from "@/lib/diary-lock";
import { diaryAutoLockOption } from "@/lib/diary-auto-lock";

const RECOVERY_COOKIE = "bs_diary_recovery";
const RECOVERY_MAX_ATTEMPTS = 5;

function maskEmail(email: string) {
  const [local = "", domain = "gmail.com"] = email.split("@");
  const head = local.slice(0, 2);
  return `${head}${"*".repeat(Math.max(2, local.length - head.length))}@${domain}`;
}

function makeCode() {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
  return String(value % 1_000_000).padStart(6, "0");
}

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function siteOrigin() {
  const env = await getEnv();
  const configured = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  return `${local ? "http" : "https"}://${host || "localhost:3000"}`;
}

function diaryNextPath(value: FormDataEntryValue | null) {
  const path = String(value ?? "").trim();
  if (path === "/diary" || path.startsWith("/diary/")) return path;
  return "/diary";
}

async function setRecoveryCookie(challengeId: string, token: string) {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const store = await cookies();
  store.set(RECOVERY_COOKIE, `${challengeId}.${token}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: !local,
    path: "/",
    maxAge: Math.floor(DIARY_RECOVERY_TTL_MS / 1000),
  });
}

async function clearRecoveryCookie() {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const store = await cookies();
  store.set(RECOVERY_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: !local,
    path: "/",
    maxAge: 0,
  });
}

async function currentPasswordHash(userId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row?.passwordHash ?? null;
}

async function requirePassword(userId: string, password: string, bucket: string) {
  const ip = await getClientIp();
  const limit = await rateLimit(bucket, `${userId}:${ip}`, 10, 3600);
  if (!limit.allowed) {
    return {
      ok: false as const,
      message: `Too many password attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }
  const hash = await currentPasswordHash(userId);
  if (!hash || !(await verifyPassword(password, hash))) {
    return { ok: false as const, message: "That account password does not match." };
  }
  return { ok: true as const };
}

/* -------------------------------------------------------------------------- */
/* PIN lifecycle                                                              */
/* -------------------------------------------------------------------------- */

export async function setDiaryPin(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/diary-lock");
  if (!user.hasPassword) {
    return { status: "error", message: "Set an account password first, then come back to lock the diary." };
  }

  const parsed = diaryPinSetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the form and try again.",
      errors: fieldErrors(parsed.error),
    };
  }

  const issue = pinIssue(parsed.data.pin);
  if (issue) return { status: "error", message: issue, errors: { pin: [issue] } };

  const db = await getDb();
  const [existing] = await db
    .select({ userId: diaryLocks.userId })
    .from(diaryLocks)
    .where(eq(diaryLocks.userId, user.id))
    .limit(1);
  if (existing) {
    return { status: "error", message: "A PIN is already set. Use Change PIN instead." };
  }

  const password = await requirePassword(user.id, parsed.data.password, "diary-password-set");
  if (!password.ok) return { status: "error", message: password.message };

  const now = new Date().toISOString();
  await db.insert(diaryLocks).values({
    userId: user.id,
    pinHash: await hashPassword(parsed.data.pin),
    failedAttempts: 0,
    lockedUntil: null,
    changedAt: now,
    createdAt: now,
    updatedAt: now,
  });
  await clearDiaryUnlocks(user.id);
  await markDiaryUnlocked(user.id);
  await logDiaryLockEvent(user.id, "pin_set", "Diary lock enabled.");
  revalidatePath("/diary");
  revalidatePath("/settings/diary-lock");
  return {
    status: "success",
    message: "PIN saved. Your diary now asks for it before opening.",
  };
}

export async function changeDiaryPin(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/diary-lock");
  if (!user.hasPassword) {
    return { status: "error", message: "Set an account password first, then change the PIN." };
  }

  const parsed = diaryPinChangeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the form and try again.",
      errors: fieldErrors(parsed.error),
    };
  }
  if (parsed.data.currentPin === parsed.data.pin) {
    return { status: "error", message: "Choose a different PIN from the one you are replacing." };
  }
  const issue = pinIssue(parsed.data.pin);
  if (issue) return { status: "error", message: issue, errors: { pin: [issue] } };

  const check = await checkDiaryPin(user.id, parsed.data.currentPin);
  if (!check.ok) {
    if (check.reason === "locked") {
      return {
        status: "error",
        message: `Too many tries. Try again in ${lockClock(check.retryAfterSeconds)}.`,
      };
    }
    return { status: "error", message: "That current PIN does not match." };
  }

  const password = await requirePassword(user.id, parsed.data.password, "diary-password-change");
  if (!password.ok) return { status: "error", message: password.message };

  const db = await getDb();
  const now = new Date().toISOString();
  await db
    .update(diaryLocks)
    .set({
      pinHash: await hashPassword(parsed.data.pin),
      failedAttempts: 0,
      lockedUntil: null,
      changedAt: now,
      updatedAt: now,
    })
    .where(eq(diaryLocks.userId, user.id));
  await db
    .update(diaryMcpGrants)
    .set({ status: "revoked" })
    .where(
      and(
        eq(diaryMcpGrants.userId, user.id),
        inArray(diaryMcpGrants.status, ["pending", "approved"]),
      ),
    )
    .catch(() => undefined);
  await clearOtherDiaryUnlocks(user.id);
  await markDiaryUnlocked(user.id);
  await logDiaryLockEvent(user.id, "pin_changed", "PIN changed with the account password.");
  revalidatePath("/diary");
  revalidatePath("/settings/diary-lock");
  revalidatePath("/settings/ai-access");
  return { status: "success", message: "PIN changed. Open AI grants were revoked." };
}

export async function removeDiaryPin(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/diary-lock");
  if (!user.hasPassword) return { status: "error", message: "Set an account password first." };

  const parsed = diaryPinRemoveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the form and try again.",
      errors: fieldErrors(parsed.error),
    };
  }

  const check = await checkDiaryPin(user.id, parsed.data.currentPin);
  if (!check.ok) {
    if (check.reason === "locked") {
      return {
        status: "error",
        message: `Too many tries. Try again in ${lockClock(check.retryAfterSeconds)}.`,
      };
    }
    return { status: "error", message: "That PIN does not match." };
  }

  const password = await requirePassword(user.id, parsed.data.password, "diary-password-remove");
  if (!password.ok) return { status: "error", message: password.message };

  const db = await getDb();
  await db.delete(diaryLocks).where(eq(diaryLocks.userId, user.id));
  await db.delete(diaryBiometricCredentials).where(eq(diaryBiometricCredentials.userId, user.id));
  await db.delete(diaryWebauthnChallenges).where(eq(diaryWebauthnChallenges.userId, user.id));
  await db
    .update(diaryMcpGrants)
    .set({ status: "revoked" })
    .where(
      and(
        eq(diaryMcpGrants.userId, user.id),
        inArray(diaryMcpGrants.status, ["pending", "approved"]),
      ),
    )
    .catch(() => undefined);
  await clearDiaryUnlocks(user.id);
  await logDiaryLockEvent(user.id, "pin_removed", "Diary lock removed.");
  revalidatePath("/diary");
  revalidatePath("/settings/diary-lock");
  revalidatePath("/settings/ai-access");
  return {
    status: "success",
    message: "PIN removed. Your diary now opens with your account session alone.",
  };
}

/* -------------------------------------------------------------------------- */
/* Unlock                                                                     */
/* -------------------------------------------------------------------------- */

export async function unlockDiary(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");

  const parsed = diaryPinUnlockSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Enter all four digits." };
  }

  const check = await checkDiaryPin(user.id, parsed.data.pin);
  if (!check.ok) {
    if (check.reason === "not-configured") {
      return {
        status: "success",
        message: "No PIN is set on this diary.",
        redirectTo: diaryNextPath(formData.get("next")),
      };
    }
    if (check.reason === "locked") {
      return {
        status: "error",
        message: `Too many tries. Try again in ${lockClock(check.retryAfterSeconds)} or use your password.`,
        retryAfterSeconds: check.retryAfterSeconds,
      };
    }
    return {
      status: "error",
      message:
        check.attemptsLeft === 0
          ? "That PIN does not match. The next wrong try starts a cooldown."
          : `That PIN does not match. ${check.attemptsLeft} ${check.attemptsLeft === 1 ? "try" : "tries"} left.`,
    };
  }

  const next = diaryNextPath(formData.get("next"));
  // No revalidatePath here: it refreshes the current /diary/unlock route, whose
  // server check would redirect on the unlocked session and cut the cover
  // animation short. The destination is dynamic and reads the fresh session.
  return { status: "success", message: "The lock opened.", redirectTo: next };
}

export async function unlockDiaryWithPassword(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");

  const parsed = diaryPasswordUnlockSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Enter your account password." };
  }

  const password = await requirePassword(user.id, parsed.data.password, "diary-unlock-password");
  if (!password.ok) return { status: "error", message: password.message };

  await markDiaryUnlocked(user.id);
  const next = diaryNextPath(formData.get("next"));
  // Same reason as unlockDiary: no current-route refresh before the animation.
  return { status: "success", message: "The lock opened.", redirectTo: next };
}

export async function lockDiaryNow(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  await clearDiaryUnlocks(user.id);
  revalidatePath("/diary");
  const next = diaryNextPath(formData.get("next"));
  redirect(next === "/diary" ? "/diary/unlock" : next);
}

/**
 * Save how quickly the book closes after the reader leaves it. The change
 * closes every open session so a shorter window cannot inherit the old one.
 */
export async function setDiaryAutoLock(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/diary-lock");

  const parsed = diaryAutoLockSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Choose when the book should close.",
      errors: fieldErrors(parsed.error),
    };
  }

  const db = await getDb();
  const [existing] = await db
    .select({ userId: diaryLocks.userId })
    .from(diaryLocks)
    .where(eq(diaryLocks.userId, user.id))
    .limit(1);
  if (!existing) {
    return { status: "error", message: "Turn on the diary lock before choosing a close time." };
  }

  const seconds = parsed.data.autoLockSeconds;
  const option = diaryAutoLockOption(seconds);
  await db
    .update(diaryLocks)
    .set({ autoLockSeconds: seconds, updatedAt: new Date().toISOString() })
    .where(eq(diaryLocks.userId, user.id));
  await clearDiaryUnlocks(user.id);
  await logDiaryLockEvent(
    user.id,
    "auto_lock_changed",
    option.quiet ? `Closes after ${option.quiet}.` : "Closes on leaving the diary.",
  );
  revalidatePath("/settings/diary-lock");
  revalidatePath("/diary");

  return {
    status: "success",
    message: option.quiet
      ? `Close time saved. The book now stays open for ${option.quiet} after you leave it. It is closed right now; enter your PIN when you go back.`
      : "Close time saved. The book now closes the moment you leave it. It is closed right now; enter your PIN when you go back.",
  };
}

/* -------------------------------------------------------------------------- */
/* Email recovery                                                             */
/* -------------------------------------------------------------------------- */

export async function requestDiaryPinRecovery(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary/lock/recover");

  const db = await getDb();
  const [lock] = await db
    .select({ userId: diaryLocks.userId })
    .from(diaryLocks)
    .where(eq(diaryLocks.userId, user.id))
    .limit(1);
  if (!lock) return { status: "error", message: "No PIN is set on this diary." };
  if (!user.email) {
    return {
      status: "error",
      message: "This account has no email address. Use your account password to open the diary instead.",
    };
  }

  const parsed = diaryPinRecoveryRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Try again from the form." };

  if (looksAutomated(formData.get("website"), formData.get("startedAt"))) {
    return { status: "error", message: "That submission looked automated. Try again from the form." };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("diary-recovery-request", `${user.id}:${ip}`, 5, 3600);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many requests. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  if (process.env.NODE_ENV === "production" && !getEmailConfigStatus().configured) {
    return {
      status: "error",
      message: "Recovery email is unavailable right now. Use your account password instead.",
    };
  }

  if (await turnstileRejected(formData.get("cf-turnstile-response"), ip)) {
    return { status: "error", message: "The spam check did not pass. Please try again." };
  }

  const challengeId = crypto.randomUUID();
  const code = makeCode();
  const now = Date.now();
  await db
    .delete(diaryLockRecoveries)
    .where(eq(diaryLockRecoveries.userId, user.id))
    .catch(() => undefined);
  await db
    .delete(diaryLockRecoveries)
    .where(lt(diaryLockRecoveries.expiresAt, new Date(now).toISOString()))
    .catch(() => undefined);
  await db.insert(diaryLockRecoveries).values({
    id: challengeId,
    userId: user.id,
    email: user.email,
    codeHash: await hashPassword(code),
    tokenHash: null,
    attempts: 0,
    expiresAt: new Date(now + DIARY_RECOVERY_TTL_MS).toISOString(),
    verifiedAt: null,
    createdAt: new Date(now).toISOString(),
  });

  const origin = await siteOrigin();
  const delivery = await sendDiaryPinResetEmail({
    toEmail: user.email,
    recipientName: user.name,
    code,
    expiresMinutes: 15,
    recoverUrl: `${origin}/diary/lock/recover?challenge=${challengeId}`,
  });

  if (delivery === "failed" && process.env.NODE_ENV !== "production") {
    console.info(`[diary-lock] development recovery code for ${user.email}: ${code}`);
  } else if (delivery === "failed") {
    await db.delete(diaryLockRecoveries).where(eq(diaryLockRecoveries.id, challengeId)).catch(() => undefined);
    return {
      status: "error",
      message: "We could not send the email right now. Try again, or use your account password.",
    };
  }

  await logDiaryLockEvent(user.id, "recovery_requested", "Emailed PIN recovery requested.");
  return {
    status: "otp",
    message: `We sent a 6-digit code to ${maskEmail(user.email)}. It expires in 15 minutes.`,
    challengeId,
    maskedEmail: maskEmail(user.email),
  };
}

export async function verifyDiaryPinRecovery(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary/lock/recover");

  const parsed = diaryPinRecoveryVerifySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the code and try again.",
      errors: fieldErrors(parsed.error),
    };
  }

  const db = await getDb();
  const [row] = await db
    .select()
    .from(diaryLockRecoveries)
    .where(
      and(
        eq(diaryLockRecoveries.id, parsed.data.challengeId),
        eq(diaryLockRecoveries.userId, user.id),
        gt(diaryLockRecoveries.expiresAt, new Date().toISOString()),
      ),
    )
    .limit(1);
  if (!row) {
    return { status: "error", message: "That code expired. Request a new one." };
  }
  if (row.attempts >= RECOVERY_MAX_ATTEMPTS) {
    return { status: "error", message: "Too many wrong codes. Request a new one." };
  }

  if (!(await verifyPassword(parsed.data.code, row.codeHash))) {
    await db
      .update(diaryLockRecoveries)
      .set({ attempts: row.attempts + 1 })
      .where(eq(diaryLockRecoveries.id, row.id));
    const left = RECOVERY_MAX_ATTEMPTS - (row.attempts + 1);
    return {
      status: "error",
      message:
        left > 0
          ? `That code does not match. ${left} ${left === 1 ? "try" : "tries"} left.`
          : "Too many wrong codes. Request a new one.",
    };
  }

  const token = randomToken();
  const now = new Date();
  await db
    .update(diaryLockRecoveries)
    .set({
      tokenHash: await sha256Hex(token),
      verifiedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + DIARY_RECOVERY_TTL_MS).toISOString(),
      attempts: 0,
    })
    .where(eq(diaryLockRecoveries.id, row.id));
  await setRecoveryCookie(row.id, token);
  redirect("/settings/diary-lock?recovery=1");
}

export async function completeDiaryPinRecovery(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/diary-lock");

  const grant = await getDiaryRecoveryGrant(user.id);
  if (!grant) {
    return {
      status: "error",
      message: "That recovery link expired. Request a new code from the unlock screen.",
    };
  }

  const parsed = diaryPinRecoveryCompleteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the form and try again.",
      errors: fieldErrors(parsed.error),
    };
  }
  const issue = pinIssue(parsed.data.pin);
  if (issue) return { status: "error", message: issue, errors: { pin: [issue] } };

  const db = await getDb();
  const now = new Date().toISOString();
  await db
    .insert(diaryLocks)
    .values({
      userId: user.id,
      pinHash: await hashPassword(parsed.data.pin),
      failedAttempts: 0,
      lockedUntil: null,
      changedAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: diaryLocks.userId,
      set: {
        pinHash: await hashPassword(parsed.data.pin),
        failedAttempts: 0,
        lockedUntil: null,
        changedAt: now,
        updatedAt: now,
      },
    });

  await db.delete(diaryLockRecoveries).where(eq(diaryLockRecoveries.id, grant.challengeId));
  await db.delete(diaryBiometricCredentials).where(eq(diaryBiometricCredentials.userId, user.id));
  await db.delete(diaryWebauthnChallenges).where(eq(diaryWebauthnChallenges.userId, user.id));
  await db
    .update(diaryMcpGrants)
    .set({ status: "revoked" })
    .where(
      and(
        eq(diaryMcpGrants.userId, user.id),
        inArray(diaryMcpGrants.status, ["pending", "approved"]),
      ),
    )
    .catch(() => undefined);
  await clearDiaryUnlocks(user.id);
  await markDiaryUnlocked(user.id);
  await clearRecoveryCookie();
  await logDiaryLockEvent(user.id, "recovery_completed", "New PIN set after email recovery.");
  revalidatePath("/diary");
  revalidatePath("/settings/diary-lock");
  revalidatePath("/settings/ai-access");
  return {
    status: "success",
    message: "New PIN saved. Your pages are exactly where you left them.",
  };
}

/* -------------------------------------------------------------------------- */
/* MCP grant approval                                                         */
/* -------------------------------------------------------------------------- */

export async function decideDiaryGrant(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/ai-access");

  const parsed = diaryGrantDecisionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "That request is no longer valid.",
      errors: fieldErrors(parsed.error),
    };
  }

  if (parsed.data.decision === "deny") {
    const denied = await denyDiaryGrant(user.id, parsed.data.grantId);
    if (denied) await logDiaryLockEvent(user.id, "grant_denied", "AI diary request denied.");
    revalidatePath("/settings/ai-access");
    return {
      status: "success",
      message: denied ? "Request denied. The AI client was not given access." : "That request was already closed.",
    };
  }

  const [lock] = await (await getDb())
    .select({ userId: diaryLocks.userId })
    .from(diaryLocks)
    .where(eq(diaryLocks.userId, user.id))
    .limit(1);

  if (lock) {
    const pin = parsed.data.pin?.trim() ?? "";
    if (!/^\d{4}$/.test(pin)) {
      return { status: "error", message: "Enter your four-digit PIN to approve this request." };
    }
    const check = await checkDiaryPin(user.id, pin);
    if (!check.ok) {
      return {
        status: "error",
        message:
          check.reason === "locked"
            ? `Too many tries. Try again in ${lockClock(check.retryAfterSeconds)}.`
            : "That PIN does not match.",
      };
    }
  }

  const approved = await approveDiaryGrant(user.id, parsed.data.grantId);
  if (!approved) {
    return { status: "error", message: "That request expired. Ask the AI client to try again." };
  }
  await logDiaryLockEvent(user.id, "grant_approved", "AI diary request approved for 10 minutes.");
  revalidatePath("/settings/ai-access");
  revalidatePath("/diary");
  return {
    status: "success",
    message: "Approved for 10 minutes. The AI client can now use the diary, and the PIN was never shared with it.",
  };
}

export async function revokeDiaryGrantAction(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/settings/ai-access?grant=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/ai-access");
  const grantId = String(formData.get("grantId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(grantId)) redirect("/settings/ai-access");
  const db = await getDb();
  await db
    .update(diaryMcpGrants)
    .set({ status: "revoked" })
    .where(
      and(
        eq(diaryMcpGrants.id, grantId),
        eq(diaryMcpGrants.userId, user.id),
        eq(diaryMcpGrants.status, "approved"),
      ),
    );
  await logDiaryLockEvent(user.id, "grant_denied", "An approved AI diary grant was revoked.");
  revalidatePath("/settings/ai-access");
  redirect("/settings/ai-access?grant=revoked");
}

export async function revokeAllDiaryGrantsAction() {
  if (!(await assertSameOrigin())) redirect("/settings/ai-access?grant=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/ai-access");
  await revokeDiaryGrants(user.id);
  await logDiaryLockEvent(user.id, "grant_denied", "All AI diary grants were revoked.");
  revalidatePath("/settings/ai-access");
  redirect("/settings/ai-access?grant=revoked");
}
