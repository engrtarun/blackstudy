/**
 * One place that reads the download environment. Every value is clamped so a
 * typo in a dashboard cannot turn into an unbounded timeout or a 4K download.
 *
 * The site supports three download paths:
 *   external — send the student to a third-party downloader (production; the
 *              only path that works from a blocked datacenter IP)
 *   remote   — VIDEO_DOWNLOAD_URL points at the standalone service
 *   local    — this host has yt-dlp (next dev, a VPS, Docker on the same box)
 *
 * `mode` describes the self-hosted path; `provider` picks between that and the
 * external links. External is the default because it is the only path that
 * works from Cloudflare; set `VIDEO_DOWNLOAD_PROVIDER=self` to use yt-dlp.
 */
import {
  parseExternalProviders,
  type ExternalProviderId,
} from "./external";

export type DownloadMode = "remote" | "local" | "off";

export type DownloadProvider = "self" | "external";

export type DownloadConfig = {
  provider: DownloadProvider;
  /** Only used when `provider` is `external`. */
  externalProviders: ExternalProviderId[];
  mode: DownloadMode;
  /** Normalised base URL, no trailing slash. */
  serviceUrl: string | null;
  /** Set when VIDEO_DOWNLOAD_URL was present but unusable. */
  invalidServiceUrl: string | null;
  signingSecret: string | null;
  maxHeight: number;
  maxFilesize: string;
  timeoutMs: number;
  healthTimeoutMs: number;
  /** How long a click may wait for a sleeping service to wake up. */
  warmTimeoutMs: number;
  binary: string;
};

export type DownloadEnv = Record<string, string | undefined>;

const DEFAULTS = {
  maxHeight: 480,
  maxFilesize: "1200M",
  timeoutMs: 15 * 60_000,
  healthTimeoutMs: 1_500,
  warmTimeoutMs: 80_000,
  binary: "yt-dlp",
};

function readInt(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function parseServiceUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    if (url.search || url.hash) return null;
    url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function readDownloadConfig(
  env: DownloadEnv = process.env,
): DownloadConfig {
  const rawService = env.VIDEO_DOWNLOAD_URL?.trim();
  const serviceUrl = parseServiceUrl(rawService);
  const invalidServiceUrl = rawService && !serviceUrl ? rawService : null;
  const provider: DownloadProvider =
    env.VIDEO_DOWNLOAD_PROVIDER?.trim().toLowerCase() === "self"
      ? "self"
      : "external";

  return {
    provider,
    externalProviders: parseExternalProviders(
      env.VIDEO_DOWNLOAD_EXTERNAL_PROVIDERS,
    ),
    mode: serviceUrl
      ? "remote"
      : invalidServiceUrl || env.VIDEO_DOWNLOAD_LOCAL === "0"
        ? "off"
        : "local",
    serviceUrl,
    invalidServiceUrl,
    signingSecret: env.DOWNLOAD_SIGNING_SECRET?.trim() || null,
    maxHeight: readInt(
      env.VIDEO_DOWNLOAD_MAX_HEIGHT,
      DEFAULTS.maxHeight,
      144,
      1080,
    ),
    maxFilesize:
      env.VIDEO_DOWNLOAD_MAX_FILESIZE?.trim() || DEFAULTS.maxFilesize,
    timeoutMs: readInt(
      env.VIDEO_DOWNLOAD_TIMEOUT_MS,
      DEFAULTS.timeoutMs,
      60_000,
      60 * 60_000,
    ),
    healthTimeoutMs: readInt(
      env.VIDEO_DOWNLOAD_HEALTH_TIMEOUT_MS,
      DEFAULTS.healthTimeoutMs,
      500,
      10_000,
    ),
    warmTimeoutMs: readInt(
      env.VIDEO_DOWNLOAD_WARM_TIMEOUT_MS,
      DEFAULTS.warmTimeoutMs,
      5_000,
      90_000,
    ),
    binary: env.VIDEO_DOWNLOAD_BINARY?.trim() || DEFAULTS.binary,
  };
}
