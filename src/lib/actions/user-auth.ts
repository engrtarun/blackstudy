"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { signupChallenges, users } from "@/db/schema";
import {
  createUserSession,
  hashPassword,
  revokeCurrentUserSession,
  sanitizeNextPath,
  verifyPassword,
} from "@/lib/auth";
import {
  assertSameOrigin,
  getClientIp,
  looksAutomated,
  rateLimit,
  turnstileRejected,
} from "@/lib/security";
import { fieldErrors, type ActionState } from "@/lib/validation";
import {
  loginSchema,
  parseGmailOrPhone,
  signupChallengeSchema,
  signupOtpSchema,
  signupSchema,
} from "@/lib/validation/articles";
import { getEmailConfigStatus, sendSignupOtpEmail } from "@/lib/email";

const SIGNUP_OTP_TTL_MINUTES = 10;
const SIGNUP_OTP_MAX_ATTEMPTS = 5;
const SIGNUP_OTP_RESEND_SECONDS = 60;

function makeSignupCode() {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
  return String(value % 1_000_000).padStart(6, "0");
}

/** `aa***@gmail.com`: enough to recognise the inbox, not enough to leak it. */
function maskEmail(email: string) {
  const [local = "", domain = "gmail.com"] = email.split("@");
  const head = local.slice(0, 2);
  return `${head}${"*".repeat(Math.max(2, local.length - head.length))}@${domain}`;
}

async function findSignupConflicts(email: string, phone: string | null, username: string) {
  const db = await getDb();
  const conditions = [
    eq(users.email, email),
    sql`lower(${users.username}) = ${username.toLowerCase()}`,
  ];
  if (phone) conditions.push(eq(users.phone, phone));
  return db
    .select({ id: users.id, email: users.email, phone: users.phone, username: users.username })
    .from(users)
    .where(or(...conditions))
    .limit(3);
}

async function deliverSignupCode(email: string, name: string, code: string) {
  const delivery = await sendSignupOtpEmail({
    toEmail: email,
    recipientName: name,
    code,
    expiresMinutes: SIGNUP_OTP_TTL_MINUTES,
  });
  if (delivery === "sent") return true;
  // Local development has no email key. Log the code to the dev server so the
  // flow is testable; production always fails closed.
  if (process.env.NODE_ENV !== "production" && !getEmailConfigStatus().configured) {
    console.info(`[signup-otp] development code for ${email}: ${code}`);
    return true;
  }
  return false;
}

