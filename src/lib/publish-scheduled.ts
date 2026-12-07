import "server-only";
import { after } from "next/server";
import { and, asc, eq, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { articles, users } from "@/db/schema";
import { queueIndexNow } from "@/lib/indexnow";
import { notifyFollowersOfArticle } from "@/lib/notifications";

export type PublishedScheduledArticle = {
  id: string;
  slug: string;
  wasFirstPublish: boolean;
};

/**
 * Flip every due `scheduled` article to `published`.
 *
 * The status predicate is part of the UPDATE, so two overlapping cron runs can
 * never publish the same row twice. Followers are notified only when the
 * article has never been live before; an article that was published, taken
 * down by an admin, and re-scheduled must not spam the inbox again.
 */
export async function publishDueArticles(
  now: string = new Date().toISOString(),
  limit = 20,
): Promise<PublishedScheduledArticle[]> {
  const db = await getDb();
  const due = await db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      summary: articles.summary,
      seriesTitle: articles.seriesTitle,
      seriesOrder: articles.seriesOrder,
      authorId: articles.authorId,
      publishedAt: articles.publishedAt,
      authorName: users.name,
      authorUsername: users.username,
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .where(
      and(
        eq(articles.status, "scheduled"),
        lte(articles.scheduledFor, now),
        // Cover is mandatory. A legacy row without one stays scheduled instead of
        // going live as a blank card; the author or admin can add a cover.
        sql`${articles.coverImageUrl} is not null and ${articles.coverImageUrl} != ''`,
      ),
    )
    .orderBy(asc(articles.scheduledFor))
    .limit(limit);

  const published: PublishedScheduledArticle[] = [];

  for (const row of due) {
    const claimed = await db
      .update(articles)
      .set({
        status: "published",
        publishedAt: row.publishedAt ?? now,
        scheduledFor: null,
        rejectionReason: null,
        updatedAt: now,
      })
      .where(and(eq(articles.id, row.id), eq(articles.status, "scheduled")))
      .returning({ id: articles.id });

    if (claimed.length === 0) continue;

    const wasFirstPublish = !row.publishedAt;
    published.push({ id: row.id, slug: row.slug, wasFirstPublish });

    await queueIndexNow(
      [`/articles/${row.slug}`, `/articles/${row.slug}/index.md`],
      wasFirstPublish ? "published" : "updated",
    ).catch(() => undefined);

    if (wasFirstPublish) {
      after(() =>
        notifyFollowersOfArticle({
          articleId: row.id,
          slug: row.slug,
          title: row.title,
          summary: row.summary,
          seriesTitle: row.seriesTitle,
          seriesOrder: row.seriesOrder,
          authorId: row.authorId,
          authorName: row.authorName,
          authorUsername: row.authorUsername,
        }).catch(() => undefined),
      );
    }
  }

  return published;
}
