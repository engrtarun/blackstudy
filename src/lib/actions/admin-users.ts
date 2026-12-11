"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { userSessions, users } from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { logAdminAction } from "@/lib/admin-audit";
import { assertSameOrigin, getAdminSession } from "@/lib/security";
import { fieldErrors, type ActionState } from "@/lib/validation";
import {
  adminCreateUserSchema,
  adminDeleteUserSchema,
  adminRevokeAllUserSessionsSchema,
  adminRevokeUserSessionSchema,
  adminToggleVerifiedSchema,
  adminToggleYellowBadgeSchema,
  adminUpdateUserSchema,
  parseGmailOrPhone,
} from "@/lib/validation/articles";

export async function createAdminUser(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "Invalid request origin." };
  }
  if (!(await getAdminSession())) {
    redirect("/admin/login");
  }

  const parsed = adminCreateUserSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      errors: fieldErrors(parsed.error),
    };
  }

  const input = parsed.data;
  const contact = parseGmailOrPhone(input.contact);
  if (!contact) {
    return {
      status: "error",
      message: "Only @gmail.com addresses or valid phone numbers are allowed.",
      errors: { contact: ["Only @gmail.com addresses or valid phone numbers are allowed."] },
    };
  }

  const db = await getDb();
  const contactWhere =
    contact.kind === "email"
      ? eq(users.email, contact.value)
      : eq(users.phone, contact.value);

  const existing = await db
    .select({ id: users.id, username: users.username, email: users.email, phone: users.phone })
    .from(users)
    .where(or(contactWhere, sql`lower(${users.username}) = ${input.username.toLowerCase()}`))
    .limit(2);

  for (const row of existing) {
    if (contact.kind === "email" && row.email === contact.value) {
      return {
        status: "error",
        message: "An account with that Gmail already exists.",
        errors: { contact: ["Gmail already registered."] },
      };
    }
    if (contact.kind === "phone" && row.phone === contact.value) {
      return {
        status: "error",
        message: "An account with that phone number already exists.",
        errors: { contact: ["Phone number already registered."] },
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

  const passwordHash = await hashPassword(input.password);
  const now = new Date().toISOString();
  const verified = input.verifiedBadge === "on" || input.verifiedBadge === "1" ? 1 : 0;
  const newUserId = crypto.randomUUID();

  await db.insert(users).values({
    id: newUserId,
    name: input.name,
    username: input.username,
    email: contact.kind === "email" ? contact.value : null,
    phone: contact.kind === "phone" ? contact.value : null,
    passwordHash,
    bio: input.bio || null,
    role: input.role,
    verifiedBadge: verified,
    socialLinks: "{}",
    createdAt: now,
    updatedAt: now,
  });

  await logAdminAction({
    action: "user.create",
    targetType: "user",
    targetId: newUserId,
    targetLabel: `@${input.username}`,
    metadata: { role: input.role, verified: Boolean(verified) },
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin");
  revalidatePath(`/u/${input.username}`);
  revalidatePath("/articles");
  revalidatePath("/sitemap.xml");

  return {
    status: "success",
    message: `Created @${input.username}${verified ? " with blue verified tick" : ""}.`,
  };
}

export async function updateAdminUser(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "Invalid request origin." };
  }
  if (!(await getAdminSession())) {
    redirect("/admin/login");
  }

  const parsed = adminUpdateUserSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted user fields.",
      errors: fieldErrors(parsed.error),
    };
  }

  const input = parsed.data;
  const db = await getDb();

  const [target] = await db
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(eq(users.id, input.id))
    .limit(1);

  if (!target) {
    return { status: "error", message: "User record not found." };
  }

  const normalizedEmail = input.email ? parseGmailOrPhone(input.email)?.value ?? null : null;
  const normalizedPhone = input.phone ? parseGmailOrPhone(input.phone)?.value ?? null : null;

  if (!normalizedEmail && !normalizedPhone) {
    return {
      status: "error",
      message: "Keep at least a Gmail address or phone number on the account.",
      errors: { email: ["Provide at least Gmail or phone."] },
    };
  }

  const collisionChecks = [sql`lower(${users.username}) = ${input.username.toLowerCase()}`];
  if (normalizedEmail) collisionChecks.push(eq(users.email, normalizedEmail));
  if (normalizedPhone) collisionChecks.push(eq(users.phone, normalizedPhone));

  const collisions = await db
    .select({ id: users.id, username: users.username, email: users.email, phone: users.phone })
    .from(users)
    .where(and(ne(users.id, input.id), or(...collisionChecks)))
    .limit(3);

  for (const row of collisions) {
    if (row.username.toLowerCase() === input.username.toLowerCase()) {
      return {
        status: "error",
        message: "That username belongs to another account.",
        errors: { username: ["Choose a unique username."] },
      };
    }
    if (normalizedEmail && row.email === normalizedEmail) {
      return {
        status: "error",
        message: "That Gmail belongs to another account.",
        errors: { email: ["Gmail already registered elsewhere."] },
      };
    }
    if (normalizedPhone && row.phone === normalizedPhone) {
      return {
        status: "error",
        message: "That phone number belongs to another account.",
        errors: { phone: ["Phone already registered elsewhere."] },
      };
    }
  }

  const verified = input.verifiedBadge === "on" || input.verifiedBadge === "1" ? 1 : 0;
  const now = new Date().toISOString();
  const nextPasswordHash = input.newPassword ? await hashPassword(input.newPassword) : undefined;

  await db
    .update(users)
    .set({
      name: input.name,
      username: input.username,
      email: normalizedEmail,
      phone: normalizedPhone,
      bio: input.bio || null,
      location: input.location || null,
      website: input.website || null,
      role: input.role,
      verifiedBadge: verified,
      ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
      updatedAt: now,
    })
    .where(eq(users.id, input.id));

  // A reset or a ban must not leave old devices signed in. The password action
  // for the account owner does the same thing.
  if (input.role === "banned" || nextPasswordHash) {
    await db
      .delete(userSessions)
      .where(eq(userSessions.userId, input.id))
      .catch(() => undefined);
  }

  await logAdminAction({
    action: nextPasswordHash ? "user.password_reset.admin" : "user.update",
    targetType: "user",
    targetId: input.id,
    targetLabel: `@${input.username}`,
    metadata: {
      role: input.role,
      passwordReset: Boolean(nextPasswordHash),
      verified: Boolean(verified),
    },
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin");
  revalidatePath(`/u/${target.username}`);
  revalidatePath(`/u/${input.username}`);
  revalidatePath("/articles");
  revalidatePath("/sitemap.xml");

  return {
    status: "success",
    message: `Saved @${input.username}${verified ? " (Verified)" : ""}${
      nextPasswordHash ? ". Password reset; all their active sessions were signed out." : ""
    }`,
  };
}

export async function toggleUserVerifiedBadge(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/admin/users?error=origin");
  if (!(await getAdminSession())) redirect("/admin/login");

  const parsed = adminToggleVerifiedSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const db = await getDb();
  const [target] = await db
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(eq(users.id, parsed.data.id))
    .limit(1);
  if (!target) redirect("/admin/users?error=missing");

  const nextVal = parsed.data.nextVerified === "1" ? 1 : 0;
  await db
    .update(users)
    .set({ verifiedBadge: nextVal, updatedAt: new Date().toISOString() })
    .where(eq(users.id, target.id));

  await logAdminAction({
    action: nextVal ? "user.badge.blue.grant" : "user.badge.blue.revoke",
    targetType: "user",
    targetId: target.id,
    targetLabel: `@${target.username}`,
  });

  revalidatePath("/admin/users");
  revalidatePath(`/u/${target.username}`);
  revalidatePath("/articles");
  redirect(`/admin/users?done=${nextVal ? "verified" : "unverified"}`);
}

export async function toggleUserYellowBadge(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/admin/users?error=origin");
  if (!(await getAdminSession())) redirect("/admin/login");
  const parsed = adminToggleYellowBadgeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");
  const db = await getDb();
  const [target] = await db.select({ id: users.id, username: users.username }).from(users)
    .where(eq(users.id, parsed.data.id)).limit(1);
  if (!target) redirect("/admin/users?error=missing");
  const nextVal = parsed.data.nextYellow === "1" ? 1 : 0;
  await db.update(users).set({ yellowBadge: nextVal, updatedAt: new Date().toISOString() }).where(eq(users.id, target.id));
  await logAdminAction({
    action: nextVal ? "user.badge.yellow.grant" : "user.badge.yellow.revoke",
    targetType: "user",
    targetId: target.id,
    targetLabel: `@${target.username}`,
  });
  revalidatePath("/admin/users");
  revalidatePath(`/u/${target.username}`);
  redirect(`/admin/users?done=${nextVal ? "yellow-verified" : "yellow-unverified"}`);
}

export async function deleteAdminUser(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/admin/users?error=origin");
  if (!(await getAdminSession())) redirect("/admin/login");

  const parsed = adminDeleteUserSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const db = await getDb();
  const [deleted] = await db
    .delete(users)
    .where(eq(users.id, parsed.data.id))
    .returning({ username: users.username });

  await logAdminAction({
    action: "user.delete",
    targetType: "user",
    targetId: parsed.data.id,
    targetLabel: deleted?.username ? `@${deleted.username}` : null,
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin");
  if (deleted?.username) revalidatePath(`/u/${deleted.username}`);
  revalidatePath("/articles");
  revalidatePath("/sitemap.xml");
  redirect("/admin/users?done=deleted");
}

/** Sign out one device for a user from the admin panel. */
export async function revokeAdminUserSession(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/admin/users?error=origin");
  if (!(await getAdminSession())) redirect("/admin/login");

  const parsed = adminRevokeUserSessionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const db = await getDb();
  const removed = await db
    .delete(userSessions)
    .where(
      and(
        eq(userSessions.id, parsed.data.sessionId),
        eq(userSessions.userId, parsed.data.userId),
      ),
    )
    .returning({ id: userSessions.id });

  if (removed.length > 0) {
    await logAdminAction({
      action: "user.session.revoke",
      targetType: "user",
      targetId: parsed.data.userId,
      metadata: { sessionId: parsed.data.sessionId },
    });
  }

  revalidatePath("/admin/users");
  revalidatePath("/admin");
  redirect(`/admin/users?done=${removed.length > 0 ? "session-revoked" : "session-missing"}`);
}

/** Sign out every device for a user from the admin panel. */
export async function revokeAllAdminUserSessions(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/admin/users?error=origin");
  if (!(await getAdminSession())) redirect("/admin/login");

  const parsed = adminRevokeAllUserSessionsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const db = await getDb();
  await db.delete(userSessions).where(eq(userSessions.userId, parsed.data.userId));

  await logAdminAction({
    action: "user.sessions.revoke",
    targetType: "user",
    targetId: parsed.data.userId,
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin");
  redirect("/admin/users?done=sessions-revoked");
}
