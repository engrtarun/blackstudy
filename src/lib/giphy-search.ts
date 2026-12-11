/**
 * Client-side GIPHY search for the article editor's GIF tab.
 *
 * GIPHY's API terms require the calls to originate in the browser and forbid
 * proxying or caching the responses, so this module only ever runs inside the
 * picker (a client component) and reads the public beta key from the
 * NEXT_PUBLIC_ build variable. Without a key every call is a no-op and the
 * picker falls back to the Openverse/Wikimedia route it already had.
 *
 * Slow-loading GIFs are avoided by splitting renditions: the grid shows the
 * small `fixed_width` preview while the article inserts `downsized_medium`,
 * which stays a few hundred KB even for long clips.
 */

import { buildCredit, type MediaSearchItem } from "@/lib/media-search";

const GIPHY_ENDPOINT = "https://api.giphy.com/v1/gifs";

const LIMIT = 24;

export function giphyConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_GIPHY_API_KEY?.trim());
}

type GiphyImage = { url?: string; width?: string; height?: string };

type GiphyGif = {
  id?: unknown;
  title?: unknown;
  username?: unknown;
  url?: unknown;
  alt_text?: unknown;
  images?: {
    fixed_width?: GiphyImage;
    fixed_width_small?: GiphyImage;
    preview_gif?: GiphyImage;
    downsized_medium?: GiphyImage;
  };
};

function text(value: unknown, max = 120): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    parsed.protocol = "https:";
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Maps a GIPHY `data` payload into picker items. Exported so the mapping can
 * be unit-tested without network access.
 */
export function mapGiphyResults(payload: unknown): MediaSearchItem[] {
  const results =
    payload && typeof payload === "object" && Array.isArray((payload as { data?: unknown }).data)
      ? ((payload as { data: unknown[] }).data as GiphyGif[])
      : [];
  const items: MediaSearchItem[] = [];
  const seen = new Set<string>();

  for (const gif of results) {
    const images = gif.images;
    if (!images) continue;
    const url =
      httpsUrl(images.downsized_medium?.url) ??
      httpsUrl(images.preview_gif?.url) ??
      httpsUrl(images.fixed_width?.url);
    if (!url || seen.has(url)) continue;
    const thumbUrl =
      httpsUrl(images.fixed_width?.url) ??
      httpsUrl(images.fixed_width_small?.url) ??
      httpsUrl(images.preview_gif?.url) ??
      url;
    const id = text(gif.id, 40);
    if (!id) continue;
    const creator = text(gif.username, 60) || "GIPHY";
    const title = text(gif.title, 120);
    const alt = text(gif.alt_text, 120) || title || "GIF";
    const license = "GIPHY content";
    seen.add(url);
    items.push({
      id: `giphy:${id}`,
      provider: "giphy",
      kind: "gif",
      title,
      alt,
      url,
      thumbUrl,
      creator,
      license,
      landingUrl: httpsUrl(gif.url) ?? undefined,
      width: Number(images.downsized_medium?.width) > 0 ? Number(images.downsized_medium?.width) : undefined,
      height: Number(images.downsized_medium?.height) > 0 ? Number(images.downsized_medium?.height) : undefined,
      credit: buildCredit("giphy", "gif", creator, license),
    });
    if (items.length >= LIMIT) break;
  }
  return items;
}

/**
 * Trending on an empty/short query, search otherwise — the Gboard behaviour
 * the picker is aiming for: opening the GIF tab always shows something.
 */
export async function searchGiphy(query: string, signal: AbortSignal): Promise<MediaSearchItem[]> {
  const key = process.env.NEXT_PUBLIC_GIPHY_API_KEY?.trim();
  if (!key) return [];

  const trimmed = query.trim().slice(0, 60);
  const endpoint = trimmed.length >= 2 ? "search" : "trending";
  const params = new URLSearchParams({
    api_key: key,
    limit: String(LIMIT),
    // "g" keeps results safe for a study site shared by school students.
    rating: "g",
    fmt: "json",
  });
  if (endpoint === "search") params.set("q", trimmed);

  const response = await fetch(`${GIPHY_ENDPOINT}/${endpoint}?${params}`, {
    signal,
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`GIF search failed (${response.status}). Try again.`);
  }
  const payload: unknown = await response.json();
  return mapGiphyResults(payload);
}
