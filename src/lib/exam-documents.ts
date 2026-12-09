import "server-only";
import { getEnv } from "@/db";
import { absoluteUrl } from "@/lib/seo/site";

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

/** Read a PDF from `public/`. `%PDF-` at byte zero keeps an HTML error page
 *  from ever being embedded as a PDF resource. */
export async function readPublicAsset(path: string): Promise<Uint8Array<ArrayBuffer> | null> {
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

/** Read any embeddable public file (PDF, PNG or JPEG). */
export async function readPublicFile(
  path: string,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; mimeType: string } | null> {
  const bytes = await readPublicBytes(path, "application/pdf, image/png, image/jpeg");
  if (!bytes) return null;
  const mimeType = detectPublicFileMime(bytes);
  return mimeType ? { bytes, mimeType } : null;
}

/** Detect the public file types the MCP can embed. */
export function detectPublicFileMime(bytes: Uint8Array): string | null {
  if (isPdf(bytes)) return "application/pdf";
  return detectImageMime(bytes);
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
