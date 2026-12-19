import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { articles, resources } from "@/db/schema";

export const dynamic = "force-dynamic";

export type ShelfCoverInfo = {
  coverUrl: string | null;
  coverColor: string | null;
  multiCover: boolean;
};

/**
 * Resolves real cover thumbnails for saved articles and library resources
 * (including older localStorage bookmarks saved before coverUrl existed).
 * Returns public published metadata only.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { slugs?: unknown } | null;
    const raw = Array.isArray(body?.slugs) ? body.slugs : [];
    const slugs = Array.from(
      new Set(
        raw
          .filter((s): s is string => typeof s === "string")
          .map((s) => s.trim())
          .filter((s) => s.length > 0 && s.length <= 200),
      ),
    ).slice(0, 60);

    if (slugs.length === 0) {
      return NextResponse.json({ covers: {} });
    }

    const db = await getDb();
    const [articleRows, resourceRows] = await Promise.all([
      db
        .select({
          slug: articles.slug,
          coverImageUrl: articles.coverImageUrl,
          coverGalleryJson: articles.coverGalleryJson,
          coverColor: articles.coverColor,
        })
        .from(articles)
        .where(and(eq(articles.status, "published"), inArray(articles.slug, slugs))),
      db
        .select({
          slug: resources.slug,
          youtubeId: resources.youtubeId,
        })
        .from(resources)
        .where(and(eq(resources.status, "published"), inArray(resources.slug, slugs))),
    ]);

    const covers: Record<string, ShelfCoverInfo> = {};

    for (const row of articleRows) {
      let multiCover = false;
      if (row.coverGalleryJson) {
        try {
          const parsed = JSON.parse(row.coverGalleryJson);
          if (Array.isArray(parsed) && parsed.length > 1) multiCover = true;
        } catch {
          // ignore malformed gallery json
        }
      }
      covers[row.slug] = {
        coverUrl: row.coverImageUrl || null,
        coverColor: row.coverColor || null,
        multiCover,
      };
    }

    for (const row of resourceRows) {
      if (covers[row.slug]) continue;
      covers[row.slug] = {
        coverUrl: row.youtubeId ? `https://i.ytimg.com/vi/${row.youtubeId}/hqdefault.jpg` : null,
        coverColor: null,
        multiCover: false,
      };
    }

    return NextResponse.json(
      { covers },
      { headers: { "Cache-Control": "private, max-age=120" } },
    );
  } catch {
    return NextResponse.json({ covers: {} }, { status: 500 });
  }
}
