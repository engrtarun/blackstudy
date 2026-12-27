/**
 * Free-image cover picker, shared by the local pipeline (`scripts/tanya-article.mjs`,
 * `scripts/daily-article.mjs`) and the internal Worker route (`/api/internal/cover`).
 *
 * It has to run in both places with one `GEMINI_API_KEY`: Cloudflare Workers have
 * no Python and no filesystem, so the vault's Python image skills cannot be used
 * here. Everything below is `fetch` + `btoa`, nothing else.
 *
 * Sources:
 * - Wikimedia Commons search (primary). CirrusSearch sheds load with HTTP 200
 *   + `cirrussearch-too-busy-error`, which used to look like "0 candidates" and
 *   pushed almost every article onto the same fallback card. We retry with
 *   backoff before giving up.
 * - Openverse (fallback when Commons is busy). Best-effort: its anonymous rate
 *   limit is shared per IP, so it is only asked when Commons returned nothing.
 * - Deterministic `/api/og` card with a per-article accent colour as the last
 *   resort, so a cover is still mandatory and visually distinct.
 */

import { accentForSeed, ogAccentForUrl } from "./cover-accent";

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
const LICENCE_ALLOW = /^(cc0|public domain|cc by|cc by-sa)/i;
const BOT_UA =
  "BlackStudyBot/1.0 (editorial image check; contact: editorial@blackstudy.in)";

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  ldquo: "“",
  rdquo: "”",
  times: "×",
  copy: "©",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
    if (code[0] === "#") {
      const point =
        code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(point) ? String.fromCodePoint(point) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

export type CoverCandidate = {
  title: string;
  url: string;
  licence: string;
  artist: string;
  width: number;
  height: number;
  page: string;
  score: number;
  titleHits: number;
  /** Human label used in the credit line, e.g. "Wikimedia Commons". */
  provider: string;
  providerKey: "commons" | "openverse";
};

export type CoverContext = {
  topic: string;
  promise?: string;
  audience?: string;
  eyebrow?: string;
};

export type CoverVerdict = {
  relevant: boolean;
  score: number;
  reason: string;
  alt: string;
  totalTokens?: number;
};

export type ResolvedCover =
  | {
      url: string;
      credit: string;
      source: "commons";
      alt: string;
      page: string;
    }
  | {
      url: string;
      credit: null;
      source: "og";
      alt: null;
    };

function cleanUrl(raw: string): string {
  try {
    const parsed = new URL(raw);
    for (const key of [...parsed.searchParams.keys()]) {
      if (key.startsWith("utm_")) parsed.searchParams.delete(key);
    }
    return parsed.toString();
  } catch {
    return raw;
  }
}

/**
 * Ask Wikimedia for a 1280px copy instead of the original when possible (a
 * 7000px original is tens of megabytes and the vision call rejects >4MB).
 */
export function wikimediaThumbUrl(raw: string, width = 1280): string {
  const cleaned = cleanUrl(raw);
  try {
    const parsed = new URL(cleaned);
    if (!/^(upload|thumb)\.wikimedia\.org$/.test(parsed.hostname)) return cleaned;
    const segments = parsed.pathname.split("/").filter(Boolean);
    // wikipedia/commons/<a>/<ab>/<Name>  ->  wikipedia/commons/thumb/<a>/<ab>/<Name>/1280px-<Name>
    if (segments[0] === "wikipedia" && segments[2] !== "thumb" && segments.length >= 5) {
      const name = segments[segments.length - 1];
      if (/\.svg$/i.test(name)) return cleaned;
      const project = segments.slice(0, 2).join("/");
      const rest = segments.slice(2).join("/");
      parsed.pathname = `/${project}/thumb/${rest}/${width}px-${name}`;
      return parsed.toString();
    }
    return cleaned;
  } catch {
    return cleaned;
  }
}

async function fetchCommonsJson(query: string): Promise<{
  query?: { pages?: Record<string, unknown> };
  error?: { code?: string };
}> {
  const url =
    "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=12" +
    `&gsrsearch=${encodeURIComponent(query)}&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1280&format=json`;
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": BOT_UA, accept: "application/json" },
        signal: AbortSignal.timeout(30_000),
      });
      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`Commons HTTP ${response.status}`);
      } else if (!response.ok) {
        throw new Error(`Commons HTTP ${response.status}`);
      } else {
        const json = (await response.json()) as {
          query?: { pages?: Record<string, unknown> };
          error?: { code?: string };
        };
        // CirrusSearch reports load-shedding inside a 200. Wait and retry;
        // the same query usually succeeds a second later.
        if (json.error?.code === "cirrussearch-too-busy-error") {
          lastError = new Error("Commons search is busy");
        } else if (json.error) {
          throw new Error(`Commons error ${json.error.code ?? "unknown"}`);
        } else {
          return json;
        }
      }
    } catch (error) {
      lastError = error;
      // A 4xx other than 429 will not get better by retrying.
      const message = String((error as Error | null)?.message ?? "");
      if (/Commons HTTP 4\d\d/.test(message) && !/429/.test(message)) break;
    }
    if (attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 900 * 2 ** attempt));
    }
  }
  console.warn(`[cover-picker] Commons search gave up for "${query}": ${String(lastError)}`);
  return {};
}

