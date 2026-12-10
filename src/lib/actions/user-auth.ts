"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, lt, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { signupChallenges, users } from "@/db/schema";
import {
  createUserSession,
  hashPassword,
  revokeCurrentUserSession,
  sanitizeNextPath,
  verifyPassword,
} from "@/lib/auth";
import { gmailCanonicalLocal } from "@/lib/gmail";
import { captureServerEvent } from "@/lib/posthog-server";
import { postHogLog } from "@/lib/posthog-logs";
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
import {
  parseSignupChallengeCookie,
  SIGNUP_CHALLENGE_COOKIE,
} from "@/lib/signup-challenge-cookie";

const SIGNUP_OTP_TTL_MINUTES = 10;
const SIGNUP_OTP_MAX_ATTEMPTS = 5;
const SIGNUP_OTP_RESEND_SECONDS = 60;

/**
 * Normalise the identifier so `John.Doe+tag@gmail.com`, `johndoe@gmail.com` and
 * `JOHNDOE@GMAIL.COM` share one per-account counter instead of three.
 */
function loginAccountKey(identifier: string) {
  const contact = parseGmailOrPhone(identifier);
  if (contact?.kind === "email") return gmailCanonicalLocal(contact.value) ?? contact.value;
  if (contact?.kind === "phone") return contact.value;
  return identifier.toLowerCase();
}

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
  const gmailKey = gmailCanonicalLocal(email);
  const conditions = [
    eq(users.email, email),
    sql`lower(${users.username}) = ${username.toLowerCase()}`,
  ];
  if (phone) conditions.push(eq(users.phone, phone));
  if (gmailKey) {
    // Match the same Gmail mailbox even when it was written with dots or a
    // `+tag`. Otherwise one inbox can own several BlackStudy accounts and
    // Google sign-in can land in the wrong one.
    conditions.push(sql`lower(${users.email}) like '%@gmail.com' and replace(substr(lower(${users.email}), 1, case when instr(lower(${users.email}), '+') > 0 and instr(lower(${users.email}), '+') < instr(lower(${users.email}), '@') then instr(lower(${users.email}), '+') - 1 else instr(lower(${users.email}), '@') - 1 end), '.', '') = ${gmailKey}`);
  }
  return db
    .select({ id: users.id, email: users.email, phone: users.phone, username: users.username })
    .from(users)
    .where(or(...conditions))
    .limit(6);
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

async function signupCookieOptions() {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: !local,
    path: "/signup",
  };
}

async function setSignupChallengeCookie(challengeId: string, maskedEmail: string) {
  const store = await cookies();
  store.set(
    SIGNUP_CHALLENGE_COOKIE,
    JSON.stringify({ challengeId, maskedEmail }),
    { ...(await signupCookieOptions()), maxAge: SIGNUP_OTP_TTL_MINUTES * 60 },
  );
}

