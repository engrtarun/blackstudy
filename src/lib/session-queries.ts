import "server-only";
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { userSessions } from "@/db/schema";

export type UserSessionRecord = {
  id: string;
  userId: string;
  authMethod: string | null;
  userAgent: string | null;
  ipHash: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  createdAt: string;
  lastSeenAt: string | null;
  expiresAt: string;
  reauthedAt: string | null;
};

const sessionColumns = {
  id: userSessions.id,
  userId: userSessions.userId,
  authMethod: userSessions.authMethod,
  userAgent: userSessions.userAgent,
  ipHash: userSessions.ipHash,
  country: userSessions.country,
  region: userSessions.region,
  city: userSessions.city,
  createdAt: userSessions.createdAt,
  lastSeenAt: userSessions.lastSeenAt,
  expiresAt: userSessions.expiresAt,
  reauthedAt: userSessions.reauthedAt,
};

function activeOrder() {
  return desc(sql`coalesce(${userSessions.lastSeenAt}, ${userSessions.createdAt})`);
}

export async function listActiveSessionsForUser(
  userId: string,
  limit = 50,
): Promise<UserSessionRecord[]> {
  const db = await getDb();
  return db
    .select(sessionColumns)
    .from(userSessions)
    .where(
      and(
        eq(userSessions.userId, userId),
        gt(userSessions.expiresAt, new Date().toISOString()),
      ),
    )
    .orderBy(activeOrder())
    .limit(limit);
}

/**
 * Batch lookup for the admin list. One query for the whole page instead of an
 * N+1 per user.
 */
export async function listActiveSessionsForUsers(
  userIds: string[],
  limit = 2000,
): Promise<Map<string, UserSessionRecord[]>> {
  const grouped = new Map<string, UserSessionRecord[]>();
  if (userIds.length === 0) return grouped;

  const db = await getDb();
  const rows = await db
    .select(sessionColumns)
    .from(userSessions)
    .where(
      and(
        inArray(userSessions.userId, userIds),
        gt(userSessions.expiresAt, new Date().toISOString()),
      ),
    )
    .orderBy(activeOrder())
    .limit(limit);

  for (const row of rows) {
    const existing = grouped.get(row.userId);
    if (existing) existing.push(row);
    else grouped.set(row.userId, [row]);
  }
  return grouped;
}

/** Delete one session only when it belongs to this user. */
export async function revokeSessionForUser(
  userId: string,
  sessionId: string,
): Promise<boolean> {
  const db = await getDb();
  const removed = await db
    .delete(userSessions)
    .where(and(eq(userSessions.userId, userId), eq(userSessions.id, sessionId)))
    .returning({ id: userSessions.id });
  return removed.length > 0;
}
