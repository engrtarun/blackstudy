import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { diaryEntries, userFollows } from "@/db/schema";

/**
 * Friends-tier diary reads.
 *
 * A page marked `friends` is readable only when ALL of these hold:
 *   1. the viewer is signed in and is not the owner,
 *   2. the viewer follows the owner, and
 *   3. the owner follows the viewer back (mutual),
 *   4. the page's own visibility is `friends`.
 *
 * Private pages are never selected here, and nothing in this module writes.
 */

export type FriendDiaryPage = {
  id: string;
  title: string;
  body: string;
  mood: string | null;
  tags: string;
  entryDate: string;
  updatedAt: string;
};

async function isMutualFollower(db: Awaited<ReturnType<typeof getDb>>, ownerId: string, viewerId: string) {
  const [viewerRow, ownerRow] = await Promise.all([
    db
      .select({ id: userFollows.id })
      .from(userFollows)
      .where(and(eq(userFollows.followerId, viewerId), eq(userFollows.followingId, ownerId)))
      .limit(1),
    db
      .select({ id: userFollows.id })
      .from(userFollows)
      .where(and(eq(userFollows.followerId, ownerId), eq(userFollows.followingId, viewerId)))
      .limit(1),
  ]);
  return Boolean(viewerRow.length && ownerRow.length);
}

/** Pages the viewer is allowed to see from the owner's friends tier. */
export async function getFriendDiaryPages(ownerId: string, viewerId: string | null | undefined): Promise<FriendDiaryPage[]> {
  if (!viewerId || viewerId === ownerId) return [];
  const db = await getDb();
  if (!(await isMutualFollower(db, ownerId, viewerId))) return [];

  return db
    .select({
      id: diaryEntries.id,
      title: diaryEntries.title,
      body: diaryEntries.body,
      mood: diaryEntries.mood,
      tags: diaryEntries.tags,
      entryDate: diaryEntries.entryDate,
      updatedAt: diaryEntries.updatedAt,
    })
    .from(diaryEntries)
    .where(
      and(
        eq(diaryEntries.userId, ownerId),
        eq(diaryEntries.visibility, "friends"),
        eq(diaryEntries.status, "sealed"),
      ),
    )
    .orderBy(desc(diaryEntries.entryDate))
    .limit(60);
}

/** Owner-side count shown on `/diary` as the friends-tier status line. */
export async function countFriendDiaryPages(userId: string): Promise<number> {
  const db = await getDb();
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(diaryEntries)
    .where(
      and(
        eq(diaryEntries.userId, userId),
        eq(diaryEntries.visibility, "friends"),
        eq(diaryEntries.status, "sealed"),
      ),
    );
  return row?.count ?? 0;
}
