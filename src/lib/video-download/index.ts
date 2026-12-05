import { readDownloadConfig, type DownloadEnv } from "./config";
import { isYouTubeId } from "./external";
import { canUseLocalDownloader } from "./local";
import { buildExternalTarget, type DownloadTarget } from "./target";

export * from "./config";
export * from "./errors";
export * from "./external";
export type { DownloadTarget } from "./target";
export {
  createRemoteDownloadUrl,
  probeDownloader,
  warmDownloader,
} from "./remote";
export type { DownloaderHealth } from "./remote";
export {
  buildYtDlpArgs,
  canUseLocalDownloader,
  classifyYtDlpFailure,
  localYtDlpVersion,
  serveLocalDownload,
} from "./local";

let localCache: boolean | null = null;

/**
 * What the card should render for one video: zero or more external links, or
 * one self-hosted API route. Pages call this instead of branching on env vars.
 */
export async function getDownloadTargets(
  env: DownloadEnv = process.env,
  youtubeId: string,
): Promise<DownloadTarget[]> {
  if (!isYouTubeId(youtubeId)) return [];

  const config = readDownloadConfig(env);
  if (config.provider === "external") {
    return config.externalProviders.map((id) =>
      buildExternalTarget(id, youtubeId),
    );
  }

  if (!(await canDownloadVideos(env))) return [];
  return [
    {
      id: "self",
      label: "Download video",
      href: `/api/videos/${youtubeId}/download`,
      external: false,
    },
  ];
}

/**
 * Page-level capability check.
 *
 * Remote mode trusts a valid `VIDEO_DOWNLOAD_URL`. Probing `/health` during
 * page render looks safer, but a free host sleeps and takes tens of seconds to
 * cold-start — exactly when the page would hide the button the user needs. A
 * failed click is handled by the button: it shows "Try again" and a
 * "Watch on YouTube" link instead of a dead control.
 *
 * Local mode still probes `yt-dlp --version` once: without the binary the
 * in-process route cannot work at all.
 */
export async function canDownloadVideos(
  env: DownloadEnv = process.env,
): Promise<boolean> {
  const config = readDownloadConfig(env);

  if (config.provider === "external") {
    return config.externalProviders.length > 0;
  }

  if (config.mode === "remote" && config.serviceUrl) return true;

  if (config.mode === "local") {
    if (localCache !== null) return localCache;
    localCache = await canUseLocalDownloader(config);
    return localCache;
  }

  return false;
}

/** Tests and local tooling only. */
export function resetDownloadCaches(): void {
  localCache = null;
}
