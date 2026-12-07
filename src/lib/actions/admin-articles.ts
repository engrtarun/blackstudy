"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { articles, users } from "@/db/schema";
import { queueIndexNow } from "@/lib/indexnow";
import { notifyFollowersOfArticle } from "@/lib/notifications";
import { assertSameOrigin, getAdminSession } from "@/lib/security";
import { articleModerationSchema } from "@/lib/validation/articles";

export async function moderateArticle(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/admin/articles?error=origin");
  if (!(await getAdminSession())) redirect("/admin/login");

  const parsed = articleModerationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/articles?error=invalid");

  const db = await getDb();
  const [existing] = await db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      summary: articles.summary,
      seriesTitle: articles.seriesTitle,
      seriesOrder: articles.seriesOrder,
      authorId: articles.authorId,
      publishedAt: articles.publishedAt,
      scheduledFor: articles.scheduledFor,
      coverImageUrl: articles.coverImageUrl,
      authorName: users.name,
      authorUsername: users.username,
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .where(eq(articles.id, parsed.data.id))
    .limit(1);

  if (!existing) redirect("/admin/articles?error=missing");

  // Cover is mandatory. Approving an article without one would put a blank card
  // in the feed, so the admin path enforces the same rule as the editor.
  if (
    (parsed.data.decision === "publish" || parsed.data.decision === "publish_now") &&
    !existing.coverImageUrl
  ) {
    redirect("/admin/articles?error=cover-required");
  }

  const now = new Date().toISOString();

  if (parsed.data.decision === "delete") {
    await db.delete(articles).where(eq(articles.id, existing.id));
    await queueIndexNow([`/articles/${existing.slug}`], "deleted").catch(() => undefined);
  } else if (parsed.data.decision === "reject") {
    await db
      .update(articles)
      .set({
        status: "rejected",
        scheduledFor: null,
        rejectionReason: parsed.data.rejectionReason || "Did not meet publishing guidelines.",
        updatedAt: now,
      })
      .where(eq(articles.id, existing.id));
    await queueIndexNow([`/articles/${existing.slug}`], "deleted").catch(() => undefined);
  } else if (parsed.data.decision === "unpublish") {
    await db
      .update(articles)
      .set({
        status: "pending",
        scheduledFor: null,
        updatedAt: now,
      })
      .where(eq(articles.id, existing.id));
    await queueIndexNow([`/articles/${existing.slug}`], "deleted").catch(() => undefined);
  } else {
    // Approval keeps the author's slot when it is still in the future. If the
    // slot has passed, the right outcome is immediate publication, not a
    // scheduled row that the next cron tick would publish anyway.
    const requested = existing.scheduledFor ? Date.parse(existing.scheduledFor) : Number.NaN;
    const keepSchedule =
      parsed.data.decision !== "publish_now" &&
      Number.isFinite(requested) &&
      requested > Date.now();
    const nextStatus = keepSchedule ? "scheduled" : "published";

    await db
      .update(articles)
      .set({
        status: nextStatus,
        rejectionReason: null,
        publishedAt: keepSchedule ? existing.publishedAt : (existing.publishedAt ?? now),
        scheduledFor: keepSchedule ? existing.scheduledFor : null,
        updatedAt: now,
      })
      .where(eq(articles.id, existing.id));

    if (!keepSchedule) {
      await queueIndexNow(
        [`/articles/${existing.slug}`, `/articles/${existing.slug}/index.md`],
        existing.publishedAt ? "updated" : "published",
      ).catch(() => undefined);
    }

    // Promote the author after their first approved article so subsequent edits
    // and new study guides do not bottleneck on manual approval.
    await db
      .update(users)
      .set({ role: "trusted", updatedAt: now })
      .where(eq(users.id, existing.authorId));

    if (!keepSchedule && !existing.publishedAt) {
      after(() =>
        notifyFollowersOfArticle({
          articleId: existing.id,
          slug: existing.slug,
          title: existing.title,
          summary: existing.summary,
          seriesTitle: existing.seriesTitle,
          seriesOrder: existing.seriesOrder,
          authorId: existing.authorId,
          authorName: existing.authorName,
          authorUsername: existing.authorUsername,
        }).catch(() => undefined),
      );
    }
  }

  revalidatePath("/admin/articles");
  revalidatePath("/admin");
  revalidatePath("/articles");
  revalidatePath(`/articles/${existing.slug}`);
  revalidatePath(`/u/${existing.authorUsername}`);
  revalidatePath("/sitemap.xml");
  redirect(`/admin/articles?done=${parsed.data.decision}`);
}