export async function signupUser(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  const input = parsed.data;
  const parsedContact = parseGmailOrPhone(input.contact);
  if (!parsedContact) {
    return {
      status: "error",
      message: "Only @gmail.com addresses or valid phone numbers are allowed.",
      errors: { contact: ["Only @gmail.com addresses or valid phone numbers are allowed."] },
    };
  }

  if (looksAutomated(formData.get("website"), formData.get("startedAt"))) {
    return { status: "error", message: "That submission looked automated. Try again from the form." };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("user-signup", ip, 8, 3600);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many accounts created from this network. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  if (await turnstileRejected(formData.get("cf-turnstile-response"), ip)) {
    return { status: "error", message: "The spam check did not pass. Please try again." };
  }

  // A Gmail address is the verification channel for every account. Phone
  // sign-ups must provide one because SMS OTP is not a ₹0 feature.
  const email = parsedContact.kind === "email" ? parsedContact.value : input.alertsEmail;
  if (!email) {
    return {
      status: "error",
      message: "Add a Gmail address to verify your account.",
      errors: { alertsEmail: ["Add a Gmail address to verify your account."] },
    };
  }
  const phone = parsedContact.kind === "phone" ? parsedContact.value : null;

  const existing = await findSignupConflicts(email, phone, input.username);
  for (const row of existing) {
    if (parsedContact.kind === "email" && row.email === email) {
      return {
        status: "error",
        message: "An account with this Gmail already exists.",
        errors: { contact: ["This Gmail is already registered."] },
      };
    }
    if (parsedContact.kind === "phone" && row.phone === phone) {
      return {
        status: "error",
        message: "An account with this phone number already exists.",
        errors: { contact: ["This phone number is already registered."] },
      };
    }
    if (parsedContact.kind === "phone" && row.email === email) {
      return {
        status: "error",
        message: "An account with this Gmail already exists.",
        errors: { alertsEmail: ["This Gmail is already registered."] },
      };
    }
    if (row.username.toLowerCase() === input.username.toLowerCase()) {
      return {
        status: "error",
        message: "That username is already taken.",
        errors: { username: ["Choose a different username."] },
      };
    }
  }

  const db = await getDb();
  await db
    .delete(signupChallenges)
    .where(lt(signupChallenges.expiresAt, new Date().toISOString()))
    .catch(() => undefined);

  const challengeId = crypto.randomUUID();
  const now = new Date();
  const code = makeSignupCode();
  const [passwordHash, codeHash] = await Promise.all([
    hashPassword(input.password),
    hashPassword(code),
  ]);

  await db.insert(signupChallenges).values({
    id: challengeId,
    email,
    phone,
    name: input.name,
    username: input.username,
    passwordHash,
    nextPath: input.next ?? null,
    codeHash,
    attempts: 0,
    expiresAt: new Date(now.getTime() + SIGNUP_OTP_TTL_MINUTES * 60_000).toISOString(),
    createdAt: now.toISOString(),
  });

  if (!(await deliverSignupCode(email, input.name, code))) {
    await db
      .delete(signupChallenges)
      .where(eq(signupChallenges.id, challengeId))
      .catch(() => undefined);
    return {
      status: "error",
      message: "We could not send the verification email. Please try again in a moment.",
    };
  }

  const masked = maskEmail(email);
  return {
    status: "otp",
    message: `We sent a 6-digit code to ${masked}.`,
    challengeId,
    maskedEmail: masked,
  };
}

export async function verifySignupOtp(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const parsed = signupOtpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter the 6-digit code from the email.",
      errors: fieldErrors(parsed.error),
    };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("signup-otp-verify", ip, 20, 900);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  const db = await getDb();
  const [challenge] = await db
    .select()
    .from(signupChallenges)
    .where(eq(signupChallenges.id, parsed.data.challengeId))
    .limit(1);

  if (!challenge) {
    return { status: "error", message: "That code expired. Start over to get a new one." };
  }
  if (challenge.expiresAt <= new Date().toISOString()) {
    await db
      .delete(signupChallenges)
      .where(eq(signupChallenges.id, challenge.id))
      .catch(() => undefined);
    return { status: "error", message: "That code expired. Start over to get a new one." };
  }
  if (challenge.attempts >= SIGNUP_OTP_MAX_ATTEMPTS) {
    await db
      .delete(signupChallenges)
      .where(eq(signupChallenges.id, challenge.id))
      .catch(() => undefined);
    return { status: "error", message: "Too many wrong codes. Start over to get a new one." };
  }

  if (!(await verifyPassword(parsed.data.code, challenge.codeHash))) {
    await db
      .update(signupChallenges)
      .set({ attempts: challenge.attempts + 1 })
      .where(eq(signupChallenges.id, challenge.id));
    return { status: "error", message: "That code is not correct. Check the email and try again." };
  }

  // Re-check at the last moment: another tab or a Google sign-in could have
  // taken the same email, phone or username while this challenge was pending.
  const conflicts = await findSignupConflicts(challenge.email, challenge.phone, challenge.username);
  if (conflicts.length > 0) {
    return {
      status: "error",
      message: "An account with this email, phone or username already exists. Start over.",
    };
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  try {
    await db.insert(users).values({
      id: userId,
      name: challenge.name,
      username: challenge.username,
      email: challenge.email,
      phone: challenge.phone,
      passwordHash: challenge.passwordHash,
      role: "member",
      createdAt: now,
      updatedAt: now,
    });
  } catch {
    return {
      status: "error",
      message: "Could not create your account. The details may already be in use.",
    };
  }

  await db
    .delete(signupChallenges)
    .where(eq(signupChallenges.id, challenge.id))
    .catch(() => undefined);
  await createUserSession(userId);
  const destination = sanitizeNextPath(challenge.nextPath ?? undefined, "/write");
  revalidatePath("/", "layout");
  redirect(destination);
}

export async function resendSignupOtp(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const parsed = signupChallengeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "That request expired. Start over to get a new code." };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("signup-otp-resend", ip, 10, 3600);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many code requests. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  const db = await getDb();
  const [challenge] = await db
    .select()
    .from(signupChallenges)
    .where(eq(signupChallenges.id, parsed.data.challengeId))
    .limit(1);

  if (!challenge) {
    return { status: "error", message: "That request expired. Start over to get a new code." };
  }

  const now = Date.now();
  if (challenge.expiresAt <= new Date(now).toISOString()) {
    await db
      .delete(signupChallenges)
      .where(eq(signupChallenges.id, challenge.id))
      .catch(() => undefined);
    return { status: "error", message: "That code expired. Start over to get a new one." };
  }

  const waited = (now - Date.parse(challenge.createdAt)) / 1000;
  if (Number.isFinite(waited) && waited < SIGNUP_OTP_RESEND_SECONDS) {
    return {
      status: "error",
      message: `Wait ${Math.ceil(SIGNUP_OTP_RESEND_SECONDS - waited)} seconds before asking for another code.`,
    };
  }

  const code = makeSignupCode();
  if (!(await deliverSignupCode(challenge.email, challenge.name, code))) {
    return {
      status: "error",
      message: "We could not send another code. Please try again in a moment.",
    };
  }

  const codeHash = await hashPassword(code);
  await db
    .update(signupChallenges)
    .set({
      codeHash,
      attempts: 0,
      expiresAt: new Date(now + SIGNUP_OTP_TTL_MINUTES * 60_000).toISOString(),
      createdAt: new Date(now).toISOString(),
    })
    .where(eq(signupChallenges.id, challenge.id));

  const masked = maskEmail(challenge.email);
  return {
    status: "otp",
    message: `We sent a new code to ${masked}.`,
    challengeId: challenge.id,
    maskedEmail: masked,
  };
}