/**
 * Commons search, filtered to licences we can publish and files whose titles
 * share a word with the query. A perfectly licensed photo of the wrong thing is
 * not a candidate.
 */
export async function searchCommons(query: string): Promise<CoverCandidate[]> {
  const json = await fetchCommonsJson(query);
  const pages = Object.values(json.query?.pages ?? {});
  const candidates: CoverCandidate[] = [];
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((term) => term.length > 2);

  for (const raw of pages) {
    const page = raw as {
      title?: string;
      imageinfo?: Array<{
        url?: string;
        thumburl?: string;
        descriptionurl?: string;
        mime?: string;
        width?: number;
        height?: number;
        thumbwidth?: number;
        thumbheight?: number;
        extmetadata?: {
          LicenseShortName?: { value?: string };
          Artist?: { value?: string };
        };
      }>;
    };
    const info = page.imageinfo?.[0];
    if (!info?.url || !page.title) continue;

    const licence = info.extmetadata?.LicenseShortName?.value ?? "";
    const mime = info.mime ?? "";
    const hasThumb = Boolean(info.thumburl);
    const mimeOk =
      /^image\/(jpeg|png|webp)$/.test(mime) || (mime === "image/svg+xml" && hasThumb);
    if (!LICENCE_ALLOW.test(licence)) continue;
    if (!mimeOk) continue;
    if ((info.width ?? 0) < 700) continue;

    const title = page.title.toLowerCase();
    const titleHits = terms.filter((term) => title.includes(term)).length;
    const exact = terms.length > 1 && terms.every((term) => title.includes(term)) ? 3 : 0;
    const free = /^(cc0|public domain)/i.test(licence) ? 1 : 0;
    const landscape = (info.width ?? 0) > (info.height ?? 0) ? 1 : 0;

    const artist = decodeEntities(
      (info.extmetadata?.Artist?.value ?? "").replace(/<[^>]+>/g, ""),
    ).trim();

    // MediaWiki started appending utm_* tracking params to imageinfo thumb
    // URLs; strip them so stored covers stay clean canonical links.
    const rawThumb = hasThumb ? info.thumburl : info.url;
    const clean = cleanUrl(rawThumb ?? info.url);

    candidates.push({
      title: page.title,
      url: clean,
      licence,
      artist: artist || "Wikimedia Commons contributor",
      width: info.thumbwidth ?? info.width ?? 0,
      height: info.thumbheight ?? info.height ?? 0,
      page: info.descriptionurl ?? "",
      score: titleHits * 2 + exact + free + landscape,
      titleHits,
      provider: "Wikimedia Commons",
      providerKey: "commons",
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.filter((candidate) => candidate.titleHits > 0);
}

function openverseLicence(code: string, version: string): string {
  const lower = code.toLowerCase();
  if (lower === "cc0") return "CC0";
  if (lower === "pdm") return "Public domain";
  const label = lower.toUpperCase().replace("BY", "CC BY");
  return version ? `${label} ${version}` : label;
}

/**
 * Openverse fallback. Anonymous access is rate-limited per IP, so callers only
 * try this when Commons found nothing. Errors are swallowed on purpose.
 */
export async function searchOpenverse(query: string): Promise<CoverCandidate[]> {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((term) => term.length > 2);
  try {
    const url =
      "https://api.openverse.org/v1/images/?license=cc0,pdm,by,by-sa&mature=false&page_size=12" +
      `&q=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      headers: { "user-agent": BOT_UA, accept: "application/json" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) return [];
    const json = (await response.json()) as {
      results?: Array<{
        title?: string;
        url?: string;
        license?: string;
        license_version?: string;
        license_url?: string;
        creator?: string;
        foreign_landing_url?: string;
        detail_url?: string;
        provider?: string;
        source?: string;
        width?: number;
        height?: number;
        filetype?: string;
        mature?: boolean;
        tags?: Array<{ name?: string }>;
      }>;
    };
    const candidates: CoverCandidate[] = [];
    for (const item of json.results ?? []) {
      if (!item.url || item.mature) continue;
      const licence = openverseLicence(item.license ?? "", item.license_version ?? "");
      if (!LICENCE_ALLOW.test(licence)) continue;
      const filetype = (item.filetype ?? "").toLowerCase();
      if (!/^(jpg|jpeg|png|webp)$/.test(filetype)) continue;
      if ((item.width ?? 0) < 700) continue;
      const title = String(item.title ?? "");
      if (!title) continue;
      const lowerTitle = title.toLowerCase();
      const tagText = (item.tags ?? []).map((tag) => tag.name?.toLowerCase() ?? "").join(" ");
      const titleHits = terms.filter(
        (term) => lowerTitle.includes(term) || tagText.includes(term),
      ).length;
      if (titleHits === 0) continue;
      const exact =
        terms.length > 1 && terms.every((term) => lowerTitle.includes(term)) ? 3 : 0;
      const free = /^(CC0|Public domain)$/i.test(licence) ? 1 : 0;
      const landscape = (item.width ?? 0) > (item.height ?? 0) ? 1 : 0;
      const providerKey = (item.source ?? item.provider ?? "").toLowerCase();
      const providerLabel =
        providerKey === "wikimedia"
          ? "Wikimedia Commons"
          : providerKey
            ? `${providerKey.charAt(0).toUpperCase()}${providerKey.slice(1)} (Openverse)`
            : "Openverse";
      const rawUrl = cleanUrl(item.url);
      const finalUrl = /wikimedia/i.test(providerKey) ? wikimediaThumbUrl(rawUrl) : rawUrl;
      candidates.push({
        title: `File:${title}`,
        url: finalUrl,
        licence,
        artist: String(item.creator ?? "Openverse contributor").trim() || "Openverse contributor",
        width: item.width ?? 0,
        height: item.height ?? 0,
        page: item.foreign_landing_url ?? item.detail_url ?? "",
        score: titleHits * 2 + exact + free + landscape,
        titleHits,
        provider: providerLabel,
        providerKey: "openverse",
      });
    }
    candidates.sort((a, b) => b.score - a.score);
    return candidates;
  } catch {
    return [];
  }
}

/** Commons first (retried); Openverse only when Commons came back empty. */
export async function searchCoverCandidates(query: string): Promise<CoverCandidate[]> {
  const clean = query.trim();
  if (clean.length <= 2) return [];
  const commons = await searchCommons(clean);
  if (commons.length > 0) return commons;
  return searchOpenverse(clean);
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x2000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

/** Download a candidate as Gemini `inlineData`. Retries the two statuses Commons returns under load. */
export async function fetchImageInlineData(
  url: string,
): Promise<{ mimeType: string; data: string }> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          // Wikimedia asks for a descriptive agent on upload hosts. A browser UA
          // alone gets rate-limited quickly when we inspect four candidates.
          "user-agent": BOT_UA,
          accept: "image/jpeg,image/png,image/webp",
        },
        signal: AbortSignal.timeout(30_000),
      });
      if (response.status === 429 || response.status >= 500) {
        const wait = 2000 * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, wait));
        lastError = new Error(`image HTTP ${response.status}`);
        continue;
      }
      if (!response.ok) throw new Error(`image HTTP ${response.status}`);
      const mime = (response.headers.get("content-type") ?? "")
        .split(";")[0]
        .trim()
        .toLowerCase();
      const normalisedMime = mime === "image/jpg" ? "image/jpeg" : mime;
      if (!/^image\/(jpeg|png|webp)$/.test(normalisedMime)) {
        throw new Error(`unsupported image type ${mime || "unknown"}`);
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length > 4_000_000) throw new Error(`image too large (${bytes.length} bytes)`);
      return { mimeType: normalisedMime, data: toBase64(bytes) };
    } catch (error) {
      lastError = error;
      if (attempt === 3) break;
      await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
    }
  }
  throw lastError ?? new Error("image fetch failed");
}

const COVER_SYSTEM_PROMPT =
  "You judge a single candidate image for an article cover. You look at the image, not only its filename. A cover must be readable as a small card, relevant to the promise, and not misleading. A generic stock photo of a sad student is worse than a clear diagram. An app screenshot, an advertisement, a picture whose main subject is a third-party logo, a portrait, or notes about an unrelated subject is never a cover: it looks like an endorsement, dates the article, or signals the wrong topic.";

const COVER_SCHEMA = {
  type: "object",
  properties: {
    relevant: { type: "boolean" },
    score: { type: "integer" },
    reason: { type: "string" },
    alt: { type: "string" },
  },
  required: ["relevant", "score", "reason", "alt"],
};

/**
 * Ask Gemini vision whether the candidate is a usable cover. Returns the model's
 * verdict; the caller decides the threshold so the script and the route cannot
 * drift on `score >= 6`.
 */
export async function scoreCoverCandidate(
  candidate: CoverCandidate,
  context: CoverContext,
  options: { apiKey: string; model?: string; timeoutMs?: number },
): Promise<CoverVerdict> {
  if (!options.apiKey) throw new Error("GEMINI_API_KEY missing for cover vision");
  const model = options.model ?? "gemini-3.5-flash-lite";
  const image = await fetchImageInlineData(candidate.url);

  const body = {
    systemInstruction: { parts: [{ text: COVER_SYSTEM_PROMPT }] },
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Article topic: ${context.topic}
Promise: ${context.promise ?? ""}
Audience: ${context.audience ?? ""}
Candidate title: ${candidate.title}
Licence: ${candidate.licence}

Score 0-10:
- relevance to the specific promise (0-6)
- works as a wide cover without essential text being cropped (0-2)
- editorial neutrality: no app UI, no ad, no dominant third-party logo (0-2)

Hard rule: if the image is an app screenshot, an advertisement, a branded product shot, a portrait, or notes/papers about a subject unrelated to studying, revision, memory or time, set relevant=false even if the score is high. relevant=true only when score >= 6 and the hard rule passes. alt is a plain description of what is actually visible, <= 125 chars. Return JSON only.`,
          },
          { inlineData: image },
        ],
      },
    ],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 900,
      responseMimeType: "application/json",
      responseSchema: COVER_SCHEMA,
    },
  };

  const response = await fetch(`${GEMINI_BASE}/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": options.apiKey, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Gemini cover ${response.status}: ${text.slice(0, 200)}`);
  }

  const json = JSON.parse(text) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      finishReason?: string;
    }>;
    usageMetadata?: { totalTokenCount?: number };
  };
  const raw = (json.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => part.thought !== true)
    .map((part) => part.text)
    .filter(Boolean)
    .join("");

  let parsed: CoverVerdict;
  try {
    parsed = JSON.parse(raw) as CoverVerdict;
  } catch {
    throw new Error(`Gemini cover returned non-JSON (${raw.slice(0, 160)})`);
  }

  return {
    relevant: Boolean(parsed.relevant),
    score: Number(parsed.score) || 0,
    reason: String(parsed.reason ?? ""),
    alt: String(parsed.alt ?? "").slice(0, 125),
    totalTokens: json.usageMetadata?.totalTokenCount,
  };
}

