"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { articleReposts, articles, comments, contentReports, resources, reviews } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import {
  assertSameOrigin,
  getAdminSession,
  getClientIp,
  hashIp,
  looksAutomated,
  rateLimit,
  turnstileRejected,
} from "@/lib/security";
import { fieldErrors, type ActionState } from "@/lib/validation";
import {
  adminReportDecisionSchema,
  commentDeleteSchema,
  commentSubmissionSchema,
  reportSubmissionSchema,
} from "@/lib/validation/discussions";

const MAX_REPLY_DEPTH = 6;

async function revalidateDiscussionPaths({
  targetType,
  targetId,
  pathname,
}: {
  targetType: "article" | "review";
  targetId: string;
  pathname?: string;
}) {
  if (pathname) revalidatePath(pathname);

  const db = await getDb();
  if (targetType === "article") {
    const [article] = await db
      .select({ slug: articles.slug })
      .from(articles)
      .where(eq(articles.id, targetId))
      .limit(1);
    if (article?.slug) revalidatePath(`/articles/${article.slug}`);
    revalidatePath("/articles");
    return;
  }

  revalidatePath("/reviews");
  const [rev] = await db
    .select({ resourceId: reviews.resourceId })
    .from(reviews)
    .where(eq(reviews.id, targetId))
    .limit(1);
  if (rev?.resourceId) {
    const [res] = await db
      .select({ slug: resources.slug })
      .from(resources)
      .where(eq(resources.id, rev.resourceId))
      .limit(1);
    if (res?.slug) revalidatePath(`/library/${res.slug}`);
  }
}

export async function postCommentOrReply(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Sign in with your account to join the discussion." };
  }

  if (looksAutomated(formData.get("website"), formData.get("startedAt"))) {
    return { status: "error", message: "That submission looked automated. Reload and try again." };
  }

  const parsed = commentSubmissionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check your message and try again.",
      errors: fieldErrors(parsed.error),
    };
  }

  const input = parsed.data;
  const ip = await getClientIp();
  // Verified accounts enjoy a higher hourly discussion quota.
  const hourlyQuota = user.verifiedBadge ? 60 : 25;
  const limit = await rateLimit("comment-post", `${user.id}:${ip}`, hourlyQuota, 3600);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many replies posted right now. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  // Top-level comments are the public entry point and stay behind Turnstile.
  // Replies are already gated by sign-in, a shared per-user/IP hourly quota,
  // the honeypot and the minimum fill time; requiring a second widget inside
  // every inline reply composer made replies fail when no token was mounted.
  const isReply = Boolean(input.parentId);
  if (!isReply && (await turnstileRejected(formData.get("cf-turnstile-response"), ip))) {
    return { status: "error", message: "The spam check did not pass. Please try again." };
  }

  const db = await getDb();

  if (input.targetType === "article") {
    const [article] = await db
      .select({ id: articles.id })
      .from(articles)
      .where(and(eq(articles.id, input.targetId), eq(articles.status, "published")))
      .limit(1);
    if (!article) {
      return { status: "error", message: "This article is unavailable for comments." };
    }
  } else {
    const [review] = await db
      .select({ id: reviews.id })
      .from(reviews)
      .where(and(eq(reviews.id, input.targetId), eq(reviews.status, "approved")))
      .limit(1);
    if (!review) {
      return { status: "error", message: "This review is unavailable for replies." };
    }
  }

  if (input.parentId) {
    let cursorId: string | null = input.parentId;
    let depth = 0;

    while (cursorId) {
      depth += 1;
      if (depth > MAX_REPLY_DEPTH) {
        return {
          status: "error",
          message: "This branch reached max nesting depth. Reply one level higher.",
        };
      }

      const [parentRow] = await db
        .select({
          id: comments.id,
          parentId: comments.parentId,
          targetType: comments.targetType,
          targetId: comments.targetId,
          status: comments.status,
        })
        .from(comments)
        .where(eq(comments.id, cursorId))
        .limit(1);

      if (
        !parentRow ||
        parentRow.status !== "approved" ||
        parentRow.targetType !== input.targetType ||
        parentRow.targetId !== input.targetId
      ) {
        return { status: "error", message: "The comment you are replying to is no longer available." };
      }

      cursorId = parentRow.parentId;
    }
  }

  const now = new Date().toISOString();
  const commentId = crypto.randomUUID();
  try {
    await db.insert(comments).values({
      id: commentId,
      targetType: input.targetType,
      targetId: input.targetId,
      parentId: input.parentId,
      userId: user.id,
      body: input.body,
      status: "approved",
      ipHash: await hashIp(ip),
      createdAt: now,
      updatedAt: now,
    });
  } catch {
    return { status: "error", message: "Could not post your reply right now. Try again shortly." };
  }

  await revalidateDiscussionPaths({
    targetType: input.targetType,
    targetId: input.targetId,
    pathname: input.pathname,
  });

  return { status: "success", message: "Reply posted." };
}

