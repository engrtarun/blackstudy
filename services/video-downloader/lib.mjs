/**
 * Pure logic for the BlackStudy video downloader.
 *
 * No HTTP, no filesystem, no child processes: everything here can be unit
 * tested, copied into another service, or read by an agent without running it.
 * Keep the error codes and messages in sync with
 * `src/lib/video-download/errors.ts` and `docs/downloads/README.md`.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { join } from "node:path";

export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export const SIGNATURE_TTL_SECONDS = 10 * 60;
export const SIGNATURE_CLOCK_SKEW_SECONDS = 30;
export const SIGNATURE_MAX_FUTURE_SECONDS = 15 * 60;

export const ERROR_STATUS = {
  invalid_id: 400,
  unauthorized: 403,
  not_configured: 501,
  service_unreachable: 503,
  service_busy: 429,
  busy: 429,
  video_unavailable: 404,
  upstream_blocked: 502,
  upstream_busy: 503,
  format_unavailable: 422,
  file_too_large: 413,
  storage_full: 507,
  timeout: 504,
  client_aborted: 499,
  no_file: 502,
  upstream_failed: 502,
  internal: 500,
  not_found: 404,
  method_not_allowed: 405,
};

export const RETRYABLE = {
  service_unreachable: true,
  service_busy: true,
  busy: true,
  upstream_blocked: true,
  upstream_busy: true,
  upstream_failed: true,
  timeout: true,
};

export const ERROR_MESSAGES = {
  invalid_id: "That video id is not valid.",
  unauthorized: "This download link is invalid or has expired.",
  busy: "The downloader is busy. Try again in a minute.",
  video_unavailable: "This video is private, removed or otherwise unavailable.",
  upstream_blocked:
    "YouTube asked this server to sign in. Try again later or watch on YouTube.",
  upstream_busy:
    "YouTube is rate-limiting downloads right now. Try again in a few minutes.",
  format_unavailable: "YouTube did not offer a downloadable MP4 for this video.",
  file_too_large:
    "This video is larger than the download limit. Watch it on YouTube instead.",
  storage_full: "The downloader ran out of disk space. Try again later.",
  timeout: "The video took too long to prepare. Try again or watch on YouTube.",
  client_aborted: "The download was cancelled.",
  no_file: "yt-dlp finished without producing a playable MP4.",
  upstream_failed:
    "The video could not be downloaded. Try again or watch on YouTube.",
  internal: "The download failed unexpectedly.",
  not_found: "Not found.",
  method_not_allowed: "Method not allowed.",
};

function int(raw, fallback, min, max) {
  if (raw === undefined || String(raw).trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Environment in, explicit config out. Defaults are safe for a 6-hour
 * one-shot: 480p, 1.2 GB cap, 20 minutes, two concurrent downloads.
 */
export function parseConfig(env = process.env) {
  return {
    port: int(env.PORT, 8787, 1, 65535),
    secret: (env.DOWNLOAD_SIGNING_SECRET || "").trim(),
    maxConcurrent: int(env.MAX_CONCURRENT, 2, 1, 8),
    maxHeight: int(env.MAX_HEIGHT, 480, 144, 1080),
    timeoutMs: int(env.DOWNLOAD_TIMEOUT_MS, 20 * 60_000, 60_000, 60 * 60_000),
    binary: (env.YTDLP_BINARY || "yt-dlp").trim() || "yt-dlp",
    maxFilesize: (env.MAX_FILESIZE || "1200M").trim() || "1200M",
    // A datacenter IP is often asked to "sign in". Cookies from a throwaway
    // account raise trust; they do not fix a burned IP. Prefer base64 in env
    // UIs that mangle newlines. The server writes them to a private temp file.
    cookiesB64: (env.YTDLP_COOKIES_B64 || "").trim(),
    cookiesFile: (env.YTDLP_COOKIES_FILE || "").trim(),
    // Optional residential proxy, e.g. http://user:pass@host:port.
    proxy: (env.YTDLP_PROXY || "").trim(),
    // Optional override for a specific YouTube player client. Commas and
    // hyphens are allowed (`mweb,tv`); everything else is stripped.
    playerClient: (env.YTDLP_PLAYER_CLIENT || "")
      .trim()
      .replace(/[^A-Za-z0-9_,-]/g, ""),
  };
}

export function isYouTubeId(value) {
  return typeof value === "string" && YOUTUBE_ID.test(value);
}