/**
 * The typographic fallback. Cheap, on-brand, and never a stock photo of the
 * wrong thing. It carries its own accent colour (`color=rrggbb`) so the card
 * renderer, the DB `cover_color` and the reader skin all agree and two articles
 * never share the old lime card.
 */
export function buildOgCover(context: CoverContext): ResolvedCover {
  const color = accentForSeed(context.topic);
  const params = new URLSearchParams({
    title: context.topic,
    subtitle: context.promise ?? "",
    eyebrow: context.eyebrow ?? "TANYA STUDIES",
    color: color.slice(1),
  });
  return {
    url: `/api/og?${params.toString()}`,
    credit: null,
    source: "og",
    alt: null,
  };
}

/** Resolve the accent an OG cover URL renders with (used by the scripts). */
export function ogCoverAccent(cover: ResolvedCover): string | null {
  if (!cover.url.startsWith("/api/og")) return null;
  return ogAccentForUrl(cover.url) ?? accentForSeed(cover.url);
}

/**
 * The full pick: search, look at up to four candidates, keep the best that clears
 * the bar, otherwise fall back to the generated card.
 */
export async function pickCover(input: {
  queries: string[];
  context: CoverContext;
  apiKey: string;
  model?: string;
  maxCandidates?: number;
  onScored?: (candidate: CoverCandidate, verdict: CoverVerdict) => void;
  onSearchError?: (query: string, error: unknown) => void;
}): Promise<ResolvedCover> {
  const limit = input.maxCandidates ?? 4;
  const candidates: CoverCandidate[] = [];
  let queryIndex = 0;

  for (const query of input.queries.map((value) => value?.trim()).filter(Boolean)) {
    if (queryIndex > 0) await new Promise((resolve) => setTimeout(resolve, 500));
    queryIndex += 1;
    try {
      const found = await searchCoverCandidates(query);
      for (const candidate of found) {
        if (candidates.length >= limit) break;
        if (!candidates.some((item) => item.page === candidate.page && item.url === candidate.url)) {
          candidates.push(candidate);
        }
      }
    } catch (error) {
      input.onSearchError?.(query, error);
    }
    if (candidates.length >= limit) break;
  }

  const scored: Array<CoverCandidate & CoverVerdict> = [];
  if (input.apiKey) {
    for (const candidate of candidates.slice(0, limit)) {
      try {
        const verdict = await scoreCoverCandidate(candidate, input.context, {
          apiKey: input.apiKey,
          model: input.model,
        });
        input.onScored?.(candidate, verdict);
        scored.push({ ...candidate, ...verdict });
      } catch {
        /* one bad candidate should not sink the cover */
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const pick = scored.find((item) => item.relevant && item.score >= 6);
  if (!pick) return buildOgCover(input.context);

  return {
    url: pick.url,
    credit: `${pick.licence}, via ${pick.provider}`,
    source: "commons",
    alt: pick.alt || pick.title.replace(/^File:/, "").replace(/\.[a-z]+$/i, ""),
    page: pick.page,
  };
}
