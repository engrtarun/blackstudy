/**
 * Colour maths for the reader skin.
 *
 * Two jobs:
 * 1. Find the dominant colour of a cover image. The editor does this with a
 *    canvas; the generation script decodes a small JPEG/PNG. Both hand pixels
 *    to `dominantColorFromPixels` so the page and the script agree.
 * 2. Derive a readable background and accent from that colour. A raw hex from a
 *    thumbnail is often too bright for a page background or too dark for a link,
 *    so the value is moved in HSL until it clears WCAG AA contrast.
 *
 * No canvas, no native modules, no third-party colour API: this must run in a
 * Cloudflare Worker, in the browser and in Bun.
 */

export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function normaliseHex(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim().toLowerCase();
  if (HEX_COLOR.test(trimmed)) return trimmed;
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(trimmed);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase();
  return null;
}

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR.test(value.trim());
}

export type Rgb = { r: number; g: number; b: number };

export function hexToRgb(hex: string): Rgb | null {
  const normalised = normaliseHex(hex);
  if (!normalised) return null;
  return {
    r: parseInt(normalised.slice(1, 3), 16),
    g: parseInt(normalised.slice(3, 5), 16),
    b: parseInt(normalised.slice(5, 7), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const clamp = (value: number) => Math.max(0, Math.min(255, Math.round(value)));
  return `#${[r, g, b].map((value) => clamp(value).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Dominant colour by 4-bit bucket, with a mild saturation weight.
 *
 * Counting alone picks a white studio background; weighting by saturation alone
 * picks the one red pixel in a grey photo. `count * (0.3 + saturation)` keeps the
 * most common colour but prefers the coloured one when two are close.
 */
export function dominantColorFromPixels(
  pixels: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
): string | null {
  if (pixels.length < 4 || width <= 0 || height <= 0) return null;

  const total = Math.min(width * height, Math.floor(pixels.length / 4));
  // ~4,000 samples is plenty for a dominant colour and keeps this cheap on a phone.
  const step = Math.max(1, Math.floor(Math.sqrt(total / 4000)));
  const sampled = Math.ceil(width / step) * Math.ceil(height / step);

  type Bucket = { count: number; weight: number; r: number; g: number; b: number };
  const buckets = new Map<number, Bucket>();
  const usableBuckets = new Map<number, Bucket>();

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const index = (y * width + x) * 4;
      if (index + 3 >= pixels.length) continue;
      const alpha = pixels[index + 3]!;
      if (alpha < 125) continue;

      const r = pixels[index]!;
      const g = pixels[index + 1]!;
      const b = pixels[index + 2]!;
      const high = Math.max(r, g, b);
      const low = Math.min(r, g, b);
      const saturation = high === 0 ? 0 : (high - low) / high;
      // Near-black and near-white are usually the studio background or a
      // highlight. They are still counted, but a usable mid-tone wins when the
      // image has one, so a black backdrop does not turn every article grey.
      const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const usable = luma >= 0.06 && luma <= 0.94;

      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const add = (map: Map<number, Bucket>) => {
        const bucket = map.get(key);
        if (bucket) {
          bucket.count += 1;
          bucket.weight += 0.3 + saturation;
          bucket.r += r;
          bucket.g += g;
          bucket.b += b;
        } else {
          map.set(key, { count: 1, weight: 0.3 + saturation, r, g, b });
        }
      };
      add(buckets);
      if (usable) add(usableBuckets);
    }
  }

  const pick = (map: Map<number, Bucket>): Bucket | null => {
    let best: Bucket | null = null;
    for (const bucket of map.values()) {
      if (!best || bucket.weight > best.weight) best = bucket;
    }
    return best;
  };

  const usableBest = pick(usableBuckets);
  const best =
    usableBest && usableBest.count >= Math.max(12, sampled * 0.03)
      ? usableBest
      : pick(buckets);
  if (!best) return null;

  return rgbToHex({
    r: best.r / best.count,
    g: best.g / best.count,
    b: best.b / best.count,
  });
}

export function rgbToHsl({ r, g, b }: Rgb): { h: number; s: number; l: number } {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const l = (max + min) / 2;

  if (max === min) return { h: 0, s: 0, l };

  const delta = max - min;
  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let h: number;
  if (max === red) h = ((green - blue) / delta + (green < blue ? 6 : 0)) * 60;
  else if (max === green) h = ((blue - red) / delta + 2) * 60;
  else h = ((red - green) / delta + 4) * 60;
  return { h, s, l };
}

function hueToChannel(p: number, q: number, t: number): number {
  let value = t;
  if (value < 0) value += 1;
  if (value > 1) value -= 1;
  if (value < 1 / 6) return p + (q - p) * 6 * value;
  if (value < 1 / 2) return q;
  if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
  return p;
}

export function hslToHex(h: number, s: number, l: number): string {
  const hue = (((h % 360) + 360) % 360) / 360;
  const saturation = Math.max(0, Math.min(1, s));
  const lightness = Math.max(0, Math.min(1, l));

  if (saturation === 0) {
    const value = Math.round(lightness * 255);
    return rgbToHex({ r: value, g: value, b: value });
  }

  const q = lightness < 0.5 ? lightness * (1 + saturation) : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  return rgbToHex({
    r: hueToChannel(p, q, hue + 1 / 3) * 255,
    g: hueToChannel(p, q, hue) * 255,
    b: hueToChannel(p, q, hue - 1 / 3) * 255,
  });
}

function channelLuminance(value: number): number {
  const channel = value / 255;
  return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: Rgb): number {
  return (
    0.2126 * channelLuminance(rgb.r) +
    0.7152 * channelLuminance(rgb.g) +
    0.0722 * channelLuminance(rgb.b)
  );
}

export function contrastRatio(a: string, b: string): number {
  const rgbA = hexToRgb(a);
  const rgbB = hexToRgb(b);
  if (!rgbA || !rgbB) return 0;
  const lumA = relativeLuminance(rgbA);
  const lumB = relativeLuminance(rgbB);
  const light = Math.max(lumA, lumB);
  const dark = Math.min(lumA, lumB);
  return (light + 0.05) / (dark + 0.05);
}

/** Move an accent's lightness until it clears AA on the chosen background. */
export function ensureReadableAccent(hex: string, background: string, minimum = 4.5): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return "#c8f169";
  const { h, s, l } = rgbToHsl(rgb);
  let candidate = rgbToHex(rgb);
  let lightness = l;

  for (let attempt = 0; attempt < 40 && contrastRatio(candidate, background) < minimum; attempt += 1) {
    // The page background is always dark, so "readable" means lighter. The
    // branch keeps the function honest if a future skin is light.
    lightness = relativeLuminance(hexToRgb(background) ?? { r: 0, g: 0, b: 0 }) < 0.2
      ? Math.min(0.94, lightness + 0.02)
      : Math.max(0.16, lightness - 0.02);
    candidate = hslToHex(h, s, lightness);
  }
  return candidate;
}
