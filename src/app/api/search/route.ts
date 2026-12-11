import { NextResponse } from "next/server";
import { listArticles, searchPublicCreators } from "@/db/article-queries";
import { listResources } from "@/db/queries";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { rankResourcesByRelevance } from "@/lib/search-intelligence";
import { logSearchQuery } from "@/lib/search-telemetry";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().slice(0, 80);

  if (q.length < 2) {
    return NextResponse.json(
      { creators: [], articles: [], resources: [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const [creators, articlesData, resourcesData] = await Promise.all([
    searchPublicCreators(q, 5),
    listArticles({ q, pageSize: 5 }),
    listResources({ q, pageSize: 15 }),
  ]);

  const rankedResources = rankResourcesByRelevance(resourcesData.items, q).slice(0, 5);
  const totalResults =
    creators.length + articlesData.total + resourcesData.total;
  void logSearchQuery({ query: q, resultCount: totalResults, scope: "catalog" });

  return NextResponse.json(
    {
      creators: creators.map((c) => ({
        id: c.id,
        name: c.name,
        username: c.username,
        avatarUrl: c.avatarUrl
          ? optimizeImageUrl(c.avatarUrl, { width: 80, height: 80, face: true })
          : null,
        avatarUrlSecondary: c.avatarUrlSecondary
          ? optimizeImageUrl(c.avatarUrlSecondary, { width: 80, height: 80, face: true })
          : null,
        verifiedBadge: c.verifiedBadge,
        yellowBadge: c.yellowBadge,
      })),
      articles: articlesData.items.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        subjectCode: a.subject?.code ?? null,
        authorUsername: a.author.username,
        authorVerified: a.author.verifiedBadge === 1,
        authorYellow: a.author.yellowBadge === 1,
      })),
      resources: rankedResources.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        kind: r.kind,
        subjectCode: r.subject?.code ?? null,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
