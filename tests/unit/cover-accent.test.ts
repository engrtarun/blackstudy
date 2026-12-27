import { describe, expect, test } from "bun:test";
import {
  COVER_ACCENTS,
  accentForSeed,
  normaliseCoverAccent,
  ogAccentForUrl,
  ogBackgroundForAccent,
  LEGACY_OG_ACCENT,
} from "../../src/lib/cover-accent";

describe("cover accents", () => {
  test("the palette has ten distinct readable colours", () => {
    expect(COVER_ACCENTS).toHaveLength(10);
    expect(new Set(COVER_ACCENTS).size).toBe(COVER_ACCENTS.length);
  });

  test("normaliseCoverAccent accepts #rrggbb and bare rrggbb", () => {
    expect(normaliseCoverAccent("#AABBCC")).toBe("#aabbcc");
    expect(normaliseCoverAccent("AABBCC")).toBe("#aabbcc");
    expect(normaliseCoverAccent("#abc")).toBeNull();
    expect(normaliseCoverAccent("red")).toBeNull();
    expect(normaliseCoverAccent(null)).toBeNull();
  });

  test("accentForSeed is deterministic and spreads across the palette", () => {
    expect(accentForSeed("why talking through bugs works")).toBe(
      accentForSeed("why talking through bugs works"),
    );
    const used = new Set(
      Array.from({ length: 40 }, (_, index) => accentForSeed(`topic-${index}`)),
    );
    expect(used.size).toBeGreaterThanOrEqual(6);
  });

  test("ogAccentForUrl prefers the explicit color param", () => {
    const url = "/api/og?title=Types%20of%20Bugs&color=93cdf0&eyebrow=ENGR%20TARUN";
    expect(ogAccentForUrl(url)).toBe("#93cdf0");
  });

  test("legacy /api/og urls without color hash their title, not lime", () => {
    const legacy = "/api/og?title=Read%20a%20Stack%20Trace%20in%2060%20Seconds&subtitle=x";
    const accent = ogAccentForUrl(legacy);
    expect(accent).toBe(accentForSeed("Read a Stack Trace in 60 Seconds"));
    expect(accent).not.toBe(LEGACY_OG_ACCENT);
  });

  test("ogAccentForUrl ignores non-OG URLs", () => {
    expect(ogAccentForUrl("https://upload.wikimedia.org/wikipedia/commons/a/b.jpg")).toBeNull();
    expect(ogAccentForUrl("/articles/some-slug")).toBeNull();
    expect(ogAccentForUrl(null)).toBeNull();
  });

  test("each accent produces its own dark background tint", () => {
    const backgrounds = COVER_ACCENTS.map((accent) => ogBackgroundForAccent(accent, 0.18));
    expect(new Set(backgrounds).size).toBe(COVER_ACCENTS.length);
    for (const background of backgrounds) expect(background).toMatch(/^#[0-9a-f]{6}$/);
    // Ink with a hint of colour, never bright enough to hurt light text contrast.
    expect(ogBackgroundForAccent("#c8f169", 0.18)).not.toBe("#0b0d0c");
  });
});
