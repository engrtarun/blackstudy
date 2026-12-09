import "server-only";
import { getDb, getEnv } from "@/db";
import { mediaUploads } from "@/db/schema";

export const ALLOWED_MEDIA_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

/**
 * Uploaded files a student may hand to the MCP. PDFs are deliberately stored
 * in D1 only: ImageKit/Cloudinary image pipelines would either reject them or
 * make a private answer key world-readable.
 */
export const ALLOWED_SUBMISSION_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export const SERVABLE_MEDIA_MIME_TYPES = new Set([
  ...ALLOWED_MEDIA_MIME_TYPES,
  "application/pdf",
]);

export type MediaPurpose = "article" | "avatar" | "cover" | "submission";

// Keep D1 base64 rows safely below D1's 2 MB string/row limit.
export const D1_MAX_UPLOAD_BYTES = 1_048_576; // 1 MiB
export const CDN_MAX_UPLOAD_BYTES = 5_242_880; // 5 MiB
export const AVATAR_MAX_UPLOAD_BYTES = 2_097_152; // 2 MiB on CDN, 1 MiB on D1

function startsWithBytes(bytes: Uint8Array, prefix: number[]) {
  if (bytes.length < prefix.length) return false;
  return prefix.every((val, idx) => bytes[idx] === val);
}

/**
 * Inspect magic bytes instead of trusting the file extension or client MIME
 * header so disguised HTML/SVG payloads cannot slip into image storage.
 */
