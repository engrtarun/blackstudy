import { getExamData } from "@/db/site-queries";
import { apiJson, apiOptions, apiRateLimit, stringParam } from "@/lib/api/response";

export const dynamic = "force-dynamic";

/**
 * Exam dates read from D1 (`getExamData()`) combined with verified CBSE sheets.
 * Only dates recorded from an official date sheet are returned.
 */
export async function GET(request: Request) {
  const limited = await apiRateLimit("api:v1:exams");
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const programme = stringParam(searchParams, "programme", 80)?.toLowerCase();
  const { sessions: liveSessions, documents } = await getExamData();

  const sessions = liveSessions
    .filter(
      (session) =>
        !programme ||
        session.programme.toLowerCase() === programme ||
        session.programme.toLowerCase().includes(programme),
    )
    .map((session) => ({
      id: session.id,
      programme: session.programme,
      semester: session.semester,
      label: session.label,
      timeZone: session.timeZone,
      documents: documents.filter((document) => document.id === session.id),
      papers: session.papers.map((paper) => ({
        code: paper.code,
        subject: paper.subject,
        date: paper.date,
        start: paper.start,
        end: paper.end,
        marks: paper.marks,
        durationMinutes: paper.durationMinutes,
        studyMaterial: paper.subjectHref ?? (paper.subjectSlug ? `/subjects/${paper.subjectSlug}` : null),
      })),
    }));

  return apiJson(sessions, { total: sessions.length }, { maxAge: 300, sMaxAge: 900 });
}

export const OPTIONS = apiOptions;
