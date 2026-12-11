import type { ExamDocument } from "@/data/exams";

export type ExamPreviewFormat = "png" | "jpg";

/** Page previews are rendered by scripts/render-exam-previews.py. */
export function examPreviewPath(
  document: ExamDocument,
  page: number,
  format: ExamPreviewFormat,
): string | null {
  if (!document.previews || !Number.isInteger(page) || page < 1 || page > document.pages) {
    return null;
  }
  const match = /^\/exams\/(.+)\.pdf$/i.exec(document.href);
  if (!match) return null;
  return `/exams/previews/${match[1]}/page-${String(page).padStart(2, "0")}.${format}`;
}

/** An attachment response, not just a viewer URL, for `format: "link"`. */
export function examDownloadPath(document: ExamDocument): string | null {
  const match = /^\/exams\/([A-Za-z0-9._-]+\.pdf)$/i.exec(document.href);
  return match ? `/api/download/${match[1]}` : null;
}

/**
 * The plain-text twin of an exam PDF. Chat MCP clients cannot parse a binary
 * PDF they fetch, so a link to the PDF is a dead end for them; this URL
 * answers with the extracted text instead, which every client can read.
 */
export function examTextPath(document: ExamDocument): string | null {
  const match = /^\/exams\/([A-Za-z0-9._-]+\.pdf)$/i.exec(document.href);
  return match ? `/api/download/${match[1]}?format=text` : null;
}

export function examPreviewPages(
  document: ExamDocument,
): { page: number; png: string; jpg: string }[] {
  if (!document.previews) return [];
  const pages: { page: number; png: string; jpg: string }[] = [];
  for (let page = 1; page <= document.pages; page += 1) {
    const png = examPreviewPath(document, page, "png");
    const jpg = examPreviewPath(document, page, "jpg");
    if (png && jpg) pages.push({ page, png, jpg });
  }
  return pages;
}

export async function readExamPreview(
  document: ExamDocument,
  page: number,
  format: ExamPreviewFormat,
): Promise<{ bytes: Uint8Array; mimeType: string; path: string } | null> {
  const path = examPreviewPath(document, page, format);
  if (!path) return null;
  // Kept as a dynamic import so the pure path helpers stay safe to unit-test
  // without loading the server-only asset reader.
  const { readPublicImage } = await import("@/lib/exam-documents");
  const image = await readPublicImage(path);
  return image ? { ...image, path } : null;
}
