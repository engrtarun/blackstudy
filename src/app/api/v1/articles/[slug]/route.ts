import { getArticleBySlug } from "@/db/article-queries";
import { apiError, apiJson, apiOptions, apiRateLimit } from "@/lib/api/response";
import { publicArticle } from "@/lib/api/serialize";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function GET(_request: Request, context: { params: Params }) {
  const limited = await apiRateLimit("api:v1:article");
  if (limited) return limited;

  const { slug } = await context.params;
  const article = await getArticleBySlug(slug);
  if (!article || article.status !== "published") {
    return apiError(404, "not_found", "No published article with that slug.");
  }

  return apiJson(publicArticle(article, { content: true }));
}

export const OPTIONS = apiOptions;
