import "server-only";
import { getEnv } from "@/db";
import {
  VIDEO_MAX_BYTES,
  buildVideoAssetName,
  isVideoFileName,
  videoAssetPath,
  videoMimeFor,
  type VideoAsset,
} from "./video-assets";

/**
 * GitHub Releases as the video store. Videos are uploaded as assets of one
 * rolling release (tag `GITHUB_VIDEO_TAG`), streamed back through the
 * same-origin proxy in `/api/videos/asset/[name]`, and cached in the visitor's
 * IndexedDB. The token is a Worker secret with "Contents: write" on the repo;
 * it never reaches the browser.
 */

const DEFAULT_REPO = "engrtarun/blackstudy";
const DEFAULT_TAG = "feed-videos";
const API = "https://api.github.com";
const UPLOADS = "https://uploads.github.com";
const USER_AGENT = "blackstudy-feed-videos";

export type VideoConfig = {
  repo: string;
  tag: string;
  token: string | null;
};

type VideoEnv = CloudflareEnv & { GITHUB_VIDEO_TOKEN?: string };

export async function getVideoConfig(): Promise<VideoConfig> {
  const env = (await getEnv()) as VideoEnv;
  return {
    repo: (env.GITHUB_VIDEO_REPO ?? DEFAULT_REPO).trim(),
    tag: (env.GITHUB_VIDEO_TAG ?? DEFAULT_TAG).trim(),
    token: env.GITHUB_VIDEO_TOKEN?.trim() || null,
  };
}

/** Setup state for the admin panel. Deliberately omits the token. */
export async function videoConfigStatus() {
  const config = await getVideoConfig();
  return { configured: Boolean(config.token), repo: config.repo, tag: config.tag };
}

export type VideoError =
  | "config"
  | "auth"
  | "rate"
  | "size"
  | "type"
  | "upload"
  | "unavailable";

class GithubError extends Error {
  status: number;
  constructor(status: number) {
    super(`GitHub request failed with ${status}`);
    this.status = status;
  }
}

function errorFor(error: unknown): VideoError {
  if (error instanceof GithubError) {
    if (error.status === 401 || error.status === 403) {
      // GitHub uses 403 for rate limits too; the message is the only tell.
      return error.message.toLowerCase().includes("rate") ? "rate" : "auth";
    }
    if (error.status === 404) return "unavailable";
  }
  return "upload";
}

function headers(config: VideoConfig): HeadersInit {
  const base: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": USER_AGENT,
  };
  if (config.token) base.Authorization = `Bearer ${config.token}`;
  return base;
}

type ReleaseAssetJson = {
  id: number;
  name: string;
  size: number;
  created_at: string;
};

type ReleaseJson = {
  id: number;
  assets?: ReleaseAssetJson[];
};

async function findRelease(config: VideoConfig): Promise<ReleaseJson | null> {
  const response = await fetch(
    `${API}/repos/${config.repo}/releases/tags/${encodeURIComponent(config.tag)}`,
    { headers: headers(config) },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new GithubError(response.status);
  return (await response.json()) as ReleaseJson;
}

async function ensureRelease(config: VideoConfig): Promise<ReleaseJson> {
  const existing = await findRelease(config);
  if (existing) return existing;
  const response = await fetch(`${API}/repos/${config.repo}/releases`, {
    method: "POST",
    headers: { ...headers(config), "Content-Type": "application/json" },
    body: JSON.stringify({
      tag_name: config.tag,
      name: "Feed videos",
      body: "Self-hosted videos for the BlackStudy feed. Managed from /admin/feed.",
      draft: false,
      prerelease: false,
      target_commitish: "main",
    }),
  });
  if (!response.ok) throw new GithubError(response.status);
  return (await response.json()) as ReleaseJson;
}

function toAsset(row: ReleaseAssetJson): VideoAsset {
  return {
    id: row.id,
    name: row.name,
    size: row.size,
    createdAt: row.created_at,
    path: videoAssetPath(row.name),
  };
}

/** Admin list, newest first. Only call this when a token is configured. */
export async function listVideoAssets(): Promise<
  { ok: true; assets: VideoAsset[] } | { ok: false; error: VideoError }
> {
  const config = await getVideoConfig();
  if (!config.token) return { ok: false, error: "config" };
  try {
    const release = await findRelease(config);
    if (!release) return { ok: true, assets: [] };
    const assets = (release.assets ?? [])
      .filter((row) => isVideoFileName(row.name))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(toAsset);
    return { ok: true, assets };
  } catch (error) {
    return { ok: false, error: errorFor(error) };
  }
}

/** MP4/MOV keep their `ftyp` box near the start; WebM starts with the EBML magic. */
async function looksLikeVideo(file: File): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (head.length < 4) return false;
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...Array.from(head.slice(start, end)));
  if (ascii(4, 8) === "ftyp") return true;
  return head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3;
}

/**
 * Upload one file to the release. Returns the same-origin path that the hero
 * slot should store; the timestamped name makes every upload immutable.
 */
export async function uploadVideoAsset(
  file: File,
): Promise<{ ok: true; asset: VideoAsset } | { ok: false; error: VideoError }> {
  const config = await getVideoConfig();
  if (!config.token) return { ok: false, error: "config" };
  if (file.size <= 0 || file.size > VIDEO_MAX_BYTES) return { ok: false, error: "size" };

  const name = buildVideoAssetName(file.name || "video.mp4");
  if (!name || !(await looksLikeVideo(file))) return { ok: false, error: "type" };

  try {
    const release = await ensureRelease(config);
    const bytes = await file.arrayBuffer();
    const response = await fetch(
      `${UPLOADS}/repos/${config.repo}/releases/${release.id}/assets?name=${encodeURIComponent(name)}`,
      {
        method: "POST",
        headers: {
          ...headers(config),
          // fetch sets Content-Length from the body; GitHub requires it.
          "Content-Type": videoMimeFor(name),
        },
        body: bytes,
      },
    );
    if (!response.ok) throw new GithubError(response.status);
    const row = (await response.json()) as ReleaseAssetJson;
    return { ok: true, asset: toAsset(row) };
  } catch (error) {
    return { ok: false, error: errorFor(error) };
  }
}

export async function deleteVideoAsset(
  assetId: number,
): Promise<{ ok: true } | { ok: false; error: VideoError }> {
  const config = await getVideoConfig();
  if (!config.token) return { ok: false, error: "config" };
  if (!Number.isInteger(assetId) || assetId <= 0) return { ok: false, error: "unavailable" };
  try {
    const response = await fetch(`${API}/repos/${config.repo}/releases/assets/${assetId}`, {
      method: "DELETE",
      headers: headers(config),
    });
    if (response.status === 204 || response.status === 404) return { ok: true };
    throw new GithubError(response.status);
  } catch (error) {
    return { ok: false, error: errorFor(error) };
  }
}

/**
 * Public download URL for one asset. The proxy resolves this server-side; the
 * browser only ever sees `/api/videos/asset/<name>`.
 */
export async function videoDownloadUrl(name: string): Promise<string | null> {
  if (!isVideoFileName(name)) return null;
  const config = await getVideoConfig();
  return `https://github.com/${config.repo}/releases/download/${encodeURIComponent(
    config.tag,
  )}/${encodeURIComponent(name)}`;
}
