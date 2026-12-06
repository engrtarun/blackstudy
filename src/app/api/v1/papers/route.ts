import { listPublicPapersWithSolutions } from "@/db/catalog-queries";
import {
  apiJson,
  apiOptions,
  apiRateLimit,
  intParam,
  paginationParams,
  stringParam,
} from "@/lib/api/response";
import { publicResource } from "@/lib/api/serialize";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await apiRateLimit("api:v1:papers");
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const { page, pageSize } = paginationParams(searchParams);

  const result = await listPublicPapersWithSolutions({
    subject: stringParam(searchParams, "subject", 80),
    programme: stringParam(searchParams, "programme", 80),
    university: stringParam(searchParams, "university", 120),
    examYear: intParam(searchParams, "examYear", { min: 1990, max: 2100 }),
    page,
    pageSize,
  });

  const nextCursor =
    result.page < result.pageCount ? Buffer.from(String(result.page + 1)).toString("base64url") : null;

  return apiJson(
    result.items.map(({ paper, solutions }) => ({
      ...publicResource(paper),
      solutions: solutions.map((s) => ({
        id: s.id,
        title: s.title,
        solutionType: s.solutionType,
        solutionUrl: s.solutionUrl,
        youtubeId: s.youtubeId,
        summary: s.summary,
        examYear: s.examYear,
        verifiedStatus: s.verifiedStatus,
        updatedAt: s.updatedAt,
      })),
    })),
    {
      total: result.total,
      page: result.page,
      pageCount: result.pageCount,
      pageSize: result.pageSize,
      nextCursor,
    },
  );
}

export const OPTIONS = apiOptions;
