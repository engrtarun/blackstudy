import { listUniversitySummaries } from "@/db/catalog-queries";
import { apiJson, apiOptions } from "@/lib/api/response";

export const dynamic = "force-dynamic";

export async function GET() {
  const universities = await listUniversitySummaries();
  return apiJson(
    universities.map((university) => ({
      slug: university.slug,
      name: university.name,
      programmeCount: university.programmeCount,
      subjectCount: university.subjectCount,
      semesters: university.semesters,
      links: {
        library: `/library?university=${encodeURIComponent(university.name)}`,
        api: `/api/v1/subjects?university=${encodeURIComponent(university.name)}`,
      },
    })),
    { total: universities.length },
    { maxAge: 300, sMaxAge: 900 },
  );
}

export const OPTIONS = apiOptions;
