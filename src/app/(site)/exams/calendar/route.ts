import { buildIcs, cbseExamSession, defaultExamSession } from "@/data/exams";
import { getExamData } from "@/db/site-queries";

/** ICS export of the exam schedule: plain text, imported by any calendar app.
 *  Rendered per-request so DESCRIPTION/URL carry the real host. */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const course = new URL(request.url).searchParams.get("course");
  const { sessions } = await getExamData();
  const session =
    course === "cbse-12"
      ? cbseExamSession
      : course === "cbse-10"
        ? sessions.find((item) => item.programme === "Class 10 CBSE")
        : defaultExamSession(sessions);
  if (!session) {
    return new Response("No exam session published yet.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  // Derive the origin from the request so DESCRIPTION/URL carry the real host
  // (localhost in dev, the production domain on Cloudflare).
  const origin = new URL(request.url).origin;
  const body = buildIcs(session, origin);

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${
        session.id.startsWith("cbse") ? "cbse-class-12-2027" : "blackstudy-exams"
      }.ics"`,
      // RFC 5545 content is plain text; keep it same-origin only.
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
