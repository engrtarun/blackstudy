"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { articles, subjects } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { plainTextExcerpt } from "@/lib/article-markdown";
import { notifyFollowersOfArticle } from "@/lib/notifications";
import { queueIndexNow } from "@/lib/indexnow";
import {
  markdownToTiptapDoc,
  parseTiptapJson,
  tiptapDocToPlainText,
} from "@/lib/tiptap-doc";
import {
  assertSameOrigin,
  getClientIp,
  looksAutomated,
  rateLimit,
  turnstileRejected,
} from "@/lib/security";
import { slugify } from "@/lib/utils";
import { fieldErrors, type ActionState } from "@/lib/validation";
import {
  articleDeleteSchema,
  articleSubmissionSchema,
  normalizeArticleTags,
} from "@/lib/validation/articles";

export async function saveArticle(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Sign in first to save or publish an article." };
  }

  const parsed = articleSubmissionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  const input = parsed.data;
  if (looksAutomated(formData.get("website"), formData.get("startedAt"))) {
    return { status: "error", message: "That submission looked automated. Reload the page and try again." };
  }

  const ip = await getClientIp();
  const hourlyQuota = user.verifiedBadge ? 40 : 20;
  const limit = await rateLimit("article-write", `${user.id}:${ip}`, hourlyQuota, 3600);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `You have saved several articles recently. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  if (input.intent === "publish" && (await turnstileRejected(formData.get("cf-turnstile-response"), ip))) {
    return { status: "error", message: "The spam check did not pass. Please try again." };
  }

  const db = await getDb();

  let subjectId: string | null = null;
  if (input.subjectId) {
    const [subject] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.id, input.subjectId))
      .limit(1);
    if (!subject) {
      return {
        status: "error",
        message: "Choose a valid subject.",
        errors: { subjectId: ["Selected subject was not found."] },
      };
    }
    subjectId = subject.id;
  }

  const tiptapDoc = parseTiptapJson(input.contentJson) ?? markdownToTiptapDoc(input.content);
  const contentJson = JSON.stringify(tiptapDoc);
  const plainBody = tiptapDocToPlainText(tiptapDoc).trim() || input.content;
  const summary = input.summary || plainTextExcerpt(plainBody, 200);
  const tags = JSON.stringify(normalizeArticleTags(input.tags ?? ""));
  const rawSeriesTitle = (input.seriesTitle ?? "").trim();
  const seriesSlug = rawSeriesTitle ? slugify(rawSeriesTitle).slice(0, 70) || null : null;
  const seriesTitle = seriesSlug ? rawSeriesTitle : null;
  let seriesOrder: number | null = null;
  if (seriesSlug) {
    if (typeof input.seriesOrder === "number" && Number.isFinite(input.seriesOrder)) {
      seriesOrder = input.seriesOrder;
    } else {
      const [maxRow] = await db
        .select({ maxOrder: sql<number>`coalesce(max(${articles.seriesOrder}), 0)` })
        .from(articles)
        .where(and(eq(articles.authorId, user.id), eq(articles.seriesSlug, seriesSlug)));
      seriesOrder = (maxRow?.maxOrder ?? 0) + 1;
    }
  }
  const now = new Date().toISOString();

  // First-time authors start in moderation (`pending`) until an admin approves
  // their first article, or if they hold a `trusted` role / Verified badge.
  let canPublishDirectly = user.role === "trusted" || user.verifiedBadge;
  if (!canPublishDirectly) {
    const [pubRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(articles)
      .where(and(eq(articles.authorId, user.id), eq(articles.status, "published")));
    if ((pubRow?.count ?? 0) > 0) canPublishDirectly = true;
  }

  let targetSlug = "";
  let savedArticleId = "";
  let shouldNotifyFollowers = false;
  let indexOnPublish = false;
  let indexEvent: "published" | "updated" = "published";

  try {
    if (input.articleId) {
      const [existing] = await db
        .select({
          id: articles.id,
          slug: articles.slug,
          status: articles.status,
          publishedAt: articles.publishedAt,
        })
        .from(articles)
        .where(and(eq(articles.id, input.articleId), eq(articles.authorId, user.id)))
        .limit(1);

      if (!existing) {
        return { status: "error", message: "Article not found or you do not have permission to edit it." };
      }

      // Scheduling exists to hold a piece before it goes live. Moving a live
      // article back into the queue would surprise its readers and its followers.
      if (input.intent === "schedule" && existing.status === "published") {
        return {
          status: "error",
          message: "This article is already live. Scheduled publishing is for drafts and submissions, not published articles.",
        };
      }

      const nextStatus =
        input.intent === "draft"
          ? "draft"
          : input.intent === "schedule"
            ? canPublishDirectly
              ? "scheduled"
              : "pending"
            : existing.status === "published" || existing.status === "scheduled" || canPublishDirectly
              ? "published"
              : "pending";

      targetSlug = existing.slug;
      savedArticleId = existing.id;
      shouldNotifyFollowers = nextStatus === "published" && !existing.publishedAt;
      indexOnPublish = nextStatus === "published";
      indexEvent = "updated";

      await db
        .update(articles)
        .set({
          title: input.title,
          summary,
          content: input.content,
          contentJson,
          subjectId,
          coverImageUrl: input.coverImageUrl || null,
          coverImageCredit: input.coverImageCredit || null,
          tags,
          seoTitle: input.seoTitle || null,
          metaDescription: input.metaDescription || null,
          canonicalUrl: input.canonicalUrl || null,
          seriesSlug,
          seriesTitle,
          seriesOrder,
          theme: input.theme,
          accent: input.accent,
          coverColor: input.coverColor || null,
          themeHex: input.theme === "custom" ? input.themeHex || null : null,
          accentHex: input.accent === "custom" ? input.accentHex || null : null,
          rejectionReason: nextStatus === "pending" || nextStatus === "published" || nextStatus === "scheduled" ? null : undefined,
          status: nextStatus,
          publishedAt: nextStatus === "published" ? (existing.publishedAt ?? now) : existing.publishedAt,
          scheduledFor: input.intent === "schedule" ? input.scheduledFor : null,
          updatedAt: now,
        })
        .where(and(eq(articles.id, existing.id), eq(articles.authorId, user.id)));
    } else {
      const id = crypto.randomUUID();
      const baseSlug = slugify(input.title) || "article";
      targetSlug = `${baseSlug}-${id.slice(0, 8)}`;
      savedArticleId = id;
      const nextStatus =
        input.intent === "draft"
          ? "draft"
          : input.intent === "schedule"
            ? canPublishDirectly
              ? "scheduled"
              : "pending"
            : canPublishDirectly
              ? "published"
              : "pending";

      shouldNotifyFollowers = nextStatus === "published";
      indexOnPublish = nextStatus === "published";
      indexEvent = "published";

      await db.insert(articles).values({
        id,
        slug: targetSlug,
        authorId: user.id,
        subjectId,
        title: input.title,
        summary,
        coverImageUrl: input.coverImageUrl || null,
        coverImageCredit: input.coverImageCredit || null,
        content: input.content,
        contentJson,
        tags,
        seoTitle: input.seoTitle || null,
        metaDescription: input.metaDescription || null,
        canonicalUrl: input.canonicalUrl || null,
        seriesSlug,
        seriesTitle,
        seriesOrder,
        theme: input.theme,
        accent: input.accent,
        coverColor: input.coverColor || null,
        themeHex: input.theme === "custom" ? input.themeHex || null : null,
        accentHex: input.accent === "custom" ? input.accentHex || null : null,
        status: nextStatus,
        publishedAt: nextStatus === "published" ? now : null,
        scheduledFor: input.intent === "schedule" ? input.scheduledFor : null,
        createdAt: now,
        updatedAt: now,
      });
    }
  } catch {
    return { status: "error", message: "Could not save the article right now. Please try again." };
  }

  if (shouldNotifyFollowers && savedArticleId) {
    // Email fan-out must not delay the publish response or the redirect. On
    // Workers, `after` maps to waitUntil so the work still runs to completion.
    after(() =>
      notifyFollowersOfArticle({
        articleId: savedArticleId,
        slug: targetSlug,
        title: input.title,
        summary,
        seriesTitle,
        seriesOrder,
        authorId: user.id,
        authorName: user.name,
        authorUsername: user.username,
      }).catch(() => undefined),
    );
  }

  if (indexOnPublish) {
    await queueIndexNow([`/articles/${targetSlug}`], indexEvent).catch(() => undefined);
  }

  revalidatePath("/articles");
  revalidatePath(`/u/${user.username}`);
  revalidatePath(`/articles/${targetSlug}`);
  revalidatePath("/sitemap.xml");
  redirect(`/articles/${targetSlug}`);
}

export async function deleteUserArticle(formData: FormData) {
  if (!(await assertSameOrigin())) {
    redirect("/articles?error=origin");
  }

  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/articles");
  }

  const parsed = articleDeleteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    redirect(`/u/${user.username}?tab=archive&error=invalid`);
  }

  const db = await getDb();
  const [deleted] = await db
    .delete(articles)
    .where(and(eq(articles.id, parsed.data.id), eq(articles.authorId, user.id)))
    .returning({ slug: articles.slug });

  revalidatePath("/articles");
  revalidatePath(`/u/${user.username}`);
  if (deleted?.slug) {
    revalidatePath(`/articles/${deleted.slug}`);
    await queueIndexNow([`/articles/${deleted.slug}`], "deleted").catch(() => undefined);
  }
  revalidatePath("/sitemap.xml");
  redirect(`/u/${user.username}?tab=archive&deleted=1`);
}
