import { listPublicSubjects } from "@/db/catalog-queries";
import {
  apiJson,
  apiOptions,
  apiRateLimit,
  intParam,
  paginationParams,
  stringParam,
} from "@/lib/api/response";
import { publicSubject } from "@/lib/api/serialize";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await apiRateLimit("api:v1:subjects");
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const { page, pageSize } = paginationParams(searchParams);
  const result = await listPublicSubjects({
    programme: stringParam(searchParams, "programme", 80),
    university: stringParam(searchParams, "university", 120),
    semester: intParam(searchParams, "semester", { min: 1, max: 20 }),
    q: stringParam(searchParams, "q", 80),
    page,
    pageSize,
  });

  return apiJson(result.items.map((subject) => publicSubject(subject, subject)), {
    total: result.total,
    page: result.page,
    pageCount: result.pageCount,
    pageSize: result.pageSize,
  });
}

export const OPTIONS = apiOptions;
