import "server-only";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { articles, subjects } from "@/db/schema";
import { plainTextExcerpt } from "@/lib/article-markdown";
import { resolveCollaboratorsFromInput, syncArticleCollaborators } from "@/lib/collaborators";
import { parseCoverGalleryJson } from "@/lib/cover-gallery";
import { notifyFollowersOfArticle } from "@/lib/notifications";
import { queueIndexNow } from "@/lib/indexnow";
import {
  markdownToTiptapDoc,
  parseTiptapJson,
  tiptapDocToPlainText,
} from "@/lib/tiptap-doc";
import { rateLimit, turnstileRejected } from "@/lib/security";
import { slugify } from "@/lib/utils";
import {
  articleSubmissionSchema,
  normalizeArticleTags,
} from "@/lib/validation/articles";

/**
 * One write path for articles, used by the web editor server action and by
 * the Creator MCP. Moderation, quotas, slug generation, cover rules and
 * IndexNow fan-out must behave identically no matter which surface saved the
 * piece; a second copy of this logic would drift within a release.
 */

export type ArticleSaveAuthor = {
  id: string;
  name: string;
  username: string;
  role: "member" | "trusted" | "banned";
  verifiedBadge: boolean;
};

export type ArticleInput = ReturnType<typeof articleSubmissionSchema.parse>;

export type ArticleSaveOptions = {
  author: ArticleSaveAuthor;
  ip: string;
  input: ArticleInput;
  /**
   * Browser-only spam control. The Creator MCP cannot render Turnstile, so it
   * passes `skipTurnstile` and is protected instead by Bearer auth, the same
   * hourly quota and the first-post moderation gate below.
   */
  turnstileToken?: FormDataEntryValue | null;
  skipTurnstile?: boolean;
  /**
   * The web form always re-sends the collaborator list (an empty string clears
   * it). MCP writes only touch collaborators when the tool received them.
   */
  syncCollaborators?: boolean;
};

export type ArticleSaveSuccess = {
  ok: true;
  articleId: string;
  slug: string;
  status: "draft" | "pending" | "published" | "scheduled" | "rejected";
  url: string;
  /** True when the piece went into the moderation queue instead of live. */
  needsReview: boolean;
  title: string;
  summary: string;
};

export type ArticleSaveFailure = {
  ok: false;
  message: string;
  errors?: Record<string, string[]>;
};

export type ArticleSaveResult = ArticleSaveSuccess | ArticleSaveFailure;