async function clearSignupChallengeCookie() {
  const store = await cookies();
  store.set(SIGNUP_CHALLENGE_COOKIE, "", {
    ...(await signupCookieOptions()),
    maxAge: 0,
  });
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
  const limit = await rateLimit("user-signup", ip, 20, 3600);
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
    const signupGmailKey = gmailCanonicalLocal(email);
    if (
      signupGmailKey &&
      row.email &&
      gmailCanonicalLocal(row.email) === signupGmailKey
    ) {
      const field = parsedContact.kind === "email" ? "contact" : "alertsEmail";
      return {
        status: "error",
        message: "An account with this Gmail already exists.",
        errors: { [field]: ["This Gmail is already registered."] },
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
  await setSignupChallengeCookie(challengeId, masked);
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
  const limit = await rateLimit("signup-otp-verify", `${ip}:${parsed.data.challengeId}`, 20, 900);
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
    await clearSignupChallengeCookie();
    return { status: "error", message: "That code expired. Start over to get a new one." };
  }
  if (challenge.expiresAt <= new Date().toISOString()) {
    await db
      .delete(signupChallenges)
      .where(eq(signupChallenges.id, challenge.id))
      .catch(() => undefined);
    await clearSignupChallengeCookie();
    return { status: "error", message: "That code expired. Start over to get a new one." };
  }
  if (challenge.attempts >= SIGNUP_OTP_MAX_ATTEMPTS) {
    await db
      .delete(signupChallenges)
      .where(eq(signupChallenges.id, challenge.id))
      .catch(() => undefined);
    await clearSignupChallengeCookie();
    return { status: "error", message: "Too many wrong codes. Start over to get a new one." };
  }

  if (!(await verifyPassword(parsed.data.code, challenge.codeHash))) {
    // Atomic increment: two parallel wrong guesses must not share the same
    // pre-read attempt count and undercount.
    const [claim] = await db
      .update(signupChallenges)
      .set({ attempts: sql`${signupChallenges.attempts} + 1` })
      .where(
        and(
          eq(signupChallenges.id, challenge.id),
          lt(signupChallenges.attempts, SIGNUP_OTP_MAX_ATTEMPTS),
        ),
      )
      .returning({ attempts: signupChallenges.attempts });

    if (!claim) {
      await db
        .delete(signupChallenges)
        .where(eq(signupChallenges.id, challenge.id))
        .catch(() => undefined);
      await clearSignupChallengeCookie();
      return { status: "error", message: "Too many wrong codes. Start over to get a new one." };
    }
    return { status: "error", message: "That code is not correct. Check the email and try again." };
  }

  // Re-check at the last moment: another tab or a Google sign-in could have
  // taken the same email, phone or username while this challenge was pending.
  const conflicts = await findSignupConflicts(challenge.email, challenge.phone, challenge.username);
  if (conflicts.length > 0) {
    await clearSignupChallengeCookie();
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
  await clearSignupChallengeCookie();
  await createUserSession(userId, "signup");
  await captureServerEvent({
    distinctId: userId,
    event: "user_signed_up",
    properties: { method: "password", signup_channel: challenge.phone ? "phone" : "gmail" },
  });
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
  const limit = await rateLimit("signup-otp-resend", `${ip}:${parsed.data.challengeId}`, 10, 3600);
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

  // Claim the resend before sending so two parallel clicks cannot both pass
  // the cooldown and leave the user holding a code whose hash was overwritten.
  const claimedAt = new Date(now).toISOString();
  const [claimed] = await db
    .update(signupChallenges)
    .set({ createdAt: claimedAt })
    .where(
      and(
        eq(signupChallenges.id, challenge.id),
        eq(signupChallenges.createdAt, challenge.createdAt),
      ),
    )
    .returning({ id: signupChallenges.id });

  if (!claimed) {
    return {
      status: "error",
      message: "Another code request is already in progress. Wait a moment and try again.",
    };
  }

  const code = makeSignupCode();
  if (!(await deliverSignupCode(challenge.email, challenge.name, code))) {
    await db
      .update(signupChallenges)
      .set({ createdAt: challenge.createdAt })
      .where(eq(signupChallenges.id, challenge.id))
      .catch(() => undefined);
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
      createdAt: claimedAt,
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

/** "Use a different Gmail": drop the pending challenge and its cookie. */
export async function abandonSignupChallenge() {
  if (await assertSameOrigin()) {
    const store = await cookies();
    const pending = parseSignupChallengeCookie(store.get(SIGNUP_CHALLENGE_COOKIE)?.value);
    if (pending) {
      const db = await getDb();
      await db
        .delete(signupChallenges)
        .where(eq(signupChallenges.id, pending.challengeId))
        .catch(() => undefined);
    }
  }
  await clearSignupChallengeCookie();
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

  const { identifier, password, next } = parsed.data;
  const parsedContact = parseGmailOrPhone(identifier);

  const ip = await getClientIp();
  // Scope the limit to this IP + identifier so one busy campus NAT does not
  // lock every student out of their own account.
  const limit = await rateLimit("user-login", `${ip}:${identifier.toLowerCase()}`, 10, 900);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many login attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  // A high per-account ceiling catches distributed guessing across many IPs
  // without turning one wrong password into an account lockout.
  const accountLimit = await rateLimit("user-login-account", loginAccountKey(identifier), 50, 900);
  if (!accountLimit.allowed) {
    return {
      status: "error",
      message: `Too many attempts for this account. Try again in ${Math.ceil(accountLimit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  const emailAddress = parsedContact?.kind === "email" ? parsedContact.value : null;
  // Gmail treats dots and +tags as the same inbox. Match the canonical form as
  // well as the exact spelling, and never guess when two rows share a mailbox.
  const gmailKey = emailAddress ? gmailCanonicalLocal(emailAddress) : null;
  const lookupCondition = emailAddress
    ? or(
        eq(users.email, emailAddress),
        gmailKey === null
          ? undefined
          : sql`lower(${users.email}) like '%@gmail.com' and replace(substr(lower(${users.email}), 1, case when instr(lower(${users.email}), '+') > 0 and instr(lower(${users.email}), '+') < instr(lower(${users.email}), '@') then instr(lower(${users.email}), '+') - 1 else instr(lower(${users.email}), '@') - 1 end), '.', '') = ${gmailKey}`,
      )
    : parsedContact?.kind === "phone"
      ? eq(users.phone, parsedContact.value)
      : sql`lower(${users.username}) = ${identifier.toLowerCase()}`;

  const db = await getDb();
  const selectColumns = {
    id: users.id,
    email: users.email,
    username: users.username,
    passwordHash: users.passwordHash,
    role: users.role,
  };
  let candidates = await db
    .select(selectColumns)
    .from(users)
    .where(lookupCondition)
    .orderBy(sql`case when lower(${users.email}) = ${emailAddress ?? ""} then 0 else 1 end`)
    .limit(emailAddress ? 2 : 1);

  const exactEmail = emailAddress
    ? candidates.find((row) => row.email?.toLowerCase() === emailAddress)
    : undefined;
  const ambiguousEmail = Boolean(emailAddress && !exactEmail && candidates.length > 1);
  let user = emailAddress ? (exactEmail ?? (candidates.length === 1 ? candidates[0] : undefined)) : candidates[0];

  // An all-digit username is valid, but parseGmailOrPhone reads it as a phone
  // number. Retry as a username before declaring failure.
  if (!user && parsedContact?.kind === "phone") {
    candidates = await db
      .select(selectColumns)
      .from(users)
      .where(sql`lower(${users.username}) = ${identifier.toLowerCase()}`)
      .limit(1);
    user = candidates[0];
  }

  const isDev = process.env.NODE_ENV !== "production";

  if (!user) {
    if (isDev) {
      console.info("[login] no local account matched", { identifier });
      return {
        status: "error",
        message: ambiguousEmail
          ? "This Gmail matches more than one local account. Use the exact address or username."
          : `No local account matches "${identifier}". Create an account first or check the spelling.`,
      };
    }
    return { status: "error", message: "Incorrect Gmail, phone number, username or password." };
  }

  // Check suspension before password correctness: a wrong password on a
  // suspended account must not reveal whether the password was right.
  if (user.role === "banned") {
    return { status: "error", message: "This account has been suspended by moderation." };
  }

  if (!user.passwordHash) {
    return {
      status: "error",
      message:
        'This account was created with Google and has no password yet. Use "Continue with Google", then set a password in Account & Password if you want Gmail + password login too.',
    };
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    if (isDev) {
      console.info("[login] wrong password", { identifier, username: user.username });
      return {
        status: "error",
        message: `Password is incorrect for @${user.username}.`,
      };
    }
    return { status: "error", message: "Incorrect Gmail, phone number, username or password." };
  }

  await createUserSession(user.id, "password");
  postHogLog("info", "password login succeeded", { method: "password" });
  await captureServerEvent({
    distinctId: user.id,
    event: "user_logged_in",
    properties: { method: "password" },
  });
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
