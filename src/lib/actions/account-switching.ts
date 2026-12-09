"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import {
  clearRememberedAccountsForUser,
  clearRememberedSessionCookie,
  getCurrentSessionState,
  getCurrentUser,
  markCurrentSessionReauthenticated,
  removeRememberedAccountSession,
  revokeCurrentUserSession,
  revokeOtherUserSessions,
  sanitizeNextPath,
  switchToRememberedAccount,
  verifyPassword,
  type SessionUser,
} from "@/lib/auth";
import { revokeSessionForUser } from "@/lib/session-queries";
import { assertSameOrigin, getClientIp, rateLimit } from "@/lib/security";

const SESSION_ID_RE = /^[0-9a-f-]{36}$/i;

async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/accounts");
  return user;
}

/**
 * Device changes need the account password again after a short grace period.
 * Google-only accounts have no password to re-enter; possession of the Google
 * session is the proof they already have.
 */
async function requireDeviceManager(user: SessionUser) {
  if (!user.hasPassword) return;
  const state = await getCurrentSessionState(user.id);
  if (!state?.reauthFresh) redirect("/accounts?reauth=required");
}

export async function switchUserAccount(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/login");

  const sessionId = String(formData.get("sessionId") ?? "");
  const next = sanitizeNextPath(formData.get("next"), "/articles");
  const switched = await switchToRememberedAccount(sessionId);
  if (!switched) {
    revalidatePath("/", "layout");
    redirect("/login?error=account_switch_expired");
  }

  // A profile URL belongs to the account that was active when the switch
  // started. Redirect to the new account's profile instead of re-rendering
  // the old handle with the new session (which looked like a failed switch).
  const destination = next.startsWith("/u/") ? `/u/${switched.username}` : next;

  revalidatePath("/", "layout");
  redirect(destination);
}

export async function removeSavedUserAccount(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/login");

  const sessionId = String(formData.get("sessionId") ?? "");
  const removed = await removeRememberedAccountSession(sessionId);
  revalidatePath("/", "layout");
  redirect(removed ? "/accounts?removed=1" : "/accounts?error=expired");
}

/** Step-up check: verify the password, then unlock device management for 15 min. */
export async function confirmAccountPassword(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/accounts?reauth=origin");
  const user = await requireUser();

  if (!user.hasPassword) {
    redirect("/accounts");
  }

  const password = String(formData.get("password") ?? "");
  if (!password || password.length > 128) {
    redirect("/accounts?reauth=missing");
  }

  const ip = await getClientIp();
  const limit = await rateLimit("account-reauth", `${user.id}:${ip}`, 5, 900);
  if (!limit.allowed) {
    redirect("/accounts?reauth=locked");
  }

  const db = await getDb();
  const [record] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  if (!record?.passwordHash || !(await verifyPassword(password, record.passwordHash))) {
    redirect("/accounts?reauth=wrong");
  }

  if (!(await markCurrentSessionReauthenticated(user.id))) {
    redirect("/login?next=/accounts");
  }

  revalidatePath("/accounts");
  redirect("/accounts?verified=1");
}

/** Sign out one other device. The current browser is handled by the normal sign out. */
export async function revokeUserSession(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/accounts");
  const user = await requireUser();
  await requireDeviceManager(user);

  const sessionId = String(formData.get("sessionId") ?? "");
  if (!SESSION_ID_RE.test(sessionId)) redirect("/accounts?error=missing");

  const current = await getCurrentSessionState(user.id);
  if (current?.id === sessionId) {
    await revokeCurrentUserSession();
    revalidatePath("/", "layout");
    redirect("/login");
  }

  const removed = await revokeSessionForUser(user.id, sessionId);
  await clearRememberedSessionCookie(sessionId);
  revalidatePath("/", "layout");
  redirect(removed ? "/accounts?revoked=1" : "/accounts?error=missing");
}

/** Sign out every other browser, keeping this one active. */
export async function signOutOtherDevices() {
  if (!(await assertSameOrigin())) redirect("/accounts");
  const user = await requireUser();
  await requireDeviceManager(user);

  await revokeOtherUserSessions(user.id);
  await clearRememberedAccountsForUser(user.id);
  revalidatePath("/", "layout");
  redirect("/accounts?revoked=all");
}
