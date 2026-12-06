import { getPublishedArticleAgentEntries } from "@/db/article-queries";
import { listProgrammeSummaries } from "@/db/catalog-queries";
import { getSubjectsWithCounts } from "@/db/queries";
import { buildLlmsTxt, resolveSiteBase } from "@/lib/agent-content";
import { CBSE_CLASS10_SUBJECT_ROUTES, CBSE_SUBJECT_ROUTES } from "@/lib/cbse-routes";
import { CBSE_PROGRAMME, CLASS10_PROGRAMME } from "@/lib/courses";

export const dynamic = "force-dynamic";

/**
 * /llms.txt — the site index for AI agents.
 */
export async function GET(request: Request) {
  const base = resolveSiteBase(request);
  const [articles, subjects, programmes] = await Promise.all([
    getPublishedArticleAgentEntries(),
    getSubjectsWithCounts(),
    listProgrammeSummaries(),
  ]);

  const class10Db = programmes.find((p) => p.slug === CLASS10_PROGRAMME.slug);

  const body = buildLlmsTxt(
    {
      articles,
      subjects: subjects
        .filter((subject) => subject.indexable && subject.indexingStatus === "indexable")
        .map((subject) => ({
          slug: subject.slug,
          name: subject.name,
          code: subject.code,
          programme: subject.programme,
          semester: subject.semester,
          resourceCount: Number(subject.resourceCount ?? 0),
        })),
      programmes: [
        ...programmes
          .filter(
            (programme) =>
              programme.slug !== CBSE_PROGRAMME.slug &&
              programme.slug !== CLASS10_PROGRAMME.slug,
          )
          .map((programme) => ({
            slug: programme.slug,
            name: programme.name,
            subjectCount: programme.subjectCount,
            resourceCount: programme.resourceCount,
          })),
        {
          slug: CBSE_PROGRAMME.slug,
          name: CBSE_PROGRAMME.name,
          subjectCount: CBSE_SUBJECT_ROUTES.length,
          resourceCount: 0,
        },
        {
          slug: CLASS10_PROGRAMME.slug,
          name: CLASS10_PROGRAMME.name,
          subjectCount: Math.max(CBSE_CLASS10_SUBJECT_ROUTES.length, class10Db?.subjectCount ?? 0),
          resourceCount: class10Db?.resourceCount ?? 0,
        },
      ],
      cbseSubjects: CBSE_SUBJECT_ROUTES.map((subject) => ({
        slug: subject.slug,
        name: subject.name,
        code: subject.code,
      })),
      cbse10Subjects: CBSE_CLASS10_SUBJECT_ROUTES.map((subject) => ({
        slug: subject.slug,
        name: subject.name,
        code: subject.code,
      })),
    },
    base,
  );

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
      "x-content-type-options": "nosniff",
    },
  });
}