export async function loginUser(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("user-login", ip, 10, 900);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many login attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  const { identifier, password, next } = parsed.data;
  const parsedContact = parseGmailOrPhone(identifier);
  const lookupCondition =
    parsedContact?.kind === "email"
      ? eq(users.email, parsedContact.value)
      : parsedContact?.kind === "phone"
        ? eq(users.phone, parsedContact.value)
        : sql`lower(${users.username}) = ${identifier.toLowerCase()}`;

  const db = await getDb();
  const [user] = await db
    .select({
      id: users.id,
      passwordHash: users.passwordHash,
      role: users.role,
    })
    .from(users)
    .where(lookupCondition)
    .limit(1);

  if (!user) {
    return { status: "error", message: "Incorrect Gmail, phone number, username or password." };
  }

  if (!user.passwordHash) {
    return {
      status: "error",
      message: "This account uses Google Sign-In. Click 'Continue with Google' above.",
    };
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    return { status: "error", message: "Incorrect email/username or password." };
  }

  if (user.role === "banned") {
    return { status: "error", message: "This account has been suspended by moderation." };
  }

  await createUserSession(user.id);
  const destination = sanitizeNextPath(next, "/articles");
  revalidatePath("/", "layout");
  redirect(destination);
}

export async function logoutUser(formData?: FormData) {
  if (await assertSameOrigin()) {
    await revokeCurrentUserSession();
  }
  const nextPath = sanitizeNextPath(formData?.get("next"), "/articles");
  revalidatePath("/", "layout");
  redirect(nextPath);
}
