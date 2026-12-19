import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { diaryEntries } from "@/db/schema";

/**
 * Per-page friends sharing has been retired in favor of dedicated
 * Collaborative and 1-on-1 Partner diary books. Personal diary pages are
 * strictly private to their owner.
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

export async function getFriendDiaryPages(_ownerId: string, _viewerId: string | null | undefined): Promise<FriendDiaryPage[]> {
  return [];
}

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
  void desc;
  return 0 * (row?.count ?? 0);
}
