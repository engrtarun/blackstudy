"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  clearRememberedAccountsForUser,
  clearUserSessionCookie,
  getCurrentUser,
  hashPassword,
  markCurrentSessionReauthenticated,
  revokeAllUserSessions,
  revokeOtherUserSessions,
  verifyPassword,
} from "@/lib/auth";
import { assertSameOrigin } from "@/lib/security";
import { fieldErrors, type ActionState } from "@/lib/validation";
import {
  avatarUpdateSchema,
  changePasswordSchema,
  deleteAccountSchema,
  isSafeHttpUrlOnly,
  profileUpdateSchema,
  type UserSocialLinks,
} from "@/lib/validation/articles";

function parseSubmittedCustomLinks(
  rawJson: string | undefined,
  c1Label: string,
  c1Url: string,
  c2Label: string,
  c2Url: string,
): { links: { label: string; url: string }[]; error?: string } {
  if (rawJson !== undefined) {
    try {
      const parsed = JSON.parse(rawJson);
      if (!Array.isArray(parsed)) {
        return { links: [], error: "Invalid custom links payload." };
      }
      const links: { label: string; url: string }[] = [];
      for (const entry of parsed.slice(0, 5)) {
        if (!entry || typeof entry !== "object") continue;
        const label =
          typeof (entry as { label?: unknown }).label === "string"
            ? (entry as { label: string }).label.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 40)
            : "";
        const url =
          typeof (entry as { url?: unknown }).url === "string"
            ? (entry as { url: string }).url.trim()
            : "";
        if (!url) continue;
        if (!isSafeHttpUrlOnly(url) || url.length > 300) {
          return {
            links: [],
            error: "Every custom link must be a valid http:// or https:// URL.",
          };
        }
        links.push({ label: label || `Link ${links.length + 1}`, url });
      }
      return { links };
    } catch {
      return { links: [], error: "Could not parse custom links." };
    }
  }

  const fallback: { label: string; url: string }[] = [];
  if (c1Url) fallback.push({ label: c1Label || "Link 1", url: c1Url });
  if (c2Url) fallback.push({ label: c2Label || "Link 2", url: c2Url });
  return { links: fallback };
}

export async function updateProfile(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Sign in to update your profile." };
  }

  const parsed = profileUpdateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  const input = parsed.data;
  const db = await getDb();
  const nextUsername = input.username ?? user.username;

  if (nextUsername !== user.username) {
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(sql`lower(${users.username}) = ${nextUsername.toLowerCase()}`, ne(users.id, user.id)))
      .limit(1);
    if (existing) {
      return {
        status: "error",
        message: "That username is already taken.",
        errors: { username: ["Choose a different username."] },
      };
    }
  }

  // The profile email is a login identifier and the key Google sign-in links
  // on. Changing it without proving control of the new inbox lets an attacker
  // pre-hijack a Gmail. Freeze it until a verified change flow exists.
  const customParsed = parseSubmittedCustomLinks(
    input.customLinksJson,
    input.customLabel1,
    input.customUrl1,
    input.customLabel2,
    input.customUrl2,
  );
  if (customParsed.error) {
    return {
      status: "error",
      message: customParsed.error,
      errors: { customLinksJson: [customParsed.error] },
    };
  }

  const socialLinks: UserSocialLinks = {
    ...(input.github ? { github: input.github } : {}),
    ...(input.linkedin ? { linkedin: input.linkedin } : {}),
    ...(input.instagram ? { instagram: input.instagram } : {}),
    ...(input.youtube ? { youtube: input.youtube } : {}),
    ...(input.x ? { x: input.x } : {}),
    ...(customParsed.links.length > 0 ? { customLinks: customParsed.links } : {}),
  };

  try {
    await db
      .update(users)
      .set({
        name: input.name,
        username: nextUsername,
        bio: input.bio || null,
        gender: input.gender || null,
        pronouns: input.pronouns || null,
        location: input.location || null,
        website: input.website || null,
        socialLinks: JSON.stringify(socialLinks),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, user.id));
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.includes("UNIQUE")) {
      if (msg.includes("users.email")) {
        return {
          status: "error",
          message: "That Gmail is already linked to another account.",
          errors: { email: ["This Gmail is already registered."] },
        };
      }
      return {
        status: "error",
        message: "That username is already taken.",
        errors: { username: ["Choose a different username."] },
      };
    }
    return { status: "error", message: "Could not save your profile right now." };
  }

  revalidatePath("/articles");
  revalidatePath("/sitemap.xml");

  if (nextUsername !== user.username) {
    revalidatePath(`/u/${nextUsername}`);
    redirect(`/u/${nextUsername}`);
  }

  revalidatePath(`/u/${user.username}`);

  return {
    status: "success",
    message: `Profile saved. Public page updated at /u/${nextUsername}.`,
  };
}

