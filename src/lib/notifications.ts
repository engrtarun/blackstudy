import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications, userFollows, users } from "@/db/schema";
import { sendArticleDropEmail } from "@/lib/email";

export async function notifyFollowersOfArticle(params: {
  articleId: string;
  slug: string;
  title: string;
  summary: string;
  seriesTitle?: string | null;
  seriesOrder?: number | null;
  authorId: string;
  authorName: string;
  authorUsername: string;
}) {
  const db = await getDb();
  const followers = await db
    .select({
      followerId: userFollows.followerId,
      notifyEmail: userFollows.notifyEmail,
      followerName: users.name,
      followerEmail: users.email,
    })
    .from(userFollows)
    .innerJoin(users, eq(userFollows.followerId, users.id))
    .where(and(eq(userFollows.followingId, params.authorId), ne(users.role, "banned")))
    .limit(200);

  if (followers.length === 0) return;

  const siteBase = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const articleUrl = `${siteBase}/articles/${params.slug}`;
  const now = new Date().toISOString();

  for (const follower of followers) {
    const canEmailGmail =
      follower.notifyEmail === 1 &&
      Boolean(follower.followerEmail?.toLowerCase().endsWith("@gmail.com"));

    let emailStatus: "sent" | "queued" | "skipped" | "failed" = "skipped";
    if (canEmailGmail && follower.followerEmail) {
      emailStatus = await sendArticleDropEmail({
        toEmail: follower.followerEmail,
        recipientName: follower.followerName,
        authorName: params.authorName,
        authorUsername: params.authorUsername,
        articleTitle: params.title,
        articleSummary: params.summary,
        articleUrl,
        seriesTitle: params.seriesTitle,
        seriesOrder: params.seriesOrder,
      });
    }

    const prefix = params.seriesTitle
      ? `${params.authorName} dropped Part ${params.seriesOrder ?? 1} of ${params.seriesTitle}`
      : `${params.authorName} (@${params.authorUsername}) dropped a new article`;

    await db
      .insert(notifications)
      .values({
        id: crypto.randomUUID(),
        userId: follower.followerId,
        actorId: params.authorId,
        articleId: params.articleId,
        kind: "article_published",
        title: params.title,
        message: prefix,
        emailStatus,
        createdAt: now,
      })
      .onConflictDoNothing()
      .catch(() => undefined);
  }
}
