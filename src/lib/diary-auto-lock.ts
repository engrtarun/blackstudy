/**
 * How long the book stays open once the reader leaves a diary page. This is a
 * reader preference, so the values are shared by the settings form, the
 * server action and the unlock copy. `0` closes the book the moment the diary
 * is left; every other value is seconds of quiet.
 */
export const DIARY_AUTO_LOCK_OPTIONS = [
  {
    value: 0,
    label: "The moment I leave",
    status: "The moment you leave",
    detail: "Opening another page, closing the tab or signing out closes the book at once.",
    quiet: null,
  },
  {
    value: 60,
    label: "After one minute",
    status: "After one minute",
    detail: "The book stays open for one quiet minute after you leave the diary.",
    quiet: "one quiet minute",
  },
  {
    value: 300,
    label: "After five minutes",
    status: "After five minutes",
    detail: "The book stays open for five quiet minutes after you leave the diary.",
    quiet: "five quiet minutes",
  },
  {
    value: 900,
    label: "After fifteen minutes",
    status: "After fifteen minutes",
    detail: "The book stays open for fifteen quiet minutes after you leave the diary.",
    quiet: "fifteen quiet minutes",
  },
] as const;

export type DiaryAutoLockOption = (typeof DIARY_AUTO_LOCK_OPTIONS)[number];
export type DiaryAutoLockSeconds = DiaryAutoLockOption["value"];

/** Immediate close is the default, as asked for the diary lock. */
export const DIARY_AUTO_LOCK_DEFAULT_SECONDS: DiaryAutoLockSeconds = 0;

/**
 * A tab writes this short-lived marker before it unloads. The next diary
 * request reads it, so a refresh closes the book even when the unload beacon
 * has not arrived yet. A successful unlock clears it.
 */
export const DIARY_LEAVE_COOKIE = "bs_diary_left";

/**
 * The unlock hand-off marker. A PIN, passkey or recovery code is accepted in a
 * server action, which sets this for the single document load that follows.
 * The diary clears it in the browser, so a refresh is a plain load again and
 * the immediate mode closes the book before rendering.
 */
export const DIARY_OPEN_COOKIE = "bs_diary_open";

const VALUES = DIARY_AUTO_LOCK_OPTIONS.map((option) => option.value);

export function isDiaryAutoLockSeconds(value: number): value is DiaryAutoLockSeconds {
  return VALUES.includes(value as DiaryAutoLockSeconds);
}

export function diaryAutoLockOption(seconds: number): DiaryAutoLockOption {
  return (
    DIARY_AUTO_LOCK_OPTIONS.find((option) => option.value === seconds) ??
    DIARY_AUTO_LOCK_OPTIONS[0]
  );
}

/** One sentence for the unlock screen and the settings status card. */
export function diaryAutoLockSentence(seconds: number): string {
  const option = diaryAutoLockOption(seconds);
  return option.quiet
    ? `The book closes itself after ${option.quiet}.`
    : "The book closes the moment you leave it.";
}
