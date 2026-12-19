import { describe, expect, test } from "bun:test";
import {
  DIARY_VISIBILITIES,
  isDiaryVisibility,
  normalizeDiaryVisibility,
} from "../../src/lib/diary-visibility";

describe("normalizeDiaryVisibility", () => {
  test("diary pages are private only", () => {
    expect(DIARY_VISIBILITIES).toEqual(["private"]);
  });

  test("keeps private", () => {
    expect(normalizeDiaryVisibility("private")).toBe("private");
  });

  test("anything else including legacy friends falls back to private", () => {
    expect(normalizeDiaryVisibility("friends")).toBe("private");
    expect(normalizeDiaryVisibility(null)).toBe("private");
    expect(normalizeDiaryVisibility(undefined)).toBe("private");
    expect(normalizeDiaryVisibility("")).toBe("private");
    expect(normalizeDiaryVisibility("public")).toBe("private");
    expect(normalizeDiaryVisibility("FRIENDS")).toBe("private");
    expect(normalizeDiaryVisibility(1)).toBe("private");
    expect(normalizeDiaryVisibility({ value: "friends" })).toBe("private");
  });
});

describe("isDiaryVisibility", () => {
  test("narrows only private", () => {
    expect(isDiaryVisibility("private")).toBe(true);
    expect(isDiaryVisibility("friends")).toBe(false);
    expect(isDiaryVisibility("public")).toBe(false);
    expect(isDiaryVisibility(undefined)).toBe(false);
  });
});
