/**
 * Free, key-less media search for the article editor.
 *
 * Openverse is the primary index: one query covers Flickr, Wikimedia and other
 * CC sources, and it can filter to reusable licences and GIF files. Wikimedia
 * Commons is the fallback when Openverse is throttled or empty, because the
 * encyclopaedia API has no key and is already used by the cover picker.
 *
 * GIPHY is deliberately not proxied here: its API terms require client-side
 * calls and forbid caching/proxying. The picker therefore ships with licensed
 * GIFs from Openverse/Wikimedia instead of an unconfigured GIPHY key.
 */

export type MediaSearchKind = "photo" | "gif";

export type MediaSearchProvider = "openverse" | "wikimedia" | "giphy";

export type MediaSearchItem = {
  id: string;
  provider: MediaSearchProvider;
  kind: MediaSearchKind;
  title: string;
  alt: string;
  /** Full-size direct image URL inserted into the article. */
  url: string;
  /** Smaller URL for the picker grid. */
  thumbUrl: string;
  creator: string;
  license: string;
  licenseUrl?: string;
  landingUrl?: string;
  width?: number;
  height?: number;
  /** Short caption credit, already capped for the Markdown title attribute. */
  credit: string;
};

export type MediaSearchResult = {
  items: MediaSearchItem[];
  provider: MediaSearchProvider;
  query: string;
  kind: MediaSearchKind;
};

const PROVIDER_LABEL: Record<MediaSearchProvider, string> = {
  openverse: "Openverse",
  wikimedia: "Wikimedia Commons",
  giphy: "GIPHY",
};

const BOT_UA =
  "BlackStudyBot/1.0 (editorial image search; contact: editorial@blackstudy.in)";

const MAX_RESULTS = 24;

export function normalizeSearchQuery(raw: string): string {
  return raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

/** Accepts only credential-free https URLs; upgrades plain http to https. */
export function safeMediaUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.username || parsed.password) return null;
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    parsed.protocol = "https:";
    return parsed.toString();
  } catch {
    return null;
  }
}

function text(value: unknown, max = 160): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function stripHtml(value: unknown): string {
  if (typeof value !== "string") return "";
  return text(
    value
      .replace(/<[^>]*>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">"),
    120,
  );
}

export function buildCredit(
  provider: MediaSearchProvider,
  kind: MediaSearchKind,
  creator: string,
  license: string,
): string {
  const label = kind === "gif" ? "GIF" : "Image";
  // Truncate the creator first so a long username can never push the licence
  // and provider (the legally important parts) out of the caption.
  const cleanCreator = creator.replace(/\s+/g, " ").trim().slice(0, 90);
  const parts = [
    cleanCreator && `${label}: ${cleanCreator}`,
    license.slice(0, 40),
    PROVIDER_LABEL[provider],
  ];
  return parts.filter(Boolean).join(" · ").slice(0, 190);
}

type OpenverseImage = {
  id?: unknown;
  title?: unknown;
  url?: unknown;
  thumbnail?: unknown;
  creator?: unknown;
  license?: unknown;
  license_version?: unknown;
  license_url?: unknown;
  foreign_landing_url?: unknown;
  source?: unknown;
  width?: unknown;
  height?: unknown;
  filetype?: unknown;
};

/**
 * Maps the Openverse `/v1/images/` payload into picker items. Exported so the
 * mapping can be unit-tested without network access.
 */
export function mapOpenverseResults(payload: unknown, kind: MediaSearchKind): MediaSearchItem[] {
  const results =
    payload && typeof payload === "object" && Array.isArray((payload as { results?: unknown }).results)
      ? ((payload as { results: unknown[] }).results as OpenverseImage[])
      : [];
  const items: MediaSearchItem[] = [];
  const seen = new Set<string>();

  for (const raw of results) {
    const url = safeMediaUrl(raw.url);
    if (!url || seen.has(url)) continue;
    const thumbUrl = safeMediaUrl(raw.thumbnail) ?? url;
    const creator = stripHtml(raw.creator);
    const license = text(raw.license, 40).toUpperCase();
    const licenseVersion = text(raw.license_version, 20);
    const licenseLabel = license
      ? licenseVersion
        ? `${license} ${licenseVersion}`
        : license
      : "Open licence";
    const title = stripHtml(raw.title);
    const provider: MediaSearchProvider = "openverse";
    seen.add(url);
    items.push({
      id: `openverse:${text(raw.id, 80) || url}`,
      provider,
      kind,
      title,
      alt: title || (kind === "gif" ? "GIF result" : "Image result"),
      url,
      thumbUrl,
      creator,
      license: licenseLabel,
      licenseUrl: safeMediaUrl(raw.license_url) ?? undefined,
      landingUrl: safeMediaUrl(raw.foreign_landing_url) ?? undefined,
      width: Number(raw.width) > 0 ? Number(raw.width) : undefined,
      height: Number(raw.height) > 0 ? Number(raw.height) : undefined,
      credit: buildCredit(provider, kind, creator, licenseLabel),
    });
    if (items.length >= MAX_RESULTS) break;
  }
  return items;
}

