import { getSubjectHubData } from "@/db/catalog-queries";
import { apiError, apiJson, apiOptions, apiRateLimit } from "@/lib/api/response";
import { publicResource, publicSubject } from "@/lib/api/serialize";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function GET(_request: Request, context: { params: Params }) {
  const limited = await apiRateLimit("api:v1:subject");
  if (limited) return limited;

  const { slug } = await context.params;
  const data = await getSubjectHubData(slug);
  if (!data || !data.subject.indexable || data.subject.indexingStatus !== "indexable") {
    return apiError(404, "not_found", "No published subject with that slug.");
  }

  return apiJson({
    subject: {
      ...publicSubject(data.subject, { resourceCount: data.resources.length }),
      markdown: `/subjects/${data.subject.slug}/index.md`,
    },
    resources: data.resources.map((resource) => publicResource(resource)),
    syllabus: data.syllabusUnits.map((unit) => ({
      id: unit.id,
      academicYear: unit.academicYear,
      unitNumber: unit.unitNumber,
      title: unit.title,
      topics: unit.topics,
      sourceUrl: unit.sourceUrl,
      effectiveFrom: unit.effectiveFrom,
      effectiveUntil: unit.effectiveUntil,
      changesFromPrevious: unit.changesFromPrevious,
      isActive: unit.isActive,
      lastVerifiedAt: unit.lastVerifiedAt,
    })),
    solvedQuestions: data.solvedQuestions.map((q) => ({
      id: q.id,
      slug: q.slug,
      marks: q.marks,
      difficulty: q.difficulty,
      examYear: q.examYear,
      syllabusUnitId: q.syllabusUnitId,
      question: q.question,
      answerMarkdown: q.answerMarkdown,
      verifiedStatus: q.verifiedStatus,
      sourceLabel: q.sourceLabel,
      sourceUrl: q.sourceUrl,
    })),
    solutionsByResource: data.solutionsByResource,
  });
}

export const OPTIONS = apiOptions;
