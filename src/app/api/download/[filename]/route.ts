import { readArchivedExamText, readPublicAsset } from "@/lib/exam-documents";

export const dynamic = "force-dynamic";

const PDF_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.pdf$/;

/**
 * Attachment view of a public exam PDF. The static `/exams/<name>.pdf` URL is
 * still served inline by the viewer; this route sets Content-Disposition so a
 * normal link actually saves the file instead of opening a browser tab.
 *
 * `?format=text` answers with the extracted text of the same document instead.
 * An AI client that cannot parse a binary PDF fetches this URL and still gets
 * the paper; the bytes and the text are two views of one archived document.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ filename: string }> },
) {
  const { filename } = await context.params;
  if (!PDF_NAME.test(filename) || filename.includes("..")) {
    return new Response("Not found", { status: 404 });
  }

  const wantsText = new URL(request.url).searchParams.get("format") === "text";
  if (wantsText) {
    const text = readArchivedExamText(`/exams/${filename}`);
    if (!text) return new Response("Not found", { status: 404 });
    return new Response(text, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `inline; filename="${filename.replace(/\.pdf$/i, "")}.txt"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  const bytes = await readPublicAsset(`/exams/${filename}`);
  if (!bytes) return new Response("Not found", { status: 404 });

  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(bytes.byteLength),
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