export function detectImageMime(bytes: Uint8Array): string | null {
  if (startsWithBytes(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  const asciiHeader = String.fromCharCode(...bytes.slice(0, 12));
  if (asciiHeader.startsWith("GIF87a") || asciiHeader.startsWith("GIF89a")) {
    return "image/gif";
  }
  if (asciiHeader.startsWith("RIFF") && asciiHeader.slice(8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}

/** `%PDF-` at byte zero is the only reliable PDF signature. */
export function detectPdfMime(bytes: Uint8Array): string | null {
  if (bytes.length < 5) return null;
  return String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-" ? "application/pdf" : null;
}

export function detectSubmissionMime(bytes: Uint8Array): string | null {
  return detectImageMime(bytes) ?? detectPdfMime(bytes);
}

export function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function storeArticleMedia({
  uploaderId,
  filename,
  bytes,
  purpose = "article",
}: {
  uploaderId: string;
  filename: string;
  bytes: Uint8Array;
  purpose?: MediaPurpose;
}): Promise<{
  id: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  provider: "cloudinary" | "imagekit" | "d1";
}> {
  const detectedMime = detectImageMime(bytes);
  if (!detectedMime || !ALLOWED_MEDIA_MIME_TYPES.has(detectedMime)) {
    throw new Error("Only JPG, PNG, WebP, and GIF images are supported.");
  }

  if (purpose === "avatar" && detectedMime === "image/gif") {
    throw new Error("Profile pictures support JPG, PNG, or WebP images.");
  }

  const env = await getEnv();
  const providerPref = env.MEDIA_STORAGE_PROVIDER?.toLowerCase();
  const db = await getDb();
  const id = crypto.randomUUID();
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "image";
  const now = new Date().toISOString();
  const maxCdnBytes = purpose === "avatar" ? AVATAR_MAX_UPLOAD_BYTES : CDN_MAX_UPLOAD_BYTES;

  // ImageKit CDN path (preferred when IMAGEKIT_PRIVATE_KEY is configured)
  if (
    (providerPref === "imagekit" || (!providerPref && env.IMAGEKIT_PRIVATE_KEY)) &&
    env.IMAGEKIT_PRIVATE_KEY
  ) {
    if (bytes.byteLength > maxCdnBytes) {
      throw new Error(
        purpose === "avatar"
          ? "Profile pictures must be under 2 MB."
          : "Images and GIFs must be under 5 MB.",
      );
    }
    const form = new FormData();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    form.append("file", new Blob([copy.buffer], { type: detectedMime }), safeName);
    form.append("fileName", `${id}-${safeName}`);
    form.append(
      "folder",
      purpose === "avatar"
        ? "/blackstudy/avatars"
        : purpose === "submission"
          ? "/blackstudy/submissions"
          : "/blackstudy/articles",
    );
    const authHeader = `Basic ${btoa(`${env.IMAGEKIT_PRIVATE_KEY}:`)}`;
    const res = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
      method: "POST",
      headers: { Authorization: authHeader },
      body: form,
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error("ImageKit upload failed.");
    const data = (await res.json()) as { url?: string };
    if (!data.url) throw new Error("ImageKit did not return an image URL.");

    await db.insert(mediaUploads).values({
      id,
      uploaderId,
      mimeType: detectedMime,
      filename: safeName,
      sizeBytes: bytes.byteLength,
      purpose,
      provider: "imagekit",
      url: data.url,
      dataBase64: "",
      createdAt: now,
    });

    return {
      id,
      url: data.url,
      mimeType: detectedMime,
      sizeBytes: bytes.byteLength,
      provider: "imagekit",
    };
  }

  // Optional Cloudinary CDN path
  if (
    (providerPref === "cloudinary" ||
      (!providerPref && env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_UPLOAD_PRESET)) &&
    env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_UPLOAD_PRESET
  ) {
    if (bytes.byteLength > maxCdnBytes) {
      throw new Error(
        purpose === "avatar"
          ? "Profile pictures must be under 2 MB."
          : "Images and GIFs must be under 5 MB.",
      );
    }
    const form = new FormData();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    form.append("file", new Blob([copy.buffer], { type: detectedMime }), safeName);
    form.append("upload_preset", env.CLOUDINARY_UPLOAD_PRESET);
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/image/upload`,
      { method: "POST", body: form, signal: AbortSignal.timeout(15_000) },
    );
    if (!res.ok) throw new Error("Cloudinary upload failed.");
    const data = (await res.json()) as { secure_url?: string };
    if (!data.secure_url) throw new Error("Cloudinary did not return an image URL.");

    await db.insert(mediaUploads).values({
      id,
      uploaderId,
      mimeType: detectedMime,
      filename: safeName,
      sizeBytes: bytes.byteLength,
      purpose,
      provider: "cloudinary",
      url: data.secure_url,
      dataBase64: "",
      createdAt: now,
    });

    return {
      id,
      url: data.secure_url,
      mimeType: detectedMime,
      sizeBytes: bytes.byteLength,
      provider: "cloudinary",
    };
  }

  // Default zero-config D1 storage (works locally and on Cloudflare Workers)
  if (bytes.byteLength > D1_MAX_UPLOAD_BYTES) {
    throw new Error(
      "Uploads are capped at 1 MB without external CDN configured (try a smaller file or link).",
    );
  }

  const localUrl = `/api/media/${id}`;
  await db.insert(mediaUploads).values({
    id,
    uploaderId,
    mimeType: detectedMime,
    filename: safeName,
    sizeBytes: bytes.byteLength,
    purpose,
    provider: "d1",
    url: localUrl,
    dataBase64: bytesToBase64(bytes),
    createdAt: now,
  });

  return {
    id,
    url: localUrl,
    mimeType: detectedMime,
    sizeBytes: bytes.byteLength,
    provider: "d1",
  };
}

export type StoredSubmissionFile = {
  id: string;
  fileId: string;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  provider: "cloudinary" | "imagekit" | "d1";
};

/**
 * Stores a PDF or image handed in by an AI client for human review.
 *
 * PDFs always land in D1 (1 MiB cap) so a private answer key never gets a
 * public CDN URL. Images reuse the article pipeline when a CDN is configured
 * and fall back to D1 otherwise.
 */
export async function storeSubmissionFile({
  uploaderId,
  filename,
  bytes,
}: {
  uploaderId: string;
  filename: string;
  bytes: Uint8Array;
}): Promise<StoredSubmissionFile> {
  const detectedMime = detectSubmissionMime(bytes);
  if (!detectedMime || !ALLOWED_SUBMISSION_MIME_TYPES.has(detectedMime)) {
    throw new Error("Only PDF, JPG, PNG or WebP files are accepted for study material.");
  }

  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "study-file";

  if (detectedMime !== "application/pdf") {
    const stored = await storeArticleMedia({
      uploaderId,
      filename: safeName,
      bytes,
      purpose: "submission",
    });
    return {
      id: stored.id,
      fileId: stored.id,
      url: stored.url,
      filename: safeName,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      provider: stored.provider,
    };
  }

  if (bytes.byteLength > D1_MAX_UPLOAD_BYTES) {
    throw new Error(
      "PDFs are capped at 1 MB. Compress the file, or submit a link to the document instead.",
    );
  }

  const db = await getDb();
  const id = crypto.randomUUID();
  const localUrl = `/api/media/${id}`;
  await db.insert(mediaUploads).values({
    id,
    uploaderId,
    mimeType: detectedMime,
    filename: safeName,
    sizeBytes: bytes.byteLength,
    purpose: "submission",
    provider: "d1",
    url: localUrl,
    dataBase64: bytesToBase64(bytes),
    createdAt: new Date().toISOString(),
  });

  return {
    id,
    fileId: id,
    url: localUrl,
    filename: safeName,
    mimeType: detectedMime,
    sizeBytes: bytes.byteLength,
    provider: "d1",
  };
}
