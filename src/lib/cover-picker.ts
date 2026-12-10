/**
 * Free-image cover picker, shared by the local pipeline (`scripts/tanya-article.mjs`)
 * and the internal Worker route (`/api/internal/cover`).
 *
 * It has to run in both places with one `GEMINI_API_KEY`: Cloudflare Workers have
 * no Python and no filesystem, so the vault's Python image skills cannot be used
 * here. Everything below is `fetch` + `btoa`, nothing else.
 */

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
};

export type CoverContext = {
  topic: string;
  promise?: string;
  audience?: string;
};

export type CoverVerdict = {
  relevant: boolean;
  score: number;
  reason: string;
  alt: string;
  totalTokens?: number;
};

/**
 * One Gemini vision call, reported to an optional observer. The production route
 * uses it for PostHog AI Observability; the local script passes nothing.
 */
export type CoverGeneration = {
  model: string;
  input: Array<{ role: "system" | "user"; content: string }>;
  output: string | null;
  inputTokens?: number;
  outputTokens?: number;
  latencySeconds: number;
  httpStatus: number | null;
  error: string | null;
};

function emitGeneration(
  observer: ((generation: CoverGeneration) => void) | undefined,
  generation: CoverGeneration,
): void {
  try {
    observer?.(generation);
  } catch {
    /* an observer must never break the cover pick */
  }
}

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

/**
 * Commons search, filtered to licences we can publish and files whose titles
 * share a word with the query. A perfectly licensed photo of the wrong thing is
 * not a candidate.
 */
export async function searchCommons(query: string): Promise<CoverCandidate[]> {
  const url =
    "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=12" +
    `&gsrsearch=${encodeURIComponent(query)}&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1280&format=json`;
  const response = await fetch(url, {
    headers: { "user-agent": BOT_UA },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Commons HTTP ${response.status}`);

  const json = (await response.json()) as {
    query?: { pages?: Record<string, unknown> };
  };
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

    const rawThumb = hasThumb ? info.thumburl : info.url;
    let cleanUrl = rawThumb ?? info.url;
    try {
      const parsed = new URL(cleanUrl);
      for (const key of [...parsed.searchParams.keys()]) {
        if (key.startsWith("utm_")) parsed.searchParams.delete(key);
      }
      cleanUrl = parsed.toString();
    } catch {
      /* keep the original URL */
    }

    candidates.push({
      title: page.title,
      url: cleanUrl,
      licence,
      artist: artist || "Wikimedia Commons contributor",
      width: info.thumbwidth ?? info.width ?? 0,
      height: info.thumbheight ?? info.height ?? 0,
      page: info.descriptionurl ?? "",
      score: titleHits * 2 + exact + free + landscape,
      titleHits,
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.filter((candidate) => candidate.titleHits > 0);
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
      if (!/^image\/(jpeg|png|webp)$/.test(mime)) {
        throw new Error(`unsupported image type ${mime || "unknown"}`);
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length > 4_000_000) throw new Error(`image too large (${bytes.length} bytes)`);
      return { mimeType: mime, data: toBase64(bytes) };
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
  options: {
    apiKey: string;
    model?: string;
    timeoutMs?: number;
    onGeneration?: (generation: CoverGeneration) => void;
  },
): Promise<CoverVerdict> {
  const model = options.model ?? "gemini-3.5-flash-lite";
  const image = await fetchImageInlineData(candidate.url);

  const promptText = `Article topic: ${context.topic}
Promise: ${context.promise ?? ""}
Audience: ${context.audience ?? ""}
Candidate title: ${candidate.title}
Licence: ${candidate.licence}

Score 0-10:
- relevance to the specific promise (0-6)
- works as a wide cover without essential text being cropped (0-2)
- editorial neutrality: no app UI, no ad, no dominant third-party logo (0-2)

Hard rule: if the image is an app screenshot, an advertisement, a branded product shot, a portrait, or notes/papers about a subject unrelated to studying, revision, memory or time, set relevant=false even if the score is high. relevant=true only when score >= 6 and the hard rule passes. alt is a plain description of what is actually visible, <= 125 chars. Return JSON only.`;

  const body = {
    systemInstruction: { parts: [{ text: COVER_SYSTEM_PROMPT }] },
    contents: [
      {
        role: "user",
        parts: [
          {
            text: promptText,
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

  // The image bytes stay out of the observer payload; the prompt text is enough.
  const observedInput: CoverGeneration["input"] = [
    { role: "system", content: COVER_SYSTEM_PROMPT },
    { role: "user", content: `${promptText}\n[image: ${candidate.url}]` },
  ];
  const startedAt = Date.now();
  const elapsed = () => (Date.now() - startedAt) / 1000;

  let response: Response;
  try {
    response = await fetch(`${GEMINI_BASE}/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": options.apiKey, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
    });
  } catch (error) {
    emitGeneration(options.onGeneration, {
      model,
      input: observedInput,
      output: null,
      latencySeconds: elapsed(),
      httpStatus: null,
      error: error instanceof Error ? error.message : "Gemini request failed",
    });
    throw error;
  }
  const text = await response.text();
  if (!response.ok) {
    emitGeneration(options.onGeneration, {
      model,
      input: observedInput,
      output: null,
      latencySeconds: elapsed(),
      httpStatus: response.status,
      error: text.slice(0, 200),
    });
    throw new Error(`Gemini cover ${response.status}: ${text.slice(0, 200)}`);
  }

  const json = JSON.parse(text) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      finishReason?: string;
    }>;
    usageMetadata?: {
      totalTokenCount?: number;
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      thoughtsTokenCount?: number;
    };
  };
  const raw = (json.candidates?.[0]?.content?.parts ?? [])
    .filter((part) => part.thought !== true)
    .map((part) => part.text)
    .filter(Boolean)
    .join("");

  emitGeneration(options.onGeneration, {
    model,
    input: observedInput,
    output: raw,
    inputTokens: json.usageMetadata?.promptTokenCount,
    outputTokens:
      json.usageMetadata?.candidatesTokenCount === undefined
        ? undefined
        : json.usageMetadata.candidatesTokenCount + (json.usageMetadata.thoughtsTokenCount ?? 0),
    latencySeconds: elapsed(),
    httpStatus: response.status,
    error: null,
  });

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

