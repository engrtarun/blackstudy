"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, lt } from "drizzle-orm";
import { z } from "zod";
import { getDb, getEnv } from "@/db";
import { putSiteSetting } from "@/db/site-queries";
import {
  creatorAccessTokens,
  diaryAiSharing,
  diaryBiometricCredentials,
  diaryEntries,
  diaryLockRecoveries,
  diaryLocks,
  diaryMcpGrants,
  diaryWebauthnChallenges,
  passwordResetChallenges,
  rateLimits,
  signupChallenges,
  userSessions,
  users,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { logAdminAction, pruneAdminAudit } from "@/lib/admin-audit";
import { logDiaryLockEvent } from "@/lib/diary-lock";
import { cleanAuditReason } from "@/lib/admin-audit-format";
import {
  purgeCloudflareCache,
  retryPagesDeployment,
  rollbackPagesDeployment,
  verifyCloudflareToken,
} from "@/lib/cloudflare-api";
import { sendPasswordResetEmail, getEmailConfigStatus } from "@/lib/email";
import { pruneSearchTelemetry } from "@/lib/search-telemetry";
import { assertSameOrigin, getAdminSession } from "@/lib/security";

const idSchema = z.string().uuid();
const reasonSchema = z.string().trim().max(240).optional();

async function requireAdmin(returnTo: string) {
  if (!(await assertSameOrigin())) redirect(`${returnTo}?error=origin`);
  if (!(await getAdminSession())) redirect("/admin/login");
}

function redirectWith(
  returnTo: string,
  done: string,
  extra?: Record<string, string | number>,
) {
  const params = new URLSearchParams({ done });
  for (const [key, value] of Object.entries(extra ?? {})) params.set(key, String(value));
  redirect(`${returnTo}?${params.toString()}`);
}

async function targetUser(id: string) {
  const db = await getDb();
  const [user] = await db
    .select({ id: users.id, username: users.username, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  return user ?? null;
}

/* ------------------------------------------------------------------ */
/* Traffic source                                                      */
/* ------------------------------------------------------------------ */

/**
 * Switch which analytics source /admin/ops reads. This only changes the
 * console view; both sources keep collecting in the background.
 */
export async function setAnalyticsSourceAction(formData: FormData) {
  await requireAdmin("/admin/ops");

  const parsed = z
    .object({ source: z.enum(["web-analytics", "analytics-engine"]) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/ops?error=invalid");

  await putSiteSetting("analytics_source", parsed.data.source);

  await logAdminAction({
    action: "analytics.source.change",
    targetType: "system",
    targetLabel: parsed.data.source,
  });

  revalidatePath("/admin/ops");
  redirect("/admin/ops?done=analytics-source");
}

/* ------------------------------------------------------------------ */
/* User lifecycle                                                      */
/* ------------------------------------------------------------------ */

export async function setUserRoleAction(formData: FormData) {
  await requireAdmin("/admin/users");

  const parsed = z
    .object({
      id: idSchema,
      role: z.enum(["member", "trusted", "banned"]),
      reason: reasonSchema,
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const user = await targetUser(parsed.data.id);
  if (!user) redirect("/admin/users?error=missing");

  const db = await getDb();
  const now = new Date().toISOString();
  await db
    .update(users)
    .set({ role: parsed.data.role, updatedAt: now })
    .where(eq(users.id, user.id));

  // A ban must end every live session immediately.
  if (parsed.data.role === "banned") {
    await db.delete(userSessions).where(eq(userSessions.userId, user.id));
  }

  await logAdminAction({
    action: `user.role.${parsed.data.role}`,
    targetType: "user",
    targetId: user.id,
    targetLabel: `@${user.username}`,
    reason: parsed.data.reason,
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${user.id}`);
  revalidatePath(`/u/${user.username}`);
  redirectWith(`/admin/users/${user.id}`, "role", { role: parsed.data.role });
}

export async function setUserBadgeAction(formData: FormData) {
  await requireAdmin("/admin/users");

  const parsed = z
    .object({
      id: idSchema,
      badge: z.enum(["blue", "yellow"]),
      value: z.enum(["0", "1"]),
      reason: reasonSchema,
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const user = await targetUser(parsed.data.id);
  if (!user) redirect("/admin/users?error=missing");

  const db = await getDb();
  const on = parsed.data.value === "1";
  await db
    .update(users)
    .set(
      parsed.data.badge === "blue"
        ? { verifiedBadge: on ? 1 : 0, updatedAt: new Date().toISOString() }
        : { yellowBadge: on ? 1 : 0, updatedAt: new Date().toISOString() },
    )
    .where(eq(users.id, user.id));

  await logAdminAction({
    action: `user.badge.${parsed.data.badge}.${on ? "grant" : "revoke"}`,
    targetType: "user",
    targetId: user.id,
    targetLabel: `@${user.username}`,
    reason: parsed.data.reason,
  });

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${user.id}`);
  revalidatePath(`/u/${user.username}`);
  redirectWith(`/admin/users/${user.id}`, "badge", {
    badge: parsed.data.badge,
    value: parsed.data.value,
  });
}

export async function revokeUserSessionsAction(formData: FormData) {
  await requireAdmin("/admin/users");
  const parsed = z
    .object({ id: idSchema, reason: reasonSchema })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const user = await targetUser(parsed.data.id);
  if (!user) redirect("/admin/users?error=missing");

  const db = await getDb();
  const removed = await db
    .delete(userSessions)
    .where(eq(userSessions.userId, user.id))
    .returning({ id: userSessions.id });

  await logAdminAction({
    action: "user.sessions.revoke",
    targetType: "user",
    targetId: user.id,
    targetLabel: `@${user.username}`,
    reason: parsed.data.reason,
    metadata: { removed: removed.length },
  });

  revalidatePath(`/admin/users/${user.id}`);
  revalidatePath("/admin/users");
  redirectWith(`/admin/users/${user.id}`, "sessions", { count: removed.length });
}

async function revokeOneSession(formData: FormData) {
  await requireAdmin("/admin/users");
  const parsed = z
    .object({
      id: idSchema,
      sessionId: idSchema,
      reason: reasonSchema,
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const user = await targetUser(parsed.data.id);
  if (!user) redirect("/admin/users?error=missing");

  const db = await getDb();
  const removed = await db
    .delete(userSessions)
    .where(
      and(eq(userSessions.id, parsed.data.sessionId), eq(userSessions.userId, user.id)),
    )
    .returning({ id: userSessions.id });

  if (removed.length > 0) {
    await logAdminAction({
      action: "user.session.revoke",
      targetType: "user",
      targetId: user.id,
      targetLabel: `@${user.username}`,
      reason: parsed.data.reason,
      metadata: { sessionId: parsed.data.sessionId },
    });
  }

  revalidatePath(`/admin/users/${user.id}`);
  redirectWith(`/admin/users/${user.id}`, "session-revoked", { count: removed.length });
}

export async function revokeUserSessionAction(formData: FormData) {
  await revokeOneSession(formData);
}

export async function revokeCreatorTokensAction(formData: FormData) {
  await requireAdmin("/admin/users");
  const parsed = z
    .object({ id: idSchema, reason: reasonSchema })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const user = await targetUser(parsed.data.id);
  if (!user) redirect("/admin/users?error=missing");

  const db = await getDb();
  const removed = await db
    .delete(creatorAccessTokens)
    .where(eq(creatorAccessTokens.userId, user.id))
    .returning({ id: creatorAccessTokens.id });

  await logAdminAction({
    action: "user.creator_tokens.revoke",
    targetType: "user",
    targetId: user.id,
    targetLabel: `@${user.username}`,
    reason: parsed.data.reason,
    metadata: { revoked: removed.length },
  });

  revalidatePath(`/admin/users/${user.id}`);
  redirectWith(`/admin/users/${user.id}`, "creator-tokens", { count: removed.length });
}

export async function sendUserPasswordResetAction(formData: FormData) {
  await requireAdmin("/admin/users");
  const parsed = z
    .object({ id: idSchema, reason: reasonSchema })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const user = await targetUser(parsed.data.id);
  if (!user) redirect("/admin/users?error=missing");
  if (!user.email) redirect(`/admin/users/${user.id}?error=no-email`);
  if (!getEmailConfigStatus().configured) {
    redirect(`/admin/users/${user.id}?error=email-not-configured`);
  }

  const [randomValue = 0] = crypto.getRandomValues(new Uint32Array(1));
  const code = String(randomValue % 1_000_000).padStart(6, "0");
  const challengeId = crypto.randomUUID();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
  const env = await getEnv();
  const origin = (env.NEXT_PUBLIC_SITE_URL || "https://blackstudy.pages.dev").replace(/\/$/, "");

  const delivered = await sendPasswordResetEmail({
    toEmail: user.email,
    recipientName: user.name,
    code,
    expiresMinutes: 15,
    resetUrl: `${origin}/reset-password?challenge=${challengeId}`,
  });
  if (delivered !== "sent") {
    redirect(`/admin/users/${user.id}?error=email-failed`);
  }

  const db = await getDb();
  await db.insert(passwordResetChallenges).values({
    id: challengeId,
    userId: user.id,
    email: user.email,
    nextPath: "/diary",
    codeHash: await hashPassword(code),
    attempts: 0,
    expiresAt,
    createdAt: now.toISOString(),
  });

  await logAdminAction({
    action: "user.password_reset.send",
    targetType: "user",
    targetId: user.id,
    targetLabel: `@${user.username}`,
    reason: parsed.data.reason,
    metadata: { delivered: true },
  });

  revalidatePath(`/admin/users/${user.id}`);
  redirectWith(`/admin/users/${user.id}`, "reset-sent");
}

export async function disableDiaryAiAction(formData: FormData) {
  await requireAdmin("/admin/users");
  const parsed = z
    .object({ id: idSchema, reason: reasonSchema })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const user = await targetUser(parsed.data.id);
  if (!user) redirect("/admin/users?error=missing");

  const db = await getDb();
  await db
    .insert(diaryAiSharing)
    .values({ userId: user.id, enabled: 0, updatedAt: new Date().toISOString() })
    .onConflictDoUpdate({
      target: diaryAiSharing.userId,
      set: { enabled: 0, updatedAt: new Date().toISOString() },
    });

  await logAdminAction({
    action: "user.diary_ai.disable",
    targetType: "user",
    targetId: user.id,
    targetLabel: `@${user.username}`,
    reason: parsed.data.reason,
  });

  revalidatePath(`/admin/users/${user.id}`);
  redirectWith(`/admin/users/${user.id}`, "diary-ai-off");
}

/**
 * Support can only reset the lock, never reveal the PIN: D1 holds a one-way
 * PBKDF2 hash. The reset removes the PIN, device keys and every open AI grant,
 * then writes a user-visible event so the owner sees what happened.
 */
export async function resetDiaryLockAction(formData: FormData) {
  const userId = String(formData.get("id") ?? "");
  await requireAdmin(`/admin/users/${userId}`);
  const parsed = z
    .object({
      id: idSchema,
      reason: z.string().trim().min(3, "Give a reason of at least 3 characters.").max(240),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    redirect(`/admin/users/${userId}?error=reason-required`);
  }

  const user = await targetUser(parsed.data.id);
  if (!user) redirect("/admin/users?error=missing");

  const db = await getDb();
  await Promise.all([
    db.delete(diaryLocks).where(eq(diaryLocks.userId, user.id)),
    db.delete(diaryLockRecoveries).where(eq(diaryLockRecoveries.userId, user.id)),
    db.delete(diaryBiometricCredentials).where(eq(diaryBiometricCredentials.userId, user.id)),
    db.delete(diaryWebauthnChallenges).where(eq(diaryWebauthnChallenges.userId, user.id)),
    db
      .update(diaryMcpGrants)
      .set({ status: "revoked" })
      .where(
        and(
          eq(diaryMcpGrants.userId, user.id),
          inArray(diaryMcpGrants.status, ["pending", "approved"]),
        ),
      ),
    db
      .update(userSessions)
      .set({ diaryUnlockedUntil: null })
      .where(eq(userSessions.userId, user.id)),
  ]);

  await logDiaryLockEvent(user.id, "admin_reset", `Support reset the lock: ${parsed.data.reason}`);
  await logAdminAction({
    action: "user.diary_lock.reset",
    targetType: "user",
    targetId: user.id,
    targetLabel: `@${user.username}`,
    reason: parsed.data.reason,
  });

  revalidatePath(`/admin/users/${user.id}`);
  revalidatePath("/settings/diary-lock");
  redirectWith(`/admin/users/${user.id}`, "diary-lock-reset", { view: "diary" });
}

export async function deleteDiaryEntryAction(formData: FormData) {
  const userId = String(formData.get("userId") ?? "");
  await requireAdmin(`/admin/users/${userId}`);
  const parsed = z
    .object({
      userId: idSchema,
      entryId: idSchema,
      reason: z.string().trim().min(3, "Give a reason of at least 3 characters.").max(240),
      scope: z.enum(["private", "shared"]).default("private"),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    redirect(`/admin/users/${userId}?view=diary&error=reason-required#diary`);
  }

  const db = await getDb();
  const removed =
    parsed.data.scope === "private"
      ? await db
          .delete(diaryEntries)
          .where(
            and(eq(diaryEntries.id, parsed.data.entryId), eq(diaryEntries.userId, parsed.data.userId)),
          )
          .returning({ id: diaryEntries.id })
      : [];

  await logAdminAction({
    action: "diary.entry.delete",
    targetType: "diary_entry",
    targetId: parsed.data.entryId,
    targetLabel: parsed.data.scope,
    reason: parsed.data.reason,
    metadata: { userId: parsed.data.userId, removed: removed.length },
  });

  revalidatePath(`/admin/users/${parsed.data.userId}`);
  redirectWith(`/admin/users/${parsed.data.userId}`, "diary-entry-deleted", {
    view: "diary",
  });
}

async function clearProfileField(
  formData: FormData,
  field: "avatar" | "bio" | "website" | "followers",
  done: string,
) {
  await requireAdmin("/admin/users");
  const parsed = z
    .object({ id: idSchema, reason: reasonSchema })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/users?error=invalid");

  const user = await targetUser(parsed.data.id);
  if (!user) redirect("/admin/users?error=missing");

  const db = await getDb();
  const now = new Date().toISOString();
  await db
    .update(users)
    .set(
      field === "avatar"
        ? { avatarUrl: null, updatedAt: now }
        : field === "bio"
          ? { bio: null, updatedAt: now }
          : field === "website"
            ? { website: null, updatedAt: now }
            : { followerOffset: 0, updatedAt: now },
    )
    .where(eq(users.id, user.id));

  await logAdminAction({
    action: `user.${field}.clear`,
    targetType: "user",
    targetId: user.id,
    targetLabel: `@${user.username}`,
    reason: parsed.data.reason,
  });

  revalidatePath(`/admin/users/${user.id}`);
  revalidatePath(`/u/${user.username}`);
  redirectWith(`/admin/users/${user.id}`, done);
}

export async function clearUserAvatarAction(formData: FormData) {
  await clearProfileField(formData, "avatar", "avatar-cleared");
}

export async function clearUserBioAction(formData: FormData) {
  await clearProfileField(formData, "bio", "bio-cleared");
}

export async function clearUserWebsiteAction(formData: FormData) {
  await clearProfileField(formData, "website", "website-cleared");
}

export async function resetFollowerOffsetAction(formData: FormData) {
  await clearProfileField(formData, "followers", "followers-reset");
}

/* ------------------------------------------------------------------ */
/* Maintenance                                                         */
/* ------------------------------------------------------------------ */

export async function pruneExpiredSessionsAction() {
  await requireAdmin("/admin/ops");
  const db = await getDb();
  const removed = await db
    .delete(userSessions)
    .where(lt(userSessions.expiresAt, new Date().toISOString()))
    .returning({ id: userSessions.id });

  await logAdminAction({
    action: "ops.sessions.prune",
    targetType: "system",
    targetLabel: "user_sessions",
    metadata: { removed: removed.length },
  });
  revalidatePath("/admin/ops");
  redirectWith("/admin/ops", "sessions-pruned", { count: removed.length });
}

export async function pruneExpiredChallengesAction() {
  await requireAdmin("/admin/ops");
  const db = await getDb();
  const cutoff = new Date().toISOString();
  const [signup, resets] = await Promise.all([
    db
      .delete(signupChallenges)
      .where(lt(signupChallenges.expiresAt, cutoff))
      .returning({ id: signupChallenges.id }),
    db
      .delete(passwordResetChallenges)
      .where(lt(passwordResetChallenges.expiresAt, cutoff))
      .returning({ id: passwordResetChallenges.id }),
  ]);

  await logAdminAction({
    action: "ops.challenges.prune",
    targetType: "system",
    targetLabel: "signup + password reset challenges",
    metadata: { signup: signup.length, resets: resets.length },
  });
  revalidatePath("/admin/ops");
  redirectWith("/admin/ops", "challenges-pruned", { count: signup.length + resets.length });
}

export async function pruneRateLimitsAction() {
  await requireAdmin("/admin/ops");
  const db = await getDb();
  const cutoff = Math.floor(Date.now() / 1000) - 172_800;
  const removed = await db
    .delete(rateLimits)
    .where(lt(rateLimits.windowStart, cutoff))
    .returning({ key: rateLimits.key });

  await logAdminAction({
    action: "ops.rate_limits.prune",
    targetType: "system",
    targetLabel: "rate_limits",
    metadata: { removed: removed.length },
  });
  revalidatePath("/admin/ops");
  redirectWith("/admin/ops", "rate-limits-pruned", { count: removed.length });
}

export async function pruneAuditLogAction(formData: FormData) {
  await requireAdmin("/admin/audit");
  const parsed = z
    .object({ days: z.coerce.number().int().min(30).max(3650).default(180) })
    .safeParse(Object.fromEntries(formData));
  const days = parsed.success ? parsed.data.days : 180;
  const removed = await pruneAdminAudit(days);

  await logAdminAction({
    action: "audit.prune",
    targetType: "system",
    targetLabel: "admin_audit_log",
    reason: cleanAuditReason(formData.get("reason")),
    metadata: { days, removed },
  });
  revalidatePath("/admin/audit");
  redirectWith("/admin/audit", "audit-pruned", { count: removed });
}

export async function pruneSearchQueriesAction() {
  await requireAdmin("/admin/ops");
  const removed = await pruneSearchTelemetry(90);
  await logAdminAction({
    action: "ops.search_queries.prune",
    targetType: "system",
    targetLabel: "search_queries",
    metadata: { removed },
  });
  revalidatePath("/admin/ops");
  redirectWith("/admin/ops", "search-pruned", { count: removed });
}

export async function revalidateKeyPagesAction() {
  await requireAdmin("/admin/ops");
  const paths = [
    "/",
    "/articles",
    "/resources",
    "/subjects",
    "/reviews",
    "/exams",
    "/sitemap.xml",
    "/feed.xml",
  ];
  for (const path of paths) revalidatePath(path);

  await logAdminAction({
    action: "ops.revalidate",
    targetType: "system",
    targetLabel: "public pages",
    metadata: { paths },
  });
  redirectWith("/admin/ops", "revalidated", { count: paths.length });
}

/* ------------------------------------------------------------------ */
/* Cloudflare                                                          */
/* ------------------------------------------------------------------ */

export async function testCloudflareTokenAction() {
  await requireAdmin("/admin/ops");
  const result = await verifyCloudflareToken();
  await logAdminAction({
    action: "cloudflare.token.test",
    targetType: "cloudflare",
    targetLabel: "token verify",
    metadata: { ok: result.ok },
  });
  redirectWith("/admin/ops", result.ok ? "cf-token-ok" : "cf-token-failed");
}

export async function purgeCloudflareCacheAction() {
  await requireAdmin("/admin/ops");
  const result = await purgeCloudflareCache();
  await logAdminAction({
    action: "cloudflare.cache.purge",
    targetType: "cloudflare",
    targetLabel: "zone cache",
    metadata: { ok: result.ok },
  });
  redirectWith("/admin/ops", result.ok ? "cf-cache-purged" : "cf-failed");
}

export async function retryCloudflareDeploymentAction(formData: FormData) {
  await requireAdmin("/admin/ops");
  const parsed = z
    .object({ deploymentId: z.string().regex(/^[a-z0-9-]{8,64}$/i) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/ops?error=invalid");

  const result = await retryPagesDeployment(parsed.data.deploymentId);
  await logAdminAction({
    action: "cloudflare.pages.retry",
    targetType: "cloudflare",
    targetId: parsed.data.deploymentId,
    targetLabel: "Pages deployment retry",
    metadata: { ok: result.ok },
  });
  redirectWith("/admin/ops", result.ok ? "cf-retry-queued" : "cf-failed");
}

export async function rollbackCloudflareDeploymentAction(formData: FormData) {
  await requireAdmin("/admin/ops");
  const parsed = z
    .object({ deploymentId: z.string().regex(/^[a-z0-9-]{8,64}$/i) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/ops?error=invalid");

  const result = await rollbackPagesDeployment(parsed.data.deploymentId);
  await logAdminAction({
    action: "cloudflare.pages.rollback",
    targetType: "cloudflare",
    targetId: parsed.data.deploymentId,
    targetLabel: "Pages rollback",
    metadata: { ok: result.ok },
  });
  redirectWith("/admin/ops", result.ok ? "cf-rollback-queued" : "cf-failed");
}
