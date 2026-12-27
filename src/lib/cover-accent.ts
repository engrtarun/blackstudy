/**
 * Per-article cover accents, shared by the writing pipeline, the
 * `/api/internal/cover` route and the `/api/og` card renderer.
 *
 * The site palette is narrow on purpose, but every article still needs its own
 * colour so a grid of cards never looks like one repeated template. Real cover
 * photos derive their colour from the image; generated `/api/og` covers and
 * greyscale photos hash to one of these readable accents instead.
 */

export const COVER_ACCENTS = [
  "#c8f169", // acid lime (brand)
  "#f0c674", // amber
  "#93cdf0", // sky
  "#f0a3b6", // rose
  "#c9adf0", // lilac
  "#8fe3c0", // mint
  "#f2a07b", // coral
  "#7fd6d0", // teal
  "#a8b8f5", // periwinkle
  "#e99ad8", // orchid
] as const;

export const DEFAULT_COVER_ACCENT = COVER_ACCENTS[0];

/** The old hardcoded `/api/og` colour. Legacy rows carry it in D1. */
export const LEGACY_OG_ACCENT = "#c8f169";

const SIX_HEX = /^#?[0-9a-f]{6}$/i;

/** FNV-1a: small, deterministic, and stable across server, browser and Bun. */
export function hashCoverSeed(seed: string): number {
  let hash = 0x811c9dc5;
  const value = String(seed ?? "");
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function isHexAccent(value: unknown): value is string {
  return typeof value === "string" && SIX_HEX.test(value.trim());
}

/** Accepts `#aabbcc` or `aabbcc` (query params) and returns `#aabbcc`. */
export function normaliseCoverAccent(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!SIX_HEX.test(trimmed)) return null;
  return `#${trimmed.replace(/^#/, "").toLowerCase()}`;
}

/** Deterministic accent for an article when no cover photo colour is usable. */
export function accentForSeed(seed: string): string {
  return COVER_ACCENTS[hashCoverSeed(seed) % COVER_ACCENTS.length];
}

/**
 * The accent an `/api/og` cover actually renders with. A generated card passes
 * its accent as `?color=rrggbb`; legacy cards without the param hash their
 * title, which is exactly what the route renders for them.
 */
export function ogAccentForUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url, "https://blackstudy.local");
  } catch {
    return null;
  }
  if (parsed.pathname !== "/api/og") return null;
  const explicit = normaliseCoverAccent(parsed.searchParams.get("color"));
  if (explicit) return explicit;
  const title = parsed.searchParams.get("title");
  if (!title) return null;
  return accentForSeed(title);
}

/** Mix an accent into the ink background so each OG card has its own tint. */
export function ogBackgroundForAccent(accent: string, ratio = 0.16): string {
  const safe = normaliseCoverAccent(accent) ?? DEFAULT_COVER_ACCENT;
  const ink = { r: 0x0b, g: 0x0d, b: 0x0c };
  const t = Math.max(0, Math.min(0.4, ratio));
  const acc = [1, 3, 5].map((offset) => parseInt(safe.slice(offset, offset + 2), 16));
  const mix = (base: number, channel: number) =>
    Math.round(base * (1 - t) + channel * t)
      .toString(16)
      .padStart(2, "0");
  return `#${mix(ink.r, acc[0]!)}${mix(ink.g, acc[1]!)}${mix(ink.b, acc[2]!)}`;
}
