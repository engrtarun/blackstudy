import "server-only";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { articleReposts, articles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { assertSameOrigin, getClientIp, rateLimit } from "@/lib/security";

const REPOST_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const controlCharsRe = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

export type ToggleRepostResult = {
  ok: boolean;
  authRequired?: boolean;
  reposted?: boolean;
  repostCount?: number;
  quoteNote?: string | null;
  message?: string;
};

export async function executeArticleRepost({
  articleId,
  pathname,
  mode = "repost",
  quoteNote,
}: {
  articleId: string;
  pathname?: string;
  mode?: "repost" | "quote" | "remove";
  quoteNote?: string;
}): Promise<ToggleRepostResult> {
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

  const cleanQuote =
    typeof quoteNote === "string"
      ? quoteNote.replace(controlCharsRe, "").trim().slice(0, 280)
      : "";
  if (mode === "quote" && cleanQuote.length < 2) {
    return { ok: false, message: "Add at least 2 characters for your quote note." };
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
    .select({ id: articleReposts.id, quoteNote: articleReposts.quoteNote })
    .from(articleReposts)
    .where(and(eq(articleReposts.articleId, article.id), eq(articleReposts.userId, user.id)))
    .limit(1);

  let reposted = false;
  let finalQuoteNote: string | null = null;
  let message = "";

  if (mode === "quote") {
    const now = new Date().toISOString();
    if (existing) {
      await db
        .update(articleReposts)
        .set({ quoteNote: cleanQuote, createdAt: now })
        .where(eq(articleReposts.id, existing.id));
      message = "Quote updated on your profile.";
    } else {
      await db
        .insert(articleReposts)
        .values({
          id: crypto.randomUUID(),
          articleId: article.id,
          userId: user.id,
          quoteNote: cleanQuote,
          createdAt: now,
        })
        .onConflictDoNothing();
      message = "Quoted to your profile.";
    }
    reposted = true;
    finalQuoteNote = cleanQuote;
  } else if (mode === "remove" || (mode === "repost" && existing)) {
    if (existing) {
      await db.delete(articleReposts).where(eq(articleReposts.id, existing.id));
    }
    reposted = false;
    finalQuoteNote = null;
    message = "Removed repost.";
  } else {
    await db
      .insert(articleReposts)
      .values({
        id: crypto.randomUUID(),
        articleId: article.id,
        userId: user.id,
        quoteNote: null,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing();
    reposted = true;
    finalQuoteNote = null;
    message = "Reposted to your profile.";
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
    quoteNote: finalQuoteNote,
    message,
  };
}