/** `HMAC-SHA256(secret, "${id}.${exp}")`, lowercase hex. */
export function signDownloadId(secret, id, exp) {
  return createHmac("sha256", secret)
    .update(`${id}.${exp}`)
    .digest("hex");
}

/**
 * Verify a signed link. Returns `{ ok: true }` or
 * `{ ok: false, code: "unauthorized", message }`.
 *
 * No secret means auth is disabled (local Docker / private VPS). The README
 * tells operators to set it for anything public.
 */
export function verifySignature({
  secret,
  id,
  exp,
  sig,
  now = Date.now(),
}) {
  if (!secret) return { ok: true };

  const expires = Number(exp);
  const nowSeconds = Math.floor(now / 1000);

  if (!Number.isInteger(expires)) {
    return { ok: false, code: "unauthorized", message: ERROR_MESSAGES.unauthorized };
  }
  if (expires < nowSeconds - SIGNATURE_CLOCK_SKEW_SECONDS) {
    return {
      ok: false,
      code: "unauthorized",
      message: "This download link has expired. Reload the page and try again.",
    };
  }
  if (expires > nowSeconds + SIGNATURE_MAX_FUTURE_SECONDS) {
    return { ok: false, code: "unauthorized", message: ERROR_MESSAGES.unauthorized };
  }

  const expected = signDownloadId(secret, id, expires);
  const given = String(sig || "");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(given, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, code: "unauthorized", message: ERROR_MESSAGES.unauthorized };
  }
  return { ok: true };
}

/**
 * The yt-dlp command, as an argument array. Never build a shell string: the
 * id is validated, and spawn() receives each argument separately.
 */
export function buildDownloadArgs(config, id, dir) {
  return [
    "--no-playlist",
    "--no-warnings",
    "--no-cache-dir",
    "--merge-output-format",
    "mp4",
    "-f",
    `bv*[height<=${config.maxHeight}][ext=mp4]+ba[ext=m4a]/b[height<=${config.maxHeight}][ext=mp4]/b`,
    "--concurrent-fragments",
    "4",
    "--retries",
    "3",
    "--fragment-retries",
    "5",
    "--socket-timeout",
    "30",
    ...(config.cookiesPath ? ["--cookies", config.cookiesPath] : []),
    ...(config.proxy ? ["--proxy", config.proxy] : []),
    ...(config.playerClient
      ? ["--extractor-args", `youtube:player_client=${config.playerClient}`]
      : []),
    "--max-filesize",
    config.maxFilesize,
    "-o",
    join(dir, "%(title).80s.%(ext)s"),
    `https://www.youtube.com/watch?v=${id}`,
  ];
}

/** Map yt-dlp stderr to the shared error contract. */
export function classifyYtDlpFailure(stderr) {
  const text = String(stderr || "").toLowerCase();

  if (text.includes("sign in to confirm") || text.includes("not a bot")) {
    return { code: "upstream_blocked" };
  }
  if (
    text.includes("age-restricted") ||
    text.includes("inappropriate for some users")
  ) {
    return { code: "upstream_blocked" };
  }
  if (
    text.includes("video unavailable") ||
    text.includes("private video") ||
    text.includes("has been removed") ||
    text.includes("does not exist") ||
    text.includes("members-only")
  ) {
    return { code: "video_unavailable" };
  }
  if (text.includes("requested format is not available")) {
    return { code: "format_unavailable" };
  }
  if (
    text.includes("max-filesize") ||
    text.includes("larger than max-filesize")
  ) {
    return { code: "file_too_large" };
  }
  if (text.includes("no space left on device")) {
    return { code: "storage_full" };
  }
  if (text.includes("http error 429") || text.includes("too many requests")) {
    return { code: "upstream_busy" };
  }
  if (text.includes("timed out") || text.includes("timeout")) {
    return { code: "timeout" };
  }
  return { code: "upstream_failed" };
}

/** yt-dlp may leave several MP4s on disk; the merged one is the largest. */
export function pickLargestMp4(files) {
  return (
    files
      .filter((file) => file.name.toLowerCase().endsWith(".mp4"))
      .sort((a, b) => b.size - a.size)[0] || null
  );
}

export function httpStatus(code) {
  return ERROR_STATUS[code] || 500;
}

export function isRetryable(code) {
  return Boolean(RETRYABLE[code]);
}

export function errorPayload(code, message) {
  return {
    error: {
      code,
      message: message || ERROR_MESSAGES[code] || ERROR_MESSAGES.internal,
      retryable: isRetryable(code),
    },
  };
}