/** The typographic fallback. Cheap, on-brand, and never a stock photo of the wrong thing. */
export function buildOgCover(context: CoverContext): ResolvedCover {
  return {
    url: `/api/og?title=${encodeURIComponent(context.topic)}&subtitle=${encodeURIComponent(
      context.promise ?? "",
    )}&eyebrow=TANYA%20STUDIES`,
    credit: null,
    source: "og",
    alt: null,
  };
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
  onGeneration?: (candidate: CoverCandidate, generation: CoverGeneration) => void;
  onScored?: (candidate: CoverCandidate, verdict: CoverVerdict) => void;
}): Promise<ResolvedCover> {
  const limit = input.maxCandidates ?? 4;
  const candidates: CoverCandidate[] = [];

  for (const query of input.queries.filter(Boolean)) {
    const found = await searchCommons(query);
    for (const candidate of found.slice(0, limit)) {
      if (!candidates.some((item) => item.page === candidate.page)) candidates.push(candidate);
    }
    if (candidates.length >= limit) break;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  const shortlist = candidates.slice(0, limit);
  const scored: Array<CoverCandidate & CoverVerdict> = [];
  for (const candidate of shortlist) {
    try {
      const verdict = await scoreCoverCandidate(candidate, input.context, {
        apiKey: input.apiKey,
        model: input.model,
        onGeneration: input.onGeneration
          ? (generation) => input.onGeneration?.(candidate, generation)
          : undefined,
      });
      input.onScored?.(candidate, verdict);
      scored.push({ ...candidate, ...verdict });
    } catch {
      /* one bad candidate should not sink the cover */
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const pick = scored.find((item) => item.relevant && item.score >= 6);
  if (!pick) return buildOgCover(input.context);

  return {
    url: pick.url,
    credit: `${pick.licence}, via Wikimedia Commons`,
    source: "commons",
    alt: pick.alt || pick.title.replace(/^File:/, "").replace(/\.[a-z]+$/i, ""),
    page: pick.page,
  };
}
