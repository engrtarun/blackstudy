import { buildIcs, examSessions } from "@/data/exams";

/** ICS export of the exam schedule: plain text, imported by any calendar app.
 *  Rendered per-request so DESCRIPTION/URL carry the real host. */
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const session = examSessions[0];
  // Derive the origin from the request so DESCRIPTION/URL carry the real host
  // (localhost in dev, the production domain on Cloudflare).
  const origin = new URL(request.url).origin;
  const body = buildIcs(session, origin);

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="blackstudy-exams.ics"',
      // RFC 5545 content is plain text; keep it same-origin only.
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