export async function updateAvatar(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Sign in to update your profile picture." };
  }

  const parsed = avatarUpdateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Check the image link.", errors: fieldErrors(parsed.error) };
  }

  const nextUrl = parsed.data.avatarUrl || null;
  const db = await getDb();
  const target = parsed.data.avatarTarget ?? "primary";
  if (target === "secondary" && !user.verifiedBadge) {
    return { status: "error", message: "A second animated profile picture is available for blue verified accounts." };
  }
  try {
    await db
      .update(users)
      .set(target === "secondary"
        ? { avatarUrlSecondary: nextUrl, updatedAt: new Date().toISOString() }
        : { avatarUrl: nextUrl, updatedAt: new Date().toISOString() })
      .where(eq(users.id, user.id));
  } catch {
    return { status: "error", message: "Could not save your profile picture." };
  }

  revalidatePath(`/u/${user.username}`);
  revalidatePath("/articles");

  return {
    status: "success",
    message: nextUrl ? "Profile picture updated." : "Profile picture removed; initials avatar restored.",
  };
}

export async function changeUserPassword(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Sign in to update your password." };
  }

  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  const db = await getDb();
  const [record] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  if (record?.passwordHash) {
    if (!parsed.data.currentPassword) {
      return {
        status: "error",
        message: "Enter your current password first.",
        errors: { currentPassword: ["Current password is required."] },
      };
    }
    const valid = await verifyPassword(parsed.data.currentPassword, record.passwordHash);
    if (!valid) {
      return {
        status: "error",
        message: "Current password is incorrect.",
        errors: { currentPassword: ["That password does not match."] },
      };
    }
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  await db
    .update(users)
    .set({
      passwordHash: newHash,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(users.id, user.id));

  // A stolen session must not survive a password change. Keep this browser
  // signed in; every other device is signed out.
  await revokeOtherUserSessions(user.id);
  // The owner just proved the old password (or set the first one), so device
  // management stays unlocked on this browser for the usual short window.
  await markCurrentSessionReauthenticated(user.id).catch(() => false);

  return {
    status: "success",
    message: "Password updated. Other devices have been signed out.",
  };
}

/**
 * Panic button for a lost or shared device: drops every server session for
 * this account, then signs this browser out too.
 */
export async function signOutEverywhere() {
  if (!(await assertSameOrigin())) {
    redirect("/login");
  }
  const user = await getCurrentUser();
  if (user) {
    await clearRememberedAccountsForUser(user.id);
    await revokeAllUserSessions(user.id);
  }
  await clearUserSessionCookie();
  revalidatePath("/", "layout");
  redirect("/login");
}

/**
 * Permanent self-service account deletion. Requires typing the exact username.
 * Password accounts must re-enter the password; Google-only accounts created
 * without one use the username + explicit acknowledgement instead.
 */
export async function deleteUserAccount(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Sign in to delete your account." };
  }

  const parsed = deleteAccountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Confirm the deletion before continuing.",
      errors: fieldErrors(parsed.error),
    };
  }

  if (parsed.data.confirmUsername.toLowerCase() !== user.username.toLowerCase()) {
    return {
      status: "error",
      message: "The username does not match this account.",
      errors: { confirmUsername: ["Type your exact username."] },
    };
  }

  const db = await getDb();
  const [record] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  if (!record) {
    return { status: "error", message: "This account no longer exists." };
  }

  if (record.passwordHash) {
    if (!parsed.data.password) {
      return {
        status: "error",
        message: "Enter your current password to delete the account.",
        errors: { password: ["Current password is required."] },
      };
    }
    if (!(await verifyPassword(parsed.data.password, record.passwordHash))) {
      return {
        status: "error",
        message: "That password is incorrect.",
        errors: { password: ["That password does not match."] },
      };
    }
  }

  try {
    // D1 cascades sessions, articles, comments, follows, notifications, media
    // rows and reset challenges. Reviews keep their text with a null user id.
    await db.delete(users).where(eq(users.id, user.id));
  } catch {
    return { status: "error", message: "Could not delete the account right now. Try again." };
  }

  await clearUserSessionCookie();
  revalidatePath("/", "layout");
  redirect("/");
}
