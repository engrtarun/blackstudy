import { listArticles, searchPublicCreators } from "@/db/article-queries";
import { listPublicSubjects } from "@/db/catalog-queries";
import { listResources } from "@/db/queries";
import {
  apiError,
  apiJson,
  apiOptions,
  apiRateLimit,
  intParam,
  stringParam,
} from "@/lib/api/response";
import { publicArticle, publicResource, publicSubject } from "@/lib/api/serialize";
import { rankResourcesByRelevance, rankSubjectsByRelevance } from "@/lib/search-intelligence";
import { logSearchQuery } from "@/lib/search-telemetry";

export const dynamic = "force-dynamic";

/**
 * Structured multi-entity search (#6, #21, #28, #29).
 * Accepts `q` plus optional academic filters: `programme`, `university`, `semester`, `subject`.
 */
export async function GET(request: Request) {
  const limited = await apiRateLimit("api:v1:search", 60, 60);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const q = stringParam(searchParams, "q", 80);
  const programme = stringParam(searchParams, "programme", 80);
  const university = stringParam(searchParams, "university", 120);
  const semester = intParam(searchParams, "semester", { min: 1, max: 20 });
  const subject = stringParam(searchParams, "subject", 80);

  if ((!q || q.length < 2) && !programme && !university && !semester && !subject) {
    return apiError(
      400,
      "invalid_query",
      "Pass q (at least 2 chars) or one of programme, university, semester, subject.",
    );
  }

  const [resources, articles, subjects, creators] = await Promise.all([
    listResources({ q, programme, university, semester, subject, pageSize: 15 }),
    listArticles({ q, subject, pageSize: 5 }),
    listPublicSubjects({ q, programme, university, semester, pageSize: 15 }),
    q && q.length >= 2 ? searchPublicCreators(q, 5) : Promise.resolve([]),
  ]);

  const rankedSubjects = q ? rankSubjectsByRelevance(subjects.items, q).slice(0, 5) : subjects.items.slice(0, 5);
  const rankedResources = q ? rankResourcesByRelevance(resources.items, q).slice(0, 5) : resources.items.slice(0, 5);

  if (q) {
    const total = subjects.total + resources.total + articles.total + creators.length;
    void logSearchQuery({ query: q, resultCount: total, scope: "api" });
  }

  return apiJson(
    {
      query: q ?? null,
      filters: { programme: programme ?? null, university: university ?? null, semester: semester ?? null, subject: subject ?? null },
      subjects: rankedSubjects.map((item) => publicSubject(item, item)),
      resources: rankedResources.map((resource) => publicResource(resource)),
      articles: articles.items.map((article) => publicArticle(article)),
      creators: creators.map((creator) => ({
        name: creator.name,
        username: creator.username,
        avatarUrl: creator.avatarUrl,
        bio: creator.bio,
        verified: Boolean(creator.verifiedBadge),
        links: {
          html: `/u/${creator.username}`,
          api: `/api/v1/profiles/${creator.username}`,
        },
      })),
    },
    {
      counts: {
        subjects: subjects.total,
        resources: resources.total,
        articles: articles.total,
        creators: creators.length,
      },
    },
    { maxAge: 30, sMaxAge: 60 },
  );
}

export const OPTIONS = apiOptions;
