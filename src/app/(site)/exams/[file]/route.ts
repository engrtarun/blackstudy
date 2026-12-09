import { examDocumentForPath, readArchivedExamPdf } from "@/lib/exam-documents";

export const dynamic = "force-dynamic";

const PDF_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.pdf$/;

/**
 * The site's PDF endpoint, byte-identical in behaviour to when these files
 * sat in `public/`: same-origin, inline, nosniff, no user-controlled path.
 * The bytes come from the blackstudy-pdfs archive through the gateway in
 * lib/exam-documents, which refuses anything that does not match the sha256
 * pinned in data/exams.ts — a corrupted or replaced upstream file surfaces
 * as a 502, never as the wrong PDF in a reader's tab.
 *
 * ETag is the pin itself: a browser that already holds exactly these bytes
 * gets a 304 without the gateway contacting the CDN at all.
 * Sources for the pattern: route-handler params/headers handling matches
 * src/app/api/download/[filename]/route.ts in this repo; Cache-Control and
 * ETag semantics per https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/ETag
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ file: string }> },
) {
  const { file } = await context.params;
  if (!PDF_NAME.test(file) || file.includes("..")) {
    return new Response("Not found", { status: 404 });
  }

  const document = examDocumentForPath(`/exams/${file}`);
  if (!document) return new Response("Not found", { status: 404 });

  const etag = `"${document.sha256}"`;
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { etag } });
  }

  const bytes = await readArchivedExamPdf(document.href);
  if (!bytes) {
    return new Response("Upstream unavailable", {
      status: 502,
      headers: { "cache-control": "no-store" },
    });
  }

  return new Response(bytes, {
    status: 200,
    headers: {
      "content-type": "application/pdf",
      "content-length": String(bytes.byteLength),
      "x-content-type-options": "nosniff",
      "cache-control": "public, max-age=86400",
      etag,
    },
  });
}
