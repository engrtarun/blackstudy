import "server-only";
import { getEnv } from "@/db";
import { cbseExamDocument, examDocuments, type ExamDocument } from "@/data/exams";
import { EXAM_PAPER_TEXT } from "@/data/exam-paper-text";
import { absoluteUrl } from "@/lib/seo/site";

/**
 * Exam PDFs are archived once in blackstudy-pdfs; the site is a gateway, not a
 * second copy. Every document is keyed by the path the site has always used
 * (`/exams/<file>.pdf`), so links, sitemap entries, tests and bookmarks do not
 * change when the storage behind them does.
 */
const ARCHIVED_PDF_CDN = "https://cdn.jsdelivr.net/gh/blackstudy/blackstudy-pdfs@main/";

const documentsByHref = new Map<string, ExamDocument>();
for (const document of [...examDocuments, cbseExamDocument]) {
  documentsByHref.set(document.href, document);
}

/** The pinned document served at this site path, if it is one of ours. */
export function examDocumentForPath(path: string): ExamDocument | undefined {
  return documentsByHref.get(path);
}

/** Lowercase hex SHA-256, the same encoding as the pins in data/exams.ts. */
async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const source = await bytes.slice().buffer;
  const digest = await crypto.subtle.digest("SHA-256", source);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Cloudflare's edge cache, present in a Worker and absent under `next dev`.
 * Typed by hand because `CacheStorage.default` is a workers-only member that
 * the DOM lib does not declare.
 */
type EdgeCache = {
  match(url: string): Promise<Response | undefined>;
  put(url: string, response: Response): Promise<void>;
};
const edgeCache: EdgeCache | undefined = (
  globalThis as { caches?: { default?: EdgeCache } }
).caches?.default;

/**
 * Fetch a pinned PDF from the archive and refuse anything that does not match
 * its sha256. jsDelivr is treated as untrusted transport: bytes are verified
 * when they enter the edge cache, never read from it unverified afterwards —
 * the cache only ever holds what this function wrote.
 *
 * Returns null when the archive cannot answer or the bytes are wrong; callers
 * turn that into a 404/502 rather than serving a PDF that is not the pinned
 * one. A reader who gets bytes always gets the exact file the code promises.
 */
export async function readArchivedExamPdf(path: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const document = documentsByHref.get(path);
  if (!document) return null;
  const url = `${ARCHIVED_PDF_CDN}${document.archivePath}`;

  try {
    const cached = await edgeCache?.match(url);
    if (cached) return new Uint8Array(await cached.arrayBuffer());
  } catch {
    // A cache that cannot answer is not an error; go to the origin.
  }

  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    return null;
  }
  if (!response.ok) return null;

  const bytes = new Uint8Array(await response.arrayBuffer());
  if ((await sha256Hex(bytes)) !== document.sha256) return null;

  try {
    await edgeCache?.put(
      url,
      new Response(bytes, {
        headers: {
          "content-type": "application/pdf",
          "cache-control": "public, max-age=31536000, immutable",
        },
      }),
    );
  } catch {
    // Serving does not depend on the cache being writable.
  }
  return bytes;
}

/**
 * The extracted text behind a pinned exam PDF, keyed by the same `/exams/…`
 * path the PDF uses. This is the copy an AI client is meant to read: the PDF
 * stays the copy a human downloads, and neither is a second copy of the bytes.
 */
export function readArchivedExamText(path: string): string | null {
  const document = documentsByHref.get(path);
  if (!document) return null;
  return EXAM_PAPER_TEXT[document.id] ?? null;
}

/**
 * Static files live in `public/`, which a Worker cannot read from disk.
 * Cloudflare exposes them through the ASSETS binding; `next dev` falls back to
 * the local HTTP server if the binding is not available.
 */
async function readPublicBytes(
  path: string,
  accept: string,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const url = absoluteUrl(path);

  try {
    const env = await getEnv();
    if (env.ASSETS) {
      const response = await env.ASSETS.fetch(new Request(url));
      if (response.ok) return new Uint8Array(await response.arrayBuffer());
    }
  } catch {
    // next dev can run without a Cloudflare context; try the local server.
  }

  try {
    const response = await fetch(url, { headers: { accept } });
    if (!response.ok) return null;
    return new Uint8Array(await response.arrayBuffer());
  } catch {
    return null;
  }
}

/** Read a PDF from the archive (pinned exam documents) or `public/`. `%PDF-`
 *  at byte zero keeps an HTML error page from ever being embedded as a PDF. */
export async function readPublicAsset(path: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (documentsByHref.has(path)) return readArchivedExamPdf(path);
  const bytes = await readPublicBytes(path, "application/pdf");
  return bytes && isPdf(bytes) ? bytes : null;
}

/** Read a PNG or JPEG preview from `public/`. */
export async function readPublicImage(
  path: string,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; mimeType: string } | null> {
  const bytes = await readPublicBytes(path, "image/png, image/jpeg");
  if (!bytes) return null;
  const mimeType = detectImageMime(bytes);
  return mimeType ? { bytes, mimeType } : null;
}

/** Read any embeddable file: a pinned exam PDF from the archive, or a PNG/JPEG
 *  preview from `public/`. */
export async function readPublicFile(
  path: string,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; mimeType: string } | null> {
  if (path.endsWith(".pdf")) {
    const bytes = await readArchivedExamPdf(path);
    return bytes ? { bytes, mimeType: "application/pdf" } : null;
  }
  const bytes = await readPublicBytes(path, "image/png, image/jpeg");
  if (!bytes) return null;
  const mimeType = detectImageMime(bytes);
  return mimeType ? { bytes, mimeType } : null;
}

/** `%PDF-` at byte zero. */
function isPdf(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  return String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
}

/** PNG signature or JPEG SOI marker. */
export function detectImageMime(bytes: Uint8Array): "image/png" | "image/jpeg" | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  return null;
}

/** Base64 for an MCP embedded resource, chunked to keep the call stack small. */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}
