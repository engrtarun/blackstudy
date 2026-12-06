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
      authorName: users.name,
      authorUsername: users.username,
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .where(eq(articles.id, parsed.data.id))
    .limit(1);

  if (!existing) redirect("/admin/articles?error=missing");

  const now = new Date().toISOString();

  if (parsed.data.decision === "delete") {
    await db.delete(articles).where(eq(articles.id, existing.id));
    await queueIndexNow([`/articles/${existing.slug}`], "deleted").catch(() => undefined);
  } else if (parsed.data.decision === "reject") {
    await db
      .update(articles)
      .set({
        status: "rejected",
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
        updatedAt: now,
      })
      .where(eq(articles.id, existing.id));
    await queueIndexNow([`/articles/${existing.slug}`], "deleted").catch(() => undefined);
  } else {
    await db
      .update(articles)
      .set({
        status: "published",
        rejectionReason: null,
        publishedAt: existing.publishedAt ?? now,
        updatedAt: now,
      })
      .where(eq(articles.id, existing.id));
    await queueIndexNow(
      [`/articles/${existing.slug}`, `/articles/${existing.slug}/index.md`],
      existing.publishedAt ? "updated" : "published",
    ).catch(() => undefined);

    // Promote the author after their first approved article so subsequent edits
    // and new study guides do not bottleneck on manual approval.
    await db
      .update(users)
      .set({ role: "trusted", updatedAt: now })
      .where(eq(users.id, existing.authorId));

    if (!existing.publishedAt) {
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
