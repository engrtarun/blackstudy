"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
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
  verifyTurnstile,
} from "@/lib/security";
import { fieldErrors, type ActionState } from "@/lib/validation";
import { loginSchema, parseGmailOrPhone, signupSchema } from "@/lib/validation/articles";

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

  if (!(await verifyTurnstile(formData.get("cf-turnstile-response"), ip))) {
    return { status: "error", message: "The spam check did not pass. Please try again." };
  }

  const db = await getDb();
  const contactCondition =
    parsedContact.kind === "email"
      ? eq(users.email, parsedContact.value)
      : eq(users.phone, parsedContact.value);

  const existing = await db
    .select({ id: users.id, email: users.email, phone: users.phone, username: users.username })
    .from(users)
    .where(or(contactCondition, sql`lower(${users.username}) = ${input.username.toLowerCase()}`))
    .limit(2);

  for (const row of existing) {
    if (parsedContact.kind === "email" && row.email === parsedContact.value) {
      return {
        status: "error",
        message: "An account with this Gmail already exists.",
        errors: { contact: ["This Gmail is already registered."] },
      };
    }
    if (parsedContact.kind === "phone" && row.phone === parsedContact.value) {
      return {
        status: "error",
        message: "An account with this phone number already exists.",
        errors: { contact: ["This phone number is already registered."] },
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

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(input.password);

  try {
    await db.insert(users).values({
      id: userId,
      name: input.name,
      username: input.username,
      email: parsedContact.kind === "email" ? parsedContact.value : null,
      phone: parsedContact.kind === "phone" ? parsedContact.value : null,
      passwordHash,
      role: "member",
      createdAt: now,
      updatedAt: now,
    });
    await createUserSession(userId);
  } catch {
    return { status: "error", message: "Could not create your account right now. Please try again." };
  }

  const destination = sanitizeNextPath(input.next, "/write");
  revalidatePath("/", "layout");
  redirect(destination);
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
