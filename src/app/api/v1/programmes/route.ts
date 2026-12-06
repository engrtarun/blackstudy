import { listProgrammeSummaries } from "@/db/catalog-queries";
import { apiJson, apiOptions } from "@/lib/api/response";
import { CBSE_CLASS10_SUBJECT_ROUTES, CBSE_SUBJECT_ROUTES } from "@/lib/cbse-routes";
import { CBSE_PROGRAMME, CLASS10_PROGRAMME } from "@/lib/courses";

export const dynamic = "force-dynamic";

/**
 * Programmes are derived from D1 subjects plus curated CBSE Class 12 and Class 10 sets.
 */
export async function GET() {
  const programmes = await listProgrammeSummaries();
  const class10Db = programmes.find((p) => p.slug === CLASS10_PROGRAMME.slug);

  const rows = [
    ...programmes
      .filter(
        (programme) =>
          programme.slug !== CBSE_PROGRAMME.slug &&
          programme.slug !== CLASS10_PROGRAMME.slug,
      )
      .map((programme) => ({
        slug: programme.slug,
        name: programme.name,
        source: "catalog" as const,
        subjectCount: programme.subjectCount,
        resourceCount: programme.resourceCount,
        universities: programme.universities,
        semesters: programme.semesters,
        lastUpdated: programme.lastUpdated || null,
        links: {
          html: `/courses/${programme.slug}`,
          subjects: `/api/v1/subjects?programme=${encodeURIComponent(programme.name)}`,
          library: `/library?programme=${encodeURIComponent(programme.name)}`,
        },
      })),
    {
      slug: CBSE_PROGRAMME.slug,
      name: CBSE_PROGRAMME.name,
      source: "curated" as const,
      subjectCount: CBSE_SUBJECT_ROUTES.length,
      resourceCount: 0,
      universities: ["CBSE"],
      semesters: [12],
      lastUpdated: "2026-12-05",
      links: {
        html: `/courses/${CBSE_PROGRAMME.slug}`,
        subjects: `/courses/${CBSE_PROGRAMME.slug}`,
        library: "/library?programme=Class%2012%20CBSE",
      },
    },
    {
      slug: CLASS10_PROGRAMME.slug,
      name: CLASS10_PROGRAMME.name,
      source: class10Db ? ("curated+catalog" as const) : ("curated" as const),
      subjectCount: Math.max(CBSE_CLASS10_SUBJECT_ROUTES.length, class10Db?.subjectCount ?? 0),
      resourceCount: class10Db?.resourceCount ?? 0,
      universities:
        class10Db && class10Db.universities.length > 0 ? class10Db.universities : ["CBSE"],
      semesters: [10],
      lastUpdated: class10Db?.lastUpdated ?? "2026-12-06",
      links: {
        html: `/courses/${CLASS10_PROGRAMME.slug}`,
        subjects: `/api/v1/subjects?programme=${encodeURIComponent(CLASS10_PROGRAMME.name)}`,
        library: `/library?programme=${encodeURIComponent(CLASS10_PROGRAMME.name)}`,
      },
    },
  ];

  return apiJson(rows, { total: rows.length }, { maxAge: 300, sMaxAge: 900 });
}

export const OPTIONS = apiOptions;
