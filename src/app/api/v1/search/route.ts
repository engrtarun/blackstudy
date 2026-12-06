import { listArticles, searchPublicCreators } from "@/db/article-queries";
import { listPublicSubjects } from "@/db/catalog-queries";
import { listResources } from "@/db/queries";
import {
  apiError,
  apiJson,
  apiOptions,
  apiRateLimit,
  stringParam,
} from "@/lib/api/response";
import { publicArticle, publicResource, publicSubject } from "@/lib/api/serialize";

export const dynamic = "force-dynamic";

/**
 * One query, grouped results. Deliberately small (5 per kind) so an agent can
 * decide what to open next without downloading the whole catalogue.
 */
export async function GET(request: Request) {
  const limited = await apiRateLimit("api:v1:search", 60, 60);
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const q = stringParam(searchParams, "q", 80);

  if (!q || q.length < 2) {
    return apiError(400, "invalid_query", "Pass q with at least 2 characters.");
  }

  const [resources, articles, subjects, creators] = await Promise.all([
    listResources({ q, pageSize: 5 }),
    listArticles({ q, pageSize: 5 }),
    listPublicSubjects({ q, pageSize: 5 }),
    searchPublicCreators(q, 5),
  ]);

  return apiJson(
    {
      query: q,
      subjects: subjects.items.map((subject) => publicSubject(subject, subject)),
      resources: resources.items.map((resource) => publicResource(resource)),
      articles: articles.items.map((article) => publicArticle(article)),
      creators: creators.map((creator) => ({
        name: creator.name,
        username: creator.username,
        avatarUrl: creator.avatarUrl,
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
