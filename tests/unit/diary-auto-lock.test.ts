import { describe, expect, test } from "bun:test";
import {
  diaryAutoLockOption,
  diaryAutoLockSentence,
  isDiaryAutoLockSeconds,
} from "../../src/lib/diary-auto-lock";

describe("diary auto-lock", () => {
  test("immediate close is the default and the first option", () => {
    const option = diaryAutoLockOption(0);
    expect(option.value).toBe(0);
    expect(option.quiet).toBeNull();
    expect(diaryAutoLockSentence(0)).toBe("The book closes the moment you leave it.");
  });

  test("timed windows keep their quiet copy", () => {
    expect(diaryAutoLockOption(300).quiet).toBe("five quiet minutes");
    expect(diaryAutoLockSentence(300)).toBe(
      "The book closes itself after five quiet minutes.",
    );
  });

  test("only the offered close times are valid", () => {
    for (const value of [0, 60, 300, 900]) {
      expect(isDiaryAutoLockSeconds(value)).toBe(true);
    }
    for (const value of [-1, 30, 600, 3600]) {
      expect(isDiaryAutoLockSeconds(value)).toBe(false);
    }
  });

  test("an unknown stored value falls back to the safe default", () => {
    expect(diaryAutoLockOption(42).value).toBe(0);
  });
});
