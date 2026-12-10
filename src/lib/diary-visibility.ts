/**
 * Per-page diary audience. Every page is private unless the owner explicitly
 * moves it to `friends`, and `friends` only ever means mutual followers —
 * never a public URL, never a feed, never the MCP surface.
 *
 * The allowlist lives here so the server action, the editor UI and the tests
 * all agree on exactly two values.
 */
export const DIARY_VISIBILITIES = ["private", "friends"] as const;

export type DiaryVisibility = (typeof DIARY_VISIBILITIES)[number];

export function isDiaryVisibility(value: unknown): value is DiaryVisibility {
  return typeof value === "string" && (DIARY_VISIBILITIES as readonly string[]).includes(value);
}

/**
 * Reads the `visibility` form field. Unknown, missing or blank input always
 * falls back to `private` — a malformed field can never widen an audience.
 */
export function normalizeDiaryVisibility(value: unknown): DiaryVisibility {
  return isDiaryVisibility(value) ? value : "private";
}

export function diaryVisibilityLabel(value: DiaryVisibility): string {
  return value === "friends" ? "Friends" : "Private";
}

export function diaryVisibilityHint(value: DiaryVisibility): string {
  return value === "friends"
    ? "Shared with mutual followers only."
    : "Only your account can read this page.";
}
