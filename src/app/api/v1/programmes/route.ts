import { listProgrammeSummaries } from "@/db/catalog-queries";
import { apiJson, apiOptions } from "@/lib/api/response";
import { CBSE_SUBJECT_ROUTES } from "@/lib/cbse-routes";
import { CBSE_PROGRAMME } from "@/lib/courses";

export const dynamic = "force-dynamic";

/**
 * Programmes are derived from subject rows. The CBSE Class 12 pages are
 * curated (not rows in D1 yet), so they are added explicitly instead of being
 * silently missing from "all courses".
 */
export async function GET() {
  const programmes = await listProgrammeSummaries();
  const rows = [
    ...programmes
      .filter((programme) => programme.slug !== CBSE_PROGRAMME.slug)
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
        library: "/library?q=CBSE",
      },
    },
  ];

  return apiJson(rows, { total: rows.length }, { maxAge: 300, sMaxAge: 900 });
}

export const OPTIONS = apiOptions;