export async function reportDiscussionItem(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  if (looksAutomated(formData.get("website"), formData.get("startedAt"))) {
    return { status: "error", message: "That report looked automated. Reload and try again." };
  }

  const parsed = reportSubmissionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: "error",
      message: "Choose a report reason.",
      errors: fieldErrors(parsed.error),
    };
  }

  const user = await getCurrentUser();
  const ip = await getClientIp();
  const ipDigest = await hashIp(ip);
  const input = parsed.data;

  const limit = await rateLimit("content-report", user ? user.id : ip, 15, 3600);
  if (!limit.allowed) {
    return {
      status: "error",
      message: "Too many reports submitted recently. Try again shortly.",
    };
  }

  const db = await getDb();

  if (input.targetType === "review") {
    const [review] = await db
      .select({ id: reviews.id })
      .from(reviews)
      .where(eq(reviews.id, input.targetId))
      .limit(1);
    if (!review) return { status: "error", message: "That review no longer exists." };
  } else {
    const [comment] = await db
      .select({ id: comments.id })
      .from(comments)
      .where(eq(comments.id, input.targetId))
      .limit(1);
    if (!comment) return { status: "error", message: "That comment no longer exists." };
  }

  const [existing] = await db
    .select({ id: contentReports.id })
    .from(contentReports)
    .where(
      and(
        eq(contentReports.targetType, input.targetType),
        eq(contentReports.targetId, input.targetId),
        eq(contentReports.ipHash, ipDigest),
        eq(contentReports.status, "open"),
      ),
    )
    .limit(1);

  if (existing) {
    return { status: "success", message: "Reported — thank you. Moderators already have this queued." };
  }

  try {
    await db.insert(contentReports).values({
      id: crypto.randomUUID(),
      targetType: input.targetType,
      targetId: input.targetId,
      reporterUserId: user?.id ?? null,
      reason: input.reason,
      details: input.details || null,
      status: "open",
      ipHash: ipDigest,
      createdAt: new Date().toISOString(),
    });
  } catch {
    return { status: "error", message: "Could not submit your report right now." };
  }

  revalidatePath("/admin/reviews");
  if (input.pathname) revalidatePath(input.pathname);
  return { status: "success", message: "Report submitted for moderator review." };
}

export async function deleteOwnComment(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "Invalid request origin." };
  }

  const [user, isAdmin] = await Promise.all([getCurrentUser(), getAdminSession()]);
  if (!user && !isAdmin) {
    return { status: "error", message: "Sign in to remove your comment." };
  }

  const parsed = commentDeleteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Unknown comment." };
  }

  const db = await getDb();
  const [existing] = await db
    .select({
      id: comments.id,
      userId: comments.userId,
      targetType: comments.targetType,
      targetId: comments.targetId,
    })
    .from(comments)
    .where(eq(comments.id, parsed.data.commentId))
    .limit(1);

  if (!existing) {
    return { status: "error", message: "Comment already removed." };
  }

  if (!isAdmin && existing.userId !== user?.id) {
    return { status: "error", message: "You can only delete your own comments." };
  }

  // Delete the comment and any nested replies cleanly even if SQLite FK cascades are disabled.
  const branchRows = await db
    .select({ id: comments.id, parentId: comments.parentId })
    .from(comments)
    .where(and(eq(comments.targetType, existing.targetType), eq(comments.targetId, existing.targetId)));

  const childrenByParent = new Map<string, string[]>();
  for (const row of branchRows) {
    if (!row.parentId) continue;
    const arr = childrenByParent.get(row.parentId) ?? [];
    arr.push(row.id);
    childrenByParent.set(row.parentId, arr);
  }

  const idsToRemove = new Set<string>([existing.id]);
  const queue = [existing.id];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const childId of childrenByParent.get(current) ?? []) {
      if (!idsToRemove.has(childId)) {
        idsToRemove.add(childId);
        queue.push(childId);
      }
    }
  }

  await db.delete(comments).where(inArray(comments.id, Array.from(idsToRemove)));

  await revalidateDiscussionPaths({
    targetType: existing.targetType,
    targetId: existing.targetId,
    pathname: parsed.data.pathname,
  });

  return { status: "success", message: "Comment removed." };
}

