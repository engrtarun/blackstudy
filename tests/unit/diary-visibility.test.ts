import { describe, expect, test } from "bun:test";
import {
  DIARY_VISIBILITIES,
  isDiaryVisibility,
  normalizeDiaryVisibility,
} from "../../src/lib/diary-visibility";

describe("normalizeDiaryVisibility", () => {
  test("only two audiences exist", () => {
    expect(DIARY_VISIBILITIES).toEqual(["private", "friends"]);
  });

  test("keeps an explicit choice", () => {
    expect(normalizeDiaryVisibility("private")).toBe("private");
    expect(normalizeDiaryVisibility("friends")).toBe("friends");
  });

  test("anything unknown falls back to private", () => {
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
  test("narrows only the allowed literals", () => {
    expect(isDiaryVisibility("friends")).toBe(true);
    expect(isDiaryVisibility("public")).toBe(false);
    expect(isDiaryVisibility(undefined)).toBe(false);
  });
});
