/**
 * Reader skins for articles.
 *
 * The site palette is deliberately narrow, so these are tints of ink rather
 * than a new palette. `auto` now means "take the dominant colour of the cover",
 * which is the YouTube-thumbnail trick: the reading surface belongs to the
 * picture instead of guessing from the URL. Before a cover exists, or when the
 * browser cannot read it, auto falls back to the old slug-based pair so the page
 * never flashes a random colour on re-render.
 *
 * Only the reading surface uses these values. Site chrome stays on lime.
 */

import {
  ensureReadableAccent,
  hexToRgb,
  hslToHex,
  normaliseHex,
  rgbToHsl,
} from "./article-color";
import { accentForSeed, ogAccentForUrl } from "./cover-accent";

export const ARTICLE_THEMES = [
  "auto",
  "forest",
  "moss",
  "clay",
  "plum",
  "slate",
  "custom",
] as const;
export type ArticleTheme = (typeof ARTICLE_THEMES)[number];

export const ARTICLE_ACCENTS = [
  "auto",
  "lime",
  "amber",
  "sky",
  "rose",
  "lilac",
  "custom",
] as const;
export type ArticleAccent = (typeof ARTICLE_ACCENTS)[number];

export const ARTICLE_THEME_OPTIONS: { value: ArticleTheme; label: string; hint: string }[] = [
  { value: "auto", label: "Auto", hint: "Matched to the cover's dominant colour" },
  { value: "forest", label: "Forest", hint: "The default reading room" },
  { value: "moss", label: "Moss", hint: "Olive, a little warmer" },
  { value: "clay", label: "Clay", hint: "Brown, like old paper" },
  { value: "plum", label: "Plum", hint: "Deep maroon" },
  { value: "slate", label: "Slate", hint: "Cool blue-grey" },
  { value: "custom", label: "Custom", hint: "Your own hex, darkened for reading" },
];

export const ARTICLE_ACCENT_OPTIONS: { value: ArticleAccent; label: string; hex: string }[] = [
  { value: "auto", label: "Auto", hex: "cover" },
  { value: "lime", label: "Lime", hex: "#c8f169" },
  { value: "amber", label: "Amber", hex: "#f0c674" },
  { value: "sky", label: "Sky", hex: "#93cdf0" },
  { value: "rose", label: "Rose", hex: "#f0a3b6" },
  { value: "lilac", label: "Lilac", hex: "#c9adf0" },
  { value: "custom", label: "Hex", hex: "custom" },
];

type ConcreteTheme = Exclude<ArticleTheme, "auto" | "custom">;
const CONCRETE_THEMES: ConcreteTheme[] = ["forest", "moss", "clay", "plum", "slate"];

type ConcreteAccent = Exclude<ArticleAccent, "auto" | "custom">;
const CONCRETE_ACCENTS: ConcreteAccent[] = ["lime", "amber", "sky", "rose", "lilac"];

const BACKGROUND: Record<ConcreteTheme, string> = {
  forest: "#101512",
  moss: "#14170f",
  clay: "#171310",
  plum: "#171013",
  slate: "#101317",
};

const ACCENT_HEX: Record<ConcreteAccent, string> = {
  lime: "#c8f169",
  amber: "#f0c674",
  sky: "#93cdf0",
  rose: "#f0a3b6",
  lilac: "#c9adf0",
};

const FALLBACK_ACCENT = ACCENT_HEX.lime;

