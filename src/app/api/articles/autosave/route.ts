import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { articles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { plainTextExcerpt } from "@/lib/article-markdown";
import { resolveCollaboratorsFromInput, syncArticleCollaborators } from "@/lib/collaborators";
import { parseCoverGalleryJson } from "@/lib/cover-gallery";
import { markdownToTiptapDoc, parseTiptapJson, tiptapDocToPlainText } from "@/lib/tiptap-doc";
import { getClientIp, rateLimit } from "@/lib/security";
import { slugify } from "@/lib/utils";
import { isSafeHttpUrlOnly, isSafeMediaOrHttpUrl, normalizeArticleTags } from "@/lib/validation/articles";
import { isArticleAccent, isArticleTheme } from "@/lib/article-theme";
import { isHexColor, normaliseHex } from "@/lib/article-color";

export const dynamic = "force-dynamic";

function sameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host && (parsed.protocol === "https:" || parsed.protocol === "http:");
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ip = await getClientIp();
  const limit = await rateLimit("article-autosave", `${user.id}:${ip}`, 90, 3600);
  if (!limit.allowed) {
    return NextResponse.json({ error: "Auto-save paused briefly due to rate limit." }, { status: 429 });
  }

  let body: {
    articleId?: string;
    title?: string;
    summary?: string;
    subjectId?: string;
    coverImageUrl?: string;
    coverImageCredit?: string;
    coverGalleryJson?: string;
    theme?: string;
    accent?: string;
    coverColor?: string;
    themeHex?: string;
    accentHex?: string;
    tags?: string;
    collaborators?: string;
    seoTitle?: string;
    metaDescription?: string;
    canonicalUrl?: string;
    seriesTitle?: string;
    seriesOrder?: string | number;
    content?: string;
    contentJson?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const title = (body.title ?? "").trim().slice(0, 140);
  const content = (body.content ?? "").trim().slice(0, 40_000);
  if (title.length < 4 || content.length < 20) {
    return NextResponse.json({ skipped: true });
  }

  const db = await getDb();
  const tiptapDoc = parseTiptapJson(body.contentJson) ?? markdownToTiptapDoc(content);
  const contentJson = JSON.stringify(tiptapDoc);
  const plainBody = tiptapDocToPlainText(tiptapDoc).trim() || content;
  const summary = (body.summary ?? "").trim().slice(0, 300) || plainTextExcerpt(plainBody, 200);
  const rawCoverCredit = (body.coverImageCredit ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 200);
  const rawCoverUrl =
    body.coverImageUrl && isSafeMediaOrHttpUrl(body.coverImageUrl)
      ? body.coverImageUrl.trim()
      : null;
  const resolvedCovers = parseCoverGalleryJson(body.coverGalleryJson, rawCoverUrl, rawCoverCredit);
  const coverImageUrl = resolvedCovers[0]?.url ?? rawCoverUrl;
  const coverImageCredit = resolvedCovers[0]?.credit || rawCoverCredit;
  const coverGalleryJson = resolvedCovers.length > 0 ? JSON.stringify(resolvedCovers) : null;
  const canonicalUrl =
    body.canonicalUrl &&
    (isSafeHttpUrlOnly(body.canonicalUrl) || /^\/articles\/[a-z0-9-]+$/i.test(body.canonicalUrl))
      ? body.canonicalUrl.trim()
      : null;
  const theme = isArticleTheme(body.theme) ? body.theme : "auto";
  const accent = isArticleAccent(body.accent) ? body.accent : "auto";
  const coverColor = body.coverColor && isHexColor(body.coverColor) ? normaliseHex(body.coverColor) : null;
  const themeHex =
    theme === "custom" && body.themeHex && isHexColor(body.themeHex)
      ? normaliseHex(body.themeHex)
      : null;
  const accentHex =
    accent === "custom" && body.accentHex && isHexColor(body.accentHex)
      ? normaliseHex(body.accentHex)
      : null;
  const tags = JSON.stringify(normalizeArticleTags(body.tags ?? ""));
  const collabResolution = await resolveCollaboratorsFromInput({
    raw: body.collaborators,
    leadAuthorId: user.id,
    leadAuthorUsername: user.username,
    strict: false,
  });
  const resolvedCollabs = collabResolution.ok ? collabResolution.collaborators : [];
  const rawSeries = (body.seriesTitle ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 80);
  const seriesSlug = rawSeries ? slugify(rawSeries).slice(0, 70) || null : null;
  const seriesTitle = seriesSlug ? rawSeries : null;
  const parsedOrder = Number.parseInt(String(body.seriesOrder ?? ""), 10);
  const seriesOrder =
    seriesSlug && Number.isFinite(parsedOrder) && parsedOrder >= 1 && parsedOrder <= 200
      ? parsedOrder
      : seriesSlug
        ? 1
        : null;
  const now = new Date().toISOString();

  if (body.articleId) {
    const [existing] = await db
      .select({ id: articles.id, status: articles.status })
      .from(articles)
      .where(and(eq(articles.id, body.articleId), eq(articles.authorId, user.id)))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Article not found." }, { status: 404 });
    }

    // Never overwrite a live published article directly during background auto-save
    // if it's already published — only auto-save drafts/pending/rejected items.
    if (existing.status === "published") {
      return NextResponse.json({ skipped: true, articleId: existing.id });
    }

    await db
      .update(articles)
      .set({
        title,
        summary,
        content,
        contentJson,
        subjectId: body.subjectId || null,
        coverImageUrl,
        coverImageCredit: coverImageCredit || null,
        coverGalleryJson,
        theme,
        accent,
        coverColor,
        themeHex,
        accentHex,
        tags,
        seoTitle: (body.seoTitle ?? "").trim().slice(0, 120) || null,
        metaDescription: (body.metaDescription ?? "").trim().slice(0, 240) || null,
        canonicalUrl,
        seriesSlug,
        seriesTitle,
        seriesOrder,
        updatedAt: now,
      })
      .where(and(eq(articles.id, existing.id), eq(articles.authorId, user.id)));

    if (typeof body.collaborators === "string") {
      await syncArticleCollaborators({
        articleId: existing.id,
        collaborators: resolvedCollabs,
        now,
      });
    }

    return NextResponse.json({ articleId: existing.id, savedAt: now });
  }

  const id = crypto.randomUUID();
  const slug = `${slugify(title) || "article"}-${id.slice(0, 8)}`;

  await db.insert(articles).values({
    id,
    slug,
    authorId: user.id,
    subjectId: body.subjectId || null,
    title,
    summary,
    coverImageUrl,
    coverImageCredit: coverImageCredit || null,
    coverGalleryJson,
    content,
    contentJson,
    theme,
    accent,
    coverColor,
    themeHex,
    accentHex,
    tags,
    seoTitle: (body.seoTitle ?? "").trim().slice(0, 120) || null,
    metaDescription: (body.metaDescription ?? "").trim().slice(0, 240) || null,
    canonicalUrl,
    seriesSlug,
    seriesTitle,
    seriesOrder,
    status: "draft",
    publishedAt: null,
    createdAt: now,
    updatedAt: now,
  });

  if (resolvedCollabs.length > 0) {
    await syncArticleCollaborators({
      articleId: id,
      collaborators: resolvedCollabs,
      now,
    });
  }

  return NextResponse.json({ articleId: id, savedAt: now }, { status: 201 });
}
