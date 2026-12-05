/**
 * Third-party downloader links.
 *
 * Our own yt-dlp service cannot work from a datacenter IP: YouTube asks every
 * player client to sign in. The site therefore sends the student to a service
 * that already handles that traffic. These are plain links, not an API — the
 * other site owns the download and can change or disappear without notice.
 *
 * y2mate is kept here because it is the service the user asked for, but
 * y2mate.com (and the .nu/.is mirrors) timed out from an Indian ISP during
 * testing, so it is **not** in the default list. Enable it explicitly with
 * VIDEO_DOWNLOAD_EXTERNAL_PROVIDERS=y2mate if it starts working again.
 */
export type ExternalProviderId = "ssyoutube" | "genyt" | "y2mate";

export type ExternalProvider = {
  label: string;
  hint: string;
  build: (youtubeId: string) => string;
};

export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export function isYouTubeId(value: string): boolean {
  return typeof value === "string" && YOUTUBE_ID.test(value);
}

export const EXTERNAL_PROVIDERS: Record<
  ExternalProviderId,
  ExternalProvider
> = {
  // The userscript replaces youtube.com with sosyoutube.com; that redirects to
  // this convert page. Linking the final URL saves a hop and keeps the id.
  ssyoutube: {
    label: "SSYouTube",
    hint: "MP4 download page",
    build: (id) => `https://ssyoutube.is/convert/?videoId=${encodeURIComponent(id)}`,
  },
  // Same target as the userscript's "HD" button.
  genyt: {
    label: "GENYT",
    hint: "May ask you to verify",
    build: (id) => `https://video.genyt.net/${encodeURIComponent(id)}#download`,
  },
  y2mate: {
    label: "y2mate",
    hint: "May be blocked on some ISPs",
    build: (id) => `https://www.y2mate.com/youtube/${encodeURIComponent(id)}`,
  },
};

export const DEFAULT_EXTERNAL_PROVIDERS: ExternalProviderId[] = [
  "ssyoutube",
  "genyt",
];

export function isExternalProviderId(
  value: string,
): value is ExternalProviderId {
  return Object.prototype.hasOwnProperty.call(EXTERNAL_PROVIDERS, value);
}

/**
 * Comma-separated env value, e.g. `ssyoutube,genyt`. Unknown names are dropped.
 * An empty or fully invalid value falls back to the default pair rather than
 * rendering an empty menu.
 */
export function parseExternalProviders(
  raw: string | undefined,
): ExternalProviderId[] {
  if (!raw?.trim()) return DEFAULT_EXTERNAL_PROVIDERS;

  const seen = new Set<ExternalProviderId>();
  for (const part of raw.split(",")) {
    const id = part.trim().toLowerCase();
    if (isExternalProviderId(id)) seen.add(id);
  }

  return seen.size > 0 ? [...seen] : DEFAULT_EXTERNAL_PROVIDERS;
}
