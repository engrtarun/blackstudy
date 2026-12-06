import { listArticles } from "@/db/article-queries";
import {
  apiJson,
  apiOptions,
  apiRateLimit,
  nextCursorFor,
  paginationParams,
  stringParam,
} from "@/lib/api/response";
import { publicArticle } from "@/lib/api/serialize";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await apiRateLimit("api:v1:articles");
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const { page, pageSize } = paginationParams(searchParams);
  const sortRaw = stringParam(searchParams, "sort", 20);

  const result = await listArticles({
    q: stringParam(searchParams, "q", 80),
    subject: stringParam(searchParams, "subject", 80),
    author: stringParam(searchParams, "author", 40),
    sort: sortRaw === "oldest" ? "oldest" : "newest",
    page,
    pageSize,
  });

  return apiJson(result.items.map((article) => publicArticle(article)), {
    total: result.total,
    page: result.page,
    pageCount: result.pageCount,
    pageSize: result.pageSize,
    nextCursor: nextCursorFor(result.page, result.pageCount),
  });
}

export const OPTIONS = apiOptions;
