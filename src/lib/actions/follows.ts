"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications, userFollows, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { captureServerEvent } from "@/lib/posthog-server";
import { assertSameOrigin, getClientIp, rateLimit } from "@/lib/security";
import { followTargetSchema } from "@/lib/validation/articles";

export async function toggleFollowUser(targetUserId: string): Promise<{
  ok: boolean;
  following: boolean;
  notifyEmail: boolean;
  followerCount: number;
  error?: string;
}> {
  if (!(await assertSameOrigin())) {
    return { ok: false, following: false, notifyEmail: true, followerCount: 0, error: "Invalid request origin." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, following: false, notifyEmail: true, followerCount: 0, error: "AUTH_REQUIRED" };
  }

  const parsed = followTargetSchema.safeParse({ targetUserId });
  if (!parsed.success) {
    return { ok: false, following: false, notifyEmail: true, followerCount: 0, error: "Invalid account." };
  }

  if (parsed.data.targetUserId === user.id) {
    return { ok: false, following: false, notifyEmail: true, followerCount: 0, error: "You cannot follow yourself." };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("follow-toggle", `${user.id}:${ip}`, 60, 3600);
  if (!limit.allowed) {
    return { ok: false, following: false, notifyEmail: true, followerCount: 0, error: "Too many follow changes. Try again shortly." };
  }

  const db = await getDb();
  const [target] = await db
    .select({
      id: users.id,
      username: users.username,
      role: users.role,
      followerOffset: users.followerOffset,
    })
    .from(users)
    .where(eq(users.id, parsed.data.targetUserId))
    .limit(1);

  if (!target || target.role === "banned") {
    return { ok: false, following: false, notifyEmail: true, followerCount: 0, error: "Author not found." };
  }

  const [existing] = await db
    .select({ id: userFollows.id })
    .from(userFollows)
    .where(and(eq(userFollows.followerId, user.id), eq(userFollows.followingId, target.id)))
    .limit(1);

  let following = false;
  if (existing) {
    await db.delete(userFollows).where(eq(userFollows.id, existing.id));
    following = false;
  } else {
    await db
      .insert(userFollows)
      .values({
        id: crypto.randomUUID(),
        followerId: user.id,
        followingId: target.id,
        notifyEmail: 1,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing();
    following = true;
  }

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(userFollows)
    .where(eq(userFollows.followingId, target.id));

  revalidatePath(`/u/${target.username}`);
  revalidatePath(`/u/${user.username}`);

  if (following) {
    await captureServerEvent({
      distinctId: user.id,
      event: "creator_followed",
      properties: { creator_id: target.id },
    });
  }

  return {
    ok: true,
    following,
    notifyEmail: true,
    followerCount: (countRow?.count ?? 0) + (target.followerOffset ?? 0),
  };
}

export async function toggleFollowEmailAlerts(
  targetUserId: string,
  notifyEmail: boolean,
): Promise<{ ok: boolean; notifyEmail: boolean; error?: string }> {
  if (!(await assertSameOrigin())) {
    return { ok: false, notifyEmail, error: "Invalid request origin." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, notifyEmail, error: "Sign in required." };
  }

  const parsed = followTargetSchema.safeParse({ targetUserId });
  if (!parsed.success) {
    return { ok: false, notifyEmail, error: "Invalid account." };
  }

  const db = await getDb();
  await db
    .update(userFollows)
    .set({ notifyEmail: notifyEmail ? 1 : 0 })
    .where(
      and(
        eq(userFollows.followerId, user.id),
        eq(userFollows.followingId, parsed.data.targetUserId),
      ),
    );

  revalidatePath(`/u/${user.username}`);
  return { ok: true, notifyEmail };
}

export async function markNotificationsRead() {
  if (!(await assertSameOrigin())) return;
  const user = await getCurrentUser();
  if (!user) return;

  const db = await getDb();
  await db
    .update(notifications)
    .set({ readAt: new Date().toISOString() })
    .where(and(eq(notifications.userId, user.id), sql`${notifications.readAt} IS NULL`));

  revalidatePath(`/u/${user.username}`);
}
