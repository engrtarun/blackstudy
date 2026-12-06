import { getSyllabusUnits } from "@/db/catalog-queries";
import { getSubjectBySlug } from "@/db/queries";
import { apiError, apiJson, apiOptions, apiRateLimit } from "@/lib/api/response";
import { publicResource, publicSubject } from "@/lib/api/serialize";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function GET(_request: Request, context: { params: Params }) {
  const limited = await apiRateLimit("api:v1:subject");
  if (limited) return limited;

  const { slug } = await context.params;
  const data = await getSubjectBySlug(slug);
  if (!data || !data.subject.indexable) {
    return apiError(404, "not_found", "No published subject with that slug.");
  }

  const syllabus = await getSyllabusUnits(data.subject.id);

  return apiJson({
    subject: publicSubject(data.subject, { resourceCount: data.resources.length }),
    resources: data.resources.map((resource) => publicResource(resource)),
    syllabus: syllabus.map((unit) => ({
      academicYear: unit.academicYear,
      unitNumber: unit.unitNumber,
      title: unit.title,
      topics: parseTopics(unit.topics),
      sourceUrl: unit.sourceUrl,
      lastVerifiedAt: unit.lastVerifiedAt,
    })),
  });
}

function parseTopics(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export const OPTIONS = apiOptions;