/** FNV-1a: small, deterministic, and stable across server and client. */
function hashSeed(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function isArticleTheme(value: unknown): value is ArticleTheme {
  return typeof value === "string" && (ARTICLE_THEMES as readonly string[]).includes(value);
}

export function isArticleAccent(value: unknown): value is ArticleAccent {
  return typeof value === "string" && (ARTICLE_ACCENTS as readonly string[]).includes(value);
}

export type ArticleSkin = {
  theme: ArticleTheme;
  accent: ArticleAccent;
  background: string;
  sidebarBackground: string;
  accentColor: string;
  wordmarkTop: string;
  wordmarkMid: string;
  wordmarkBot: string;
  wordmarkGlow: string;
  /** The raw dominant colour, useful for the editor swatch. */
  coverColor: string | null;
};

export type ArticleSkinInput = {
  theme?: string | null;
  accent?: string | null;
  themeHex?: string | null;
  accentHex?: string | null;
  coverColor?: string | null;
  /** Cover URL. `/api/og` cards render a per-article accent derived from it. */
  coverImageUrl?: string | null;
  /** Slug, so the no-cover fallback is stable. */
  seed: string;
};

/**
 * A custom background keeps its hue but is pushed to the dark end with editorial
 * saturation guardrails so awkward/muddy cover hues (yellow-olive, neon pink,
 * washed grey) stay calm and high-contrast across sidebar, article, and footer.
 */
function backgroundFromColour(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return BACKGROUND.forest;
  const { h, s } = rgbToHsl(rgb);

  // Near-achromatic greyscale images stay clean neutral graphite instead of tinting randomly.
  if (s < 0.08) {
    return hslToHex(h, Math.min(0.05, s), 0.078);
  }

  // Temper muddy yellow-olive (46..102 deg) and garish neon magenta (285..345 deg) covers.
  const isMuddyOlive = h >= 46 && h <= 102;
  const isNeonPink = h >= 285 && h <= 345;
  const maxSat = isMuddyOlive ? 0.16 : isNeonPink ? 0.19 : 0.24;
  const safeSat = Math.min(maxSat, Math.max(0.08, s * 0.85));
  return hslToHex(h, safeSat, 0.082);
}

/** The accent keeps the cover's hue in a calm, legible WCAG-ready pastel/tint. */
function accentFromColour(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return FALLBACK_ACCENT;
  const { h, s } = rgbToHsl(rgb);

  // Very neutral greyscale covers use the crisp BlackStudy lime accent cleanly.
  if (s < 0.12) {
    return FALLBACK_ACCENT;
  }

  const isMuddyYellow = h >= 52 && h <= 96;
  const isNeonPink = h >= 285 && h <= 345;
  const maxSat = isMuddyYellow ? 0.64 : isNeonPink ? 0.62 : 0.78;
  return hslToHex(h, Math.min(maxSat, Math.max(0.42, s)), 0.73);
}

function blendHex(hexA: string, hexB: string, ratioB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return hexA;
  const t = Math.max(0, Math.min(1, ratioB));
  const red = Math.round(a.r * (1 - t) + b.r * t);
  const green = Math.round(a.g * (1 - t) + b.g * t);
  const blue = Math.round(a.b * (1 - t) + b.b * t);
  return `#${[red, green, blue].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Bright, vibrant, cover-matched footer wordmark palette (+20% presence boost)
 * keeping the luminous fade of BlackStudy's original wordmark while guaranteeing
 * high contrast and non-muddy saturation across any random cover image.
 */
function resolveWordmarkColors(background: string, hueSourceHex: string, accentHex: string) {
  const srcRgb = hexToRgb(hueSourceHex) ?? hexToRgb(accentHex) ?? hexToRgb(background);
  if (!srcRgb) {
    return { top: "#dcfa86", mid: "#a7d34a", bot: "#6d8f29", glow: "rgba(200, 241, 105, 0.24)" };
  }
  const { h, s } = rgbToHsl(srcRgb);

  // Neutral / greyscale cover: bright warm-ivory + lime signature punch.
  if (s < 0.08) {
    return { top: "#dcfa86", mid: "#aed656", bot: "#6a8a2b", glow: "rgba(200, 241, 105, 0.22)" };
  }

  const isMuddyOlive = h >= 46 && h <= 102;
  const isNeonPink = h >= 285 && h <= 345;
  const maxSat = isMuddyOlive ? 0.56 : isNeonPink ? 0.68 : 0.84;
  const vividSat = Math.min(maxSat, Math.max(0.46, s * 1.15));

  // +20% brighter crest & vibrant mid fade so every cover theme shines boldly
  const top = ensureReadableAccent(hslToHex(h, vividSat, 0.78), background, 7.2);
  const mid = ensureReadableAccent(hslToHex(h, vividSat * 0.94, 0.58), background, 4.6);
  const bot = ensureReadableAccent(hslToHex(h, vividSat * 0.86, 0.42), background, 2.75);
  const glowRgb = hexToRgb(top) ?? { r: 200, g: 241, b: 105 };
  const glow = `rgba(${glowRgb.r}, ${glowRgb.g}, ${glowRgb.b}, 0.24)`;
  return { top, mid, bot, glow };
}

export function resolveArticleSkin(input: ArticleSkinInput): ArticleSkin {
  // Generated `/api/og` cards name their accent in the URL (or hash their
  // title). The URL wins over `cover_color` so legacy rows stored with the old
  // shared lime skin pick up their own card tint without a DB backfill.
  const ogAccent = ogAccentForUrl(input.coverImageUrl);
  const themeHex = normaliseHex(input.themeHex);
  const accentHex = normaliseHex(input.accentHex);

  // A neutral/greyscale cover photo cannot tint a page on its own, so borrow the
  // deterministic seed accent instead of giving every black-and-white photo lime.
  let coverColor = ogAccent ?? normaliseHex(input.coverColor);
  if (coverColor) {
    const rgb = hexToRgb(coverColor);
    if (rgb && rgbToHsl(rgb).s < 0.1) coverColor = accentForSeed(input.seed);
  }

  let theme: ArticleTheme = isArticleTheme(input.theme) ? input.theme : "auto";
  let accent: ArticleAccent = isArticleAccent(input.accent) ? input.accent : "auto";

  // A stale `custom` without a usable hex must not produce an invisible skin.
  if (theme === "custom" && !themeHex) theme = "auto";
  if (accent === "custom" && !accentHex) accent = "auto";

  const fallbackTheme = CONCRETE_THEMES[hashSeed(input.seed) % CONCRETE_THEMES.length]!;
  const fallbackAccent =
    CONCRETE_ACCENTS[hashSeed(`${input.seed}:accent`) % CONCRETE_ACCENTS.length]!;

  let background: string;
  if (theme === "custom" && themeHex) {
    background = backgroundFromColour(themeHex);
  } else if (theme !== "auto") {
    background = BACKGROUND[theme as ConcreteTheme];
  } else if (coverColor) {
    background = backgroundFromColour(coverColor);
  } else {
    background = BACKGROUND[fallbackTheme];
    theme = fallbackTheme;
  }

  let accentColor: string;
  if (accent === "custom" && accentHex) {
    accentColor = ensureReadableAccent(accentHex, background);
  } else if (accent !== "auto") {
    accentColor = ACCENT_HEX[accent as ConcreteAccent];
  } else if (coverColor) {
    accentColor = ensureReadableAccent(accentFromColour(coverColor), background);
  } else {
    accentColor = ACCENT_HEX[fallbackAccent];
    accent = fallbackAccent;
  }

  // Keep sidebar visibly matched to the article hue just like the frosted navbar/footer.
  const sidebarBackground = blendHex(background, "#0b0d0c", 0.14);
  const wordmark = resolveWordmarkColors(background, coverColor ?? accentColor, accentColor);

  return {
    theme,
    accent,
    background,
    sidebarBackground,
    accentColor,
    wordmarkTop: wordmark.top,
    wordmarkMid: wordmark.mid,
    wordmarkBot: wordmark.bot,
    wordmarkGlow: wordmark.glow,
    coverColor,
  };
}
