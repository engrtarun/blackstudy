import { listResources, type ResourceFilters } from "@/db/queries";
import {
  apiJson,
  apiOptions,
  apiRateLimit,
  intParam,
  nextCursorFor,
  paginationParams,
  stringParam,
} from "@/lib/api/response";
import { publicResource } from "@/lib/api/serialize";

export const dynamic = "force-dynamic";

const KINDS = new Set<ResourceFilters["kind"]>(["note", "paper", "video", "resource"]);
const SORTS = new Set<ResourceFilters["sort"]>(["newest", "oldest", "title"]);

export async function GET(request: Request) {
  const limited = await apiRateLimit("api:v1:resources");
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const { page, pageSize } = paginationParams(searchParams);
  const kindRaw = stringParam(searchParams, "kind", 20);
  const sortRaw = stringParam(searchParams, "sort", 20);

  const result = await listResources({
    kind: kindRaw && KINDS.has(kindRaw as ResourceFilters["kind"])
      ? (kindRaw as ResourceFilters["kind"])
      : undefined,
    semester: intParam(searchParams, "semester", { min: 1, max: 20 }),
    subject: stringParam(searchParams, "subject", 80),
    programme: stringParam(searchParams, "programme", 80),
    university: stringParam(searchParams, "university", 120),
    academicYear: intParam(searchParams, "academicYear", { min: 2000, max: 2100 }),
    unit: stringParam(searchParams, "unit", 80) ?? stringParam(searchParams, "chapter", 80),
    q: stringParam(searchParams, "q", 80),
    sort:
      sortRaw && SORTS.has(sortRaw as ResourceFilters["sort"])
        ? (sortRaw as ResourceFilters["sort"])
        : "newest",
    page,
    pageSize,
  });

  return apiJson(result.items.map((resource) => publicResource(resource)), {
    total: result.total,
    page: result.page,
    pageCount: result.pageCount,
    pageSize: result.pageSize,
    nextCursor: nextCursorFor(result.page, result.pageCount),
  });
}

export const OPTIONS = apiOptions;
