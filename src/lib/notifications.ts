import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { notifications, userFollows, users } from "@/db/schema";
import { sendArticleDropEmail } from "@/lib/email";

type EmailStatus = "sent" | "queued" | "skipped" | "failed";

const EMAIL_CONCURRENCY = 5;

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

  const statuses = new Map<string, EmailStatus>();
  const emailable = followers.filter(
    (follower) =>
      follower.notifyEmail === 1 &&
      Boolean(follower.followerEmail?.toLowerCase().endsWith("@gmail.com")),
  );

  // Resend allows a handful of requests per second. Send in small parallel
  // batches, not one at a time (a failing 8s request would otherwise stall the
  // whole fan-out) and not all at once (free plans rate-limit hard).
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(EMAIL_CONCURRENCY, emailable.length) }, async () => {
      for (;;) {
        const index = cursor++;
        if (index >= emailable.length) return;
        const follower = emailable[index];
        if (!follower?.followerEmail) continue;
        statuses.set(
          follower.followerId,
          await sendArticleDropEmail({
            toEmail: follower.followerEmail,
            recipientName: follower.followerName,
            authorName: params.authorName,
            authorUsername: params.authorUsername,
            articleTitle: params.title,
            articleSummary: params.summary,
            articleUrl,
            seriesTitle: params.seriesTitle,
            seriesOrder: params.seriesOrder,
          }),
        );
      }
    }),
  );

  const prefix = params.seriesTitle
    ? `${params.authorName} dropped Part ${params.seriesOrder ?? 1} of ${params.seriesTitle}`
    : `${params.authorName} (@${params.authorUsername}) dropped a new article`;

  for (const follower of followers) {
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
        emailStatus: statuses.get(follower.followerId) ?? "skipped",
        createdAt: now,
      })
      .onConflictDoNothing()
      .catch(() => undefined);
  }
}
