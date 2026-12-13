/**
 * Shared, environment-free rules for self-hosted feed videos. Pure module so
 * the admin UI, the proxy route, the GitHub client and the unit tests all
 * agree on what a legal asset name is. No server-only imports here.
 */

/** Same-origin path the rest of the app uses for a GitHub-hosted video. */
export const VIDEO_ASSET_PREFIX = "/api/videos/asset/";

/** Hard cap for one upload, kept under the server-action body limit. */
export const VIDEO_MAX_BYTES = 24 * 1024 * 1024;

export const VIDEO_MIME: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
};

const NAME_RE = /^[a-z0-9][a-z0-9._-]*\.(mp4|webm|mov)$/;

export function isVideoFileName(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 120 &&
    NAME_RE.test(value) &&
    !value.includes("..")
  );
}

/** `/api/videos/asset/<name>` — the URL saved on a hero slot. */
export function videoAssetPath(name: string): string {
  return `${VIDEO_ASSET_PREFIX}${encodeURIComponent(name)}`;
}

export function isVideoAssetPath(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith(VIDEO_ASSET_PREFIX);
}

/**
 * Turn the browser's file name into a safe, immutable asset name. The base36
 * timestamp keeps every upload unique, so replacing a trailer never serves a
 * stale IndexedDB/browser cache for the old bytes.
 */
export function buildVideoAssetName(rawName: string, now = Date.now()): string | null {
  const dot = rawName.lastIndexOf(".");
  if (dot <= 0) return null;
  const ext = rawName.slice(dot + 1).toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(VIDEO_MIME, ext)) return null;
  const slug =
    rawName
      .slice(0, dot)
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "video";
  return `${slug}-${now.toString(36)}.${ext}`;
}

export function videoMimeFor(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return Object.prototype.hasOwnProperty.call(VIDEO_MIME, ext)
    ? VIDEO_MIME[ext]
    : "application/octet-stream";
}

export function formatVideoBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toFixed(1)} MB`;
}

/** One file on the rolling GitHub release. */
export type VideoAsset = {
  id: number;
  name: string;
  size: number;
  createdAt: string;
  /** Same-origin path to paste into a hero slot's video field. */
  path: string;
};
