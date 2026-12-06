import { cbseExamSession, examDocuments, examSessions } from "@/data/exams";
import { apiJson, apiOptions, apiRateLimit, stringParam } from "@/lib/api/response";

export const dynamic = "force-dynamic";

/**
 * Exam dates come from `src/data/exams.ts`, which records the official source
 * and the date each sheet was checked. The API never invents a date that is
 * not in that file.
 */
export async function GET(request: Request) {
  const limited = await apiRateLimit("api:v1:exams");
  if (limited) return limited;

  const { searchParams } = new URL(request.url);
  const programme = stringParam(searchParams, "programme", 80)?.toLowerCase();

  const sessions = [...examSessions, cbseExamSession]
    .filter((session) => !programme || session.programme.toLowerCase() === programme)
    .map((session) => ({
      id: session.id,
      programme: session.programme,
      semester: session.semester,
      label: session.label,
      timeZone: session.timeZone,
      documents: examDocuments.filter((document) => document.id === session.id),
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