type CommonsPage = {
  pageid?: unknown;
  title?: unknown;
  imageinfo?: Array<{
    thumburl?: unknown;
    url?: unknown;
    descriptionurl?: unknown;
    mime?: unknown;
    width?: unknown;
    height?: unknown;
    extmetadata?: Record<string, { value?: unknown }>;
  }>;
};

/**
 * Maps a Commons `generator=search` + `prop=imageinfo` response. Exported for
 * tests; the route only calls it when Openverse fails or returns nothing.
 */
export function mapCommonsResults(payload: unknown, kind: MediaSearchKind): MediaSearchItem[] {
  const pages =
    payload &&
    typeof payload === "object" &&
    (payload as { query?: { pages?: unknown } }).query?.pages &&
    typeof (payload as { query: { pages: unknown } }).query.pages === "object"
      ? Object.values(
          (payload as { query: { pages: Record<string, CommonsPage> } }).query.pages,
        )
      : [];
  const items: MediaSearchItem[] = [];
  const seen = new Set<string>();

  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info) continue;
    const url = safeMediaUrl(info.url);
    const thumbUrl = safeMediaUrl(info.thumburl) ?? url;
    if (!url || !thumbUrl || seen.has(url)) continue;
    const meta = info.extmetadata ?? {};
    const creator = stripHtml(meta.Artist?.value) || "Wikimedia contributor";
    const license = stripHtml(meta.LicenseShortName?.value) || "Open licence";
    const title = stripHtml(page.title).replace(/^File:\s*/i, "");
    const provider: MediaSearchProvider = "wikimedia";
    seen.add(url);
    items.push({
      id: `wikimedia:${text(page.pageid, 40) || url}`,
      provider,
      kind,
      title,
      alt: title || (kind === "gif" ? "GIF result" : "Image result"),
      // Commons thumbnails of animated GIFs are static PNG frames, so the GIF
      // tab must insert the original animated file; photos keep the 1280 px
      // thumbnail to stay light.
      url: kind === "gif" ? url : thumbUrl,
      thumbUrl,
      creator,
      license,
      landingUrl: safeMediaUrl(info.descriptionurl) ?? undefined,
      width: Number(info.width) > 0 ? Number(info.width) : undefined,
      height: Number(info.height) > 0 ? Number(info.height) : undefined,
      credit: buildCredit(provider, kind, creator, license),
    });
    if (items.length >= MAX_RESULTS) break;
  }
  return items;
}

async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    signal,
    headers: { "User-Agent": BOT_UA, Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Upstream search failed (${response.status}).`);
  }
  return response.json();
}

export async function searchOpenverse(
  query: string,
  kind: MediaSearchKind,
  signal: AbortSignal,
): Promise<MediaSearchItem[]> {
  const params = new URLSearchParams({
    q: query,
    page_size: String(MAX_RESULTS),
    // Only licences that allow reuse and modification, so an article can stay
    // up without a per-image legal review.
    license_type: "commercial,modification",
  });
  if (kind === "gif") params.set("extension", "gif");
  const payload = await fetchJson(`https://api.openverse.org/v1/images/?${params}`, signal);
  return mapOpenverseResults(payload, kind);
}

export async function searchCommons(
  query: string,
  kind: MediaSearchKind,
  signal: AbortSignal,
): Promise<MediaSearchItem[]> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrsearch: kind === "gif" ? `${query} filemime:image/gif` : `${query} filetype:bitmap`,
    gsrnamespace: "6",
    gsrlimit: String(MAX_RESULTS),
    prop: "imageinfo",
    iiprop: "url|extmetadata|mime|size",
    iiurlwidth: "1280",
  });
  const payload = await fetchJson(`https://commons.wikimedia.org/w/api.php?${params}`, signal);
  return mapCommonsResults(payload, kind);
}

/**
 * Openverse first, Commons as a safety net. Throws only when both providers
 * fail, so the route can return one actionable error to the picker.
 */
export async function searchMedia(
  rawQuery: string,
  kind: MediaSearchKind,
  signal: AbortSignal,
): Promise<MediaSearchResult> {
  const query = normalizeSearchQuery(rawQuery);
  if (query.length < 2) {
    return { items: [], provider: "openverse", query, kind };
  }

  try {
    const items = await searchOpenverse(query, kind, signal);
    if (items.length > 0) return { items, provider: "openverse", query, kind };
  } catch {
    // Fall through to Commons; a single provider outage should not break the
    // picker.
  }

  const items = await searchCommons(query, kind, signal);
  return { items, provider: "wikimedia", query, kind };
}
