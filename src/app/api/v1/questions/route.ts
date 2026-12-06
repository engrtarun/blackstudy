import { listPublicSolvedQuestions } from "@/db/catalog-queries";
import {
  apiJson,
  apiOptions,
  apiRateLimit,
  intParam,
  paginationParams,
  stringParam,
} from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await apiRateLimit("api:v1:questions");
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const { page, pageSize } = paginationParams(searchParams);

  const result = await listPublicSolvedQuestions({
    subject: stringParam(searchParams, "subject", 80),
    programme: stringParam(searchParams, "programme", 80),
    marks: intParam(searchParams, "marks", { min: 1, max: 100 }),
    examYear: intParam(searchParams, "examYear", { min: 1990, max: 2100 }),
    unitId: stringParam(searchParams, "unitId", 40),
    q: stringParam(searchParams, "q", 80),
    page,
    pageSize,
  });

  const nextCursor =
    result.page < result.pageCount ? Buffer.from(String(result.page + 1)).toString("base64url") : null;

  return apiJson(
    result.items.map((item) => ({
      id: item.id,
      slug: item.slug,
      question: item.question,
      answerMarkdown: item.answerMarkdown,
      marks: item.marks,
      difficulty: item.difficulty,
      examYear: item.examYear,
      academicYear: item.academicYear,
      verifiedStatus: item.verifiedStatus,
      sourceLabel: item.sourceLabel,
      sourceUrl: item.sourceUrl,
      subject: {
        ...item.subject,
        html: `/subjects/${item.subject.slug}`,
      },
      unit: item.unit,
      updatedAt: item.updatedAt,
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
