import type { DownloadConfig } from "./config";
import { DownloadError } from "./errors";

/** Signed links are deliberately short-lived; the site creates one per click. */
export const SIGNED_URL_TTL_SECONDS = 10 * 60;

const encoder = new TextEncoder();
const HEX = Array.from({ length: 256 }, (_, index) =>
  index.toString(16).padStart(2, "0"),
);

async function hmacHex(secret: string, value: string): Promise<string> {
  // Web Crypto is present on Node 18+, Cloudflare Workers and the edge
  // runtimes other projects are likely to use. Fall back to node:crypto only
  // when a host has no global crypto.
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const key = await subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = await subtle.sign("HMAC", key, encoder.encode(value));
    return [...new Uint8Array(signature)]
      .map((byte) => HEX[byte])
      .join("");
  }

  const { createHmac } = await import("node:crypto");
  return createHmac("sha256", secret).update(value).digest("hex");
}

/**
 * Build the URL the browser is redirected to. The service verifies
 * `HMAC-SHA256(secret, "${id}.${exp}")` before touching yt-dlp, so the public
 * downloader cannot be used as an open relay.
 */
export async function createRemoteDownloadUrl(
  config: DownloadConfig,
  youtubeId: string,
  now = Date.now(),
): Promise<string> {
  if (config.mode !== "remote" || !config.serviceUrl) {
    throw new DownloadError(
      "not_configured",
      "No downloader service is configured on this host.",
    );
  }

  const url = new URL(`${config.serviceUrl}/download/${youtubeId}`);
  if (config.signingSecret) {
    const exp = Math.floor(now / 1000) + SIGNED_URL_TTL_SECONDS;
    url.searchParams.set("exp", String(exp));
    url.searchParams.set(
      "sig",
      await hmacHex(config.signingSecret, `${youtubeId}.${exp}`),
    );
  }
  return url.toString();
}

export type DownloaderHealth =
  | { ok: true; version?: string }
  | { ok: false; status?: number; message: string };

/** Fast probe used by ops checks and the click-time warm-up. */
export async function probeDownloader(
  config: DownloadConfig,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = config.healthTimeoutMs,
): Promise<DownloaderHealth> {
  if (config.mode !== "remote" || !config.serviceUrl) {
    return { ok: false, message: "No downloader service is configured." };
  }

  try {
    const response = await fetchImpl(`${config.serviceUrl}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as
        | { error?: { message?: string } | string; message?: string }
        | null;
      const message =
        (typeof body?.error === "string" ? body.error : body?.error?.message) ||
        body?.message ||
        `Downloader returned HTTP ${response.status}.`;
      return { ok: false, status: response.status, message };
    }

    // A sleeping host can answer with an HTML loading page and status 200.
    // Only our JSON contract counts as healthy; otherwise the probe would
    // warm nothing and the iframe would land on that page.
    const body = (await response.json().catch(() => null)) as {
      ok?: boolean;
      ytDlp?: string;
    } | null;
    if (!body || body.ok !== true) {
      return {
        ok: false,
        status: response.status,
        message: "Downloader health check returned an unexpected response.",
      };
    }
    return {
      ok: true,
      version: typeof body.ytDlp === "string" ? body.ytDlp : undefined,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? `Downloader is unreachable: ${error.message}`
          : "Downloader is unreachable.",
    };
  }
}

const WARM_ATTEMPT_MS = 20_000;
const WARM_RETRY_MS = 1_500;
// 4xx (except busy) means the service is awake and answering; retrying will
// not help. 5xx and network errors can be a free host still spinning up.
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/**
 * Wait for a sleeping free host to answer `/health`, retrying briefly.
 *
 * The download route calls this before redirecting so the iframe never lands
 * on Render's "spinning up" page. A warm service adds one fast request; a
 * cold one adds the wait, which the button already labels "Still preparing…".
 */
export async function warmDownloader(
  config: DownloadConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<DownloaderHealth> {
  if (config.mode !== "remote" || !config.serviceUrl) {
    return { ok: false, message: "No downloader service is configured." };
  }

  const deadline = Date.now() + config.warmTimeoutMs;
  let last: DownloaderHealth = {
    ok: false,
    message: "Downloader is unreachable.",
  };

  while (true) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;

    last = await probeDownloader(
      config,
      fetchImpl,
      Math.min(WARM_ATTEMPT_MS, remaining),
    );
    if (last.ok) return last;
    if (last.status !== undefined && !RETRYABLE_STATUS.has(last.status)) {
      return last;
    }

    const left = deadline - Date.now();
    if (left <= 0) break;
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(WARM_RETRY_MS, left)),
    );
  }

  return last;
}
