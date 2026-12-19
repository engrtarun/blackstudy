/**
 * Personal diary pages are strictly private. Sharing happens at the diary book
 * level (Collaborative or 1-on-1 Partner diaries), never on individual pages.
 */
export const DIARY_VISIBILITIES = ["private"] as const;

export type DiaryVisibility = (typeof DIARY_VISIBILITIES)[number];

export function isDiaryVisibility(value: unknown): value is DiaryVisibility {
  return value === "private";
}

export function normalizeDiaryVisibility(_value: unknown): DiaryVisibility {
  return "private";
}

export function diaryVisibilityLabel(_value: DiaryVisibility): string {
  return "Private";
}

export function diaryVisibilityHint(_value: DiaryVisibility): string {
  return "Only your account can read this page.";
}