export async function persistArticle(options: ArticleSaveOptions): Promise<ArticleSaveResult> {
  const { author, input } = options;
  const ip = options.ip;

  const hourlyQuota = author.verifiedBadge ? 40 : 20;
  const limit = await rateLimit("article-write", `${author.id}:${ip}`, hourlyQuota, 3600);
  if (!limit.allowed) {
    return {
      ok: false,
      message: `You have saved several articles recently. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  // Scheduling makes the article public at a later moment, so it carries the
  // same spam exposure as publishing; private drafts skip the check.
  if (
    !options.skipTurnstile &&
    (input.intent === "publish" || input.intent === "schedule") &&
    (await turnstileRejected(options.turnstileToken ?? null, ip))
  ) {
    return { ok: false, message: "The spam check did not pass. Please try again." };
  }

  const db = await getDb();

  const collabResolution = await resolveCollaboratorsFromInput({
    raw: input.collaborators,
    leadAuthorId: author.id,
    leadAuthorUsername: author.username,
    strict: true,
  });
  if (!collabResolution.ok) {
    return {
      ok: false,
      message: "Check the collaborators field.",
      errors: { collaborators: [collabResolution.message] },
    };
  }

  let subjectId: string | null = null;
  if (input.subjectId) {
    const [subject] = await db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.id, input.subjectId))
      .limit(1);
    if (!subject) {
      return {
        ok: false,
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
  const resolvedCovers = parseCoverGalleryJson(
    input.coverGalleryJson,
    input.coverImageUrl,
    input.coverImageCredit,
  );
  const primaryCoverUrl = resolvedCovers[0]?.url ?? (input.coverImageUrl || null);
  const primaryCoverCredit = resolvedCovers[0]?.credit || input.coverImageCredit || null;
  const coverGalleryJson = resolvedCovers.length > 0 ? JSON.stringify(resolvedCovers) : null;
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
        .where(and(eq(articles.authorId, author.id), eq(articles.seriesSlug, seriesSlug)));
      seriesOrder = (maxRow?.maxOrder ?? 0) + 1;
    }
  }
  const now = new Date().toISOString();

  // First-time authors start in moderation (`pending`) until an admin approves
  // their first article, or if they hold a `trusted` role / Verified badge.
  let canPublishDirectly = author.role === "trusted" || author.verifiedBadge;
  if (!canPublishDirectly) {
    const [pubRow] = await db
      .select({ count: sql<number>`count(*)` })
      .from(articles)
      .where(and(eq(articles.authorId, author.id), eq(articles.status, "published")));
    if ((pubRow?.count ?? 0) > 0) canPublishDirectly = true;
  }

  let targetSlug = "";
  let savedArticleId = "";
  let finalStatus: ArticleSaveSuccess["status"] = "draft";
  let shouldNotifyFollowers = false;
  let indexOnPublish = false;
  let indexEvent: "published" | "updated" = "published";
  let pulledFromPublic = false;

  let collaboratorPathsToRevalidate: string[] = [];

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
        .where(and(eq(articles.id, input.articleId), eq(articles.authorId, author.id)))
        .limit(1);

      if (!existing) {
        return {
          ok: false,
          message: "Article not found or you do not have permission to edit it.",
        };
      }

      // Scheduling exists to hold a piece before it goes live. Moving a live
      // article back into the queue would surprise its readers and its followers.
      if (input.intent === "schedule" && existing.status === "published") {
        return {
          ok: false,
          message:
            "This article is already live. Scheduled publishing is for drafts and submissions, not published articles.",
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
      finalStatus = nextStatus;
      shouldNotifyFollowers = nextStatus === "published" && !existing.publishedAt;
      indexOnPublish = nextStatus === "published";
      indexEvent = "updated";
      // Saving a live or scheduled article as a draft pulls it off the public
      // site; search indexes must be told the URL is gone instead of silently
      // keeping a dead entry.
      pulledFromPublic =
        nextStatus === "draft" &&
        (existing.status === "published" || existing.status === "scheduled");

      await db
        .update(articles)
        .set({
          title: input.title,
          summary,
          content: input.content,
          contentJson,
          subjectId,
          coverImageUrl: primaryCoverUrl,
          coverImageCredit: primaryCoverCredit,
          coverGalleryJson,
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
          rejectionReason:
            nextStatus === "pending" || nextStatus === "published" || nextStatus === "scheduled"
              ? null
              : undefined,
          status: nextStatus,
          publishedAt: nextStatus === "published" ? (existing.publishedAt ?? now) : existing.publishedAt,
          scheduledFor: input.intent === "schedule" ? input.scheduledFor : null,
          updatedAt: now,
        })
        .where(and(eq(articles.id, existing.id), eq(articles.authorId, author.id)));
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

      finalStatus = nextStatus;
      shouldNotifyFollowers = nextStatus === "published";
      indexOnPublish = nextStatus === "published";
      indexEvent = "published";

      await db.insert(articles).values({
        id,
        slug: targetSlug,
        authorId: author.id,
        subjectId,
        title: input.title,
        summary,
        coverImageUrl: primaryCoverUrl,
        coverImageCredit: primaryCoverCredit,
        coverGalleryJson,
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

    if (savedArticleId && options.syncCollaborators !== false) {
      collaboratorPathsToRevalidate = await syncArticleCollaborators({
        articleId: savedArticleId,
        collaborators: collabResolution.collaborators,
        now,
      });
    }
  } catch {
    return { ok: false, message: "Could not save the article right now. Please try again." };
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
        authorId: author.id,
        authorName: author.name,
        authorUsername: author.username,
      }).catch(() => undefined),
    );
  }

  if (indexOnPublish) {
    await queueIndexNow([`/articles/${targetSlug}`], indexEvent).catch(() => undefined);
  }
  if (pulledFromPublic) {
    await queueIndexNow([`/articles/${targetSlug}`], "deleted").catch(() => undefined);
  }

  revalidatePath("/articles");
  revalidatePath(`/u/${author.username}`);
  for (const collabUsername of collaboratorPathsToRevalidate) {
    revalidatePath(`/u/${collabUsername}`);
  }
  revalidatePath(`/articles/${targetSlug}`);
  revalidatePath("/sitemap.xml");

  return {
    ok: true,
    articleId: savedArticleId,
    slug: targetSlug,
    status: finalStatus,
    url: `/articles/${targetSlug}`,
    needsReview: finalStatus === "pending",
    title: input.title,
    summary,
  };
}
