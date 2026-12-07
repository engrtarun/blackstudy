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
  accentColor: string;
  /** The raw dominant colour, useful for the editor swatch. */
  coverColor: string | null;
};

export type ArticleSkinInput = {
  theme?: string | null;
  accent?: string | null;
  themeHex?: string | null;
  accentHex?: string | null;
  coverColor?: string | null;
  /** Slug, so the no-cover fallback is stable. */
  seed: string;
};

/**
 * A custom background keeps its hue but is pushed to the dark end. A hex picked
 * for a button or a brand is routinely too light to carry body text; forcing
 * 8% lightness gives the author's colour without a readability bug.
 */
function backgroundFromColour(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return BACKGROUND.forest;
  const { h, s } = rgbToHsl(rgb);
  return hslToHex(h, Math.min(0.26, Math.max(0.08, s)), 0.08);
}

/** The accent keeps the cover's hue but is lifted to a link-friendly lightness. */
function accentFromColour(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return FALLBACK_ACCENT;
  const { h, s } = rgbToHsl(rgb);
  return hslToHex(h, Math.min(0.82, Math.max(0.45, s)), 0.72);
}

export function resolveArticleSkin(input: ArticleSkinInput): ArticleSkin {
  const coverColor = normaliseHex(input.coverColor);
  const themeHex = normaliseHex(input.themeHex);
  const accentHex = normaliseHex(input.accentHex);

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

  return { theme, accent, background, accentColor, coverColor };
}
