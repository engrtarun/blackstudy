import { describe, expect, test } from "bun:test";
import { resolveArticleSkin } from "../../src/lib/article-theme";
import { accentForSeed, LEGACY_OG_ACCENT, ogAccentForUrl } from "../../src/lib/cover-accent";

describe("resolveArticleSkin", () => {
  test("legacy OG cover rows derive their tint from the card title instead of stored lime", () => {
    const coverImageUrl = "/api/og?title=Why%20Talking%20Through%20Bugs%20Uncovers%20Hidden%20Mistakes";
    const expected = ogAccentForUrl(coverImageUrl);
    expect(expected).not.toBeNull();
    const skin = resolveArticleSkin({
      theme: "auto",
      accent: "auto",
      coverColor: LEGACY_OG_ACCENT,
      coverImageUrl,
      seed: "rubber-duck-debugging",
    });
    // The skin treats the OG card exactly as if `coverColor` had been derived
    // from the card URL (accent pastelised for the reading surface).
    const direct = resolveArticleSkin({
      theme: "auto",
      accent: "auto",
      coverColor: expected,
      seed: "rubber-duck-debugging",
    });
    expect(skin.coverColor).toBe(expected);
    expect(skin.background).toBe(direct.background);
    expect(skin.accentColor).toBe(direct.accentColor);
  });

  test("different generated-card articles do not share the same skin", () => {
    const first = resolveArticleSkin({
      theme: "auto",
      accent: "auto",
      coverColor: "#c8f169",
      coverImageUrl: "/api/og?title=Read%20a%20Stack%20Trace%20in%2060%20Seconds",
      seed: "read-stack-trace-60-seconds",
    });
    const second = resolveArticleSkin({
      theme: "auto",
      accent: "auto",
      coverColor: "#c8f169",
      coverImageUrl: "/api/og?title=One%20Page%20Cornell%20Revision%20Notes",
      seed: "one-page-cornell-revision",
    });
    expect(first.coverColor).not.toBe(second.coverColor);
    expect(first.accentColor).not.toBe(second.accentColor);
    expect(first.background).not.toBe(second.background);
  });

  test("explicit color param on the OG cover wins over legacy cover_color", () => {
    const viaUrl = resolveArticleSkin({
      theme: "auto",
      accent: "auto",
      coverColor: "#c8f169",
      coverImageUrl: "/api/og?title=Anything&color=f0a3b6",
      seed: "anything",
    });
    const direct = resolveArticleSkin({
      theme: "auto",
      accent: "auto",
      coverColor: "#f0a3b6",
      seed: "anything",
    });
    expect(viaUrl.coverColor).toBe("#f0a3b6");
    expect(viaUrl.accentColor).toBe(direct.accentColor);
    expect(viaUrl.background).toBe(direct.background);
  });

  test("a greyscale cover photo borrows the deterministic seed accent", () => {
    const seed = "typescript-static-checks";
    const skin = resolveArticleSkin({
      theme: "auto",
      accent: "auto",
      coverColor: "#777777",
      coverImageUrl: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Photo.jpg",
      seed,
    });
    const expected = accentForSeed(seed);
    const direct = resolveArticleSkin({
      theme: "auto",
      accent: "auto",
      coverColor: expected,
      seed,
    });
    expect(skin.coverColor).toBe(expected);
    expect(skin.accentColor).toBe(direct.accentColor);
    expect(skin.background).toBe(direct.background);
  });

  test("a colourful cover photo still drives the skin from its own colour", () => {
    const skin = resolveArticleSkin({
      theme: "auto",
      accent: "auto",
      coverColor: "#68b5fd",
      coverImageUrl: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Blue.jpg",
      seed: "revise-diagrams-quickly",
    });
    expect(skin.coverColor).toBe("#68b5fd");
    expect(skin.accentColor.toLowerCase()).not.toBe(accentForSeed("revise-diagrams-quickly").toLowerCase());
  });

  test("explicit theme and accent choices are never overridden by the cover", () => {
    const skin = resolveArticleSkin({
      theme: "custom",
      accent: "amber",
      themeHex: "#3a1010",
      accentHex: null,
      coverColor: "#c8f169",
      coverImageUrl: "/api/og?title=Explicit&color=93cdf0",
      seed: "explicit",
    });
    expect(skin.theme).toBe("custom");
    expect(skin.accent).toBe("amber");
    expect(skin.accentColor.toLowerCase()).toBe("#f0c674");
  });
});
