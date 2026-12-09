import { isSafeMediaOrHttpUrl } from "@/lib/validation/articles";

export const MAX_ARTICLE_COVERS = 3;

export type ArticleCoverItem = {
  url: string;
  credit?: string;
  /** Horizontal focal point percentage (0..100). */
  focusX: number;
  /** Vertical focal point percentage (0..100). */
  focusY: number;
  /** Zoom multiplier inside crop frame (1.0..1.8). */
  zoom: number;
  /** Framing mode: fill 16:9 box cleanly (`cover`) or show full image (`contain`). */
  fit: "cover" | "contain";
};

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(Math.min(max, Math.max(min, num)) * 100) / 100;
}

export function normalizeCoverItem(raw: Partial<ArticleCoverItem> & { url: string }): ArticleCoverItem | null {
  const cleanUrl = raw.url.trim();
  if (!isSafeMediaOrHttpUrl(cleanUrl)) return null;
  const credit = (raw.credit ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 200);
  return {
    url: cleanUrl,
    ...(credit ? { credit } : {}),
    focusX: clampNumber(raw.focusX, 0, 100, 50),
    focusY: clampNumber(raw.focusY, 0, 100, 50),
    zoom: clampNumber(raw.zoom, 1, 1.8, 1),
    fit: raw.fit === "cover" ? "cover" : "contain",
  };
}

/**
 * Resolves the 1-3 cover list safely, preserving full backward compatibility
 * with older single-cover rows (`coverImageUrl` + `coverImageCredit`).
 */
export function parseCoverGalleryJson(
  rawJson: string | null | undefined,
  fallbackUrl?: string | null,
  fallbackCredit?: string | null,
): ArticleCoverItem[] {
  const out: ArticleCoverItem[] = [];
  const seenUrls = new Set<string>();

  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      if (Array.isArray(parsed)) {
        for (const entry of parsed) {
          if (!entry || typeof entry !== "object") continue;
          const record = entry as Record<string, unknown>;
          const rawUrl = typeof record.url === "string" ? record.url : "";
          const item = normalizeCoverItem({
            url: rawUrl,
            credit: typeof record.credit === "string" ? record.credit : undefined,
            focusX: typeof record.focusX === "number" ? record.focusX : undefined,
            focusY: typeof record.focusY === "number" ? record.focusY : undefined,
            zoom: typeof record.zoom === "number" ? record.zoom : undefined,
            fit: record.fit === "cover" ? "cover" : "contain",
          });
          if (!item || seenUrls.has(item.url)) continue;
          seenUrls.add(item.url);
          out.push(item);
          if (out.length >= MAX_ARTICLE_COVERS) break;
        }
      }
    } catch {
      // Ignore malformed gallery JSON and fall back cleanly below.
    }
  }

  if (out.length === 0 && fallbackUrl) {
    const single = normalizeCoverItem({
      url: fallbackUrl,
      credit: fallbackCredit ?? undefined,
      focusX: 50,
      focusY: 50,
      zoom: 1,
      fit: "contain",
    });
    if (single) out.push(single);
  }

  return out;
}