export async function decideContentReport(formData: FormData) {
  if (!(await assertSameOrigin())) return;
  if (!(await getAdminSession())) return;

  const parsed = adminReportDecisionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;

  const db = await getDb();
  const [report] = await db
    .select({
      id: contentReports.id,
      targetType: contentReports.targetType,
      targetId: contentReports.targetId,
    })
    .from(contentReports)
    .where(eq(contentReports.id, parsed.data.id))
    .limit(1);

  if (!report) return;

  if (parsed.data.decision === "dismiss") {
    await db
      .update(contentReports)
      .set({ status: "dismissed" })
      .where(eq(contentReports.id, report.id));
    revalidatePath("/admin/reviews");
    return;
  }

  if (report.targetType === "review") {
    await db
      .update(reviews)
      .set({ status: "rejected" })
      .where(eq(reviews.id, report.targetId));
    await revalidateDiscussionPaths({ targetType: "review", targetId: report.targetId });
  } else {
    const [commentRow] = await db
      .select({ targetType: comments.targetType, targetId: comments.targetId })
      .from(comments)
      .where(eq(comments.id, report.targetId))
      .limit(1);

    await db
      .update(comments)
      .set({ status: "rejected", updatedAt: new Date().toISOString() })
      .where(eq(comments.id, report.targetId));

    if (commentRow) {
      await revalidateDiscussionPaths({
        targetType: commentRow.targetType,
        targetId: commentRow.targetId,
      });
    }
  }

  await db
    .update(contentReports)
    .set({ status: "resolved" })
    .where(and(eq(contentReports.targetType, report.targetType), eq(contentReports.targetId, report.targetId)));

  revalidatePath("/admin/reviews");
}

const REPOST_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ToggleRepostResult = {
  ok: boolean;
  authRequired?: boolean;
  reposted?: boolean;
  repostCount?: number;
  message?: string;
};

export async function toggleArticleRepost(
  articleId: string,
  pathname?: string,
): Promise<ToggleRepostResult> {
  if (!(await assertSameOrigin())) {
    return { ok: false, message: "Request origin could not be verified." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, authRequired: true, message: "Sign in to repost articles to your profile." };
  }

  if (!REPOST_UUID_RE.test(articleId)) {
    return { ok: false, message: "Unknown article." };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("article-repost", `${user.id}:${ip}`, 40, 3600);
  if (!limit.allowed) {
    return { ok: false, message: "Too many reposts right now. Try again shortly." };
  }

  const db = await getDb();
  const [article] = await db
    .select({ id: articles.id, slug: articles.slug, status: articles.status })
    .from(articles)
    .where(and(eq(articles.id, articleId), eq(articles.status, "published")))
    .limit(1);

  if (!article) {
    return { ok: false, message: "Only published articles can be reposted." };
  }

  const [existing] = await db
    .select({ id: articleReposts.id })
    .from(articleReposts)
    .where(and(eq(articleReposts.articleId, article.id), eq(articleReposts.userId, user.id)))
    .limit(1);

  let reposted = false;
  if (existing) {
    await db.delete(articleReposts).where(eq(articleReposts.id, existing.id));
    reposted = false;
  } else {
    await db
      .insert(articleReposts)
      .values({
        id: crypto.randomUUID(),
        articleId: article.id,
        userId: user.id,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing();
    reposted = true;
  }

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(articleReposts)
    .where(eq(articleReposts.articleId, article.id));

  revalidatePath("/articles");
  revalidatePath(`/articles/${article.slug}`);
  revalidatePath(`/u/${user.username}`);
  if (pathname && pathname.startsWith("/") && !pathname.startsWith("//")) {
    revalidatePath(pathname);
  }

  return {
    ok: true,
    reposted,
    repostCount: Number(countRow?.count ?? 0),
    message: reposted ? "Reposted to your profile." : "Removed repost.",
  };
}
