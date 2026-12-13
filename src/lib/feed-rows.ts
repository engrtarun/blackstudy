/**
 * Display order of the /feed shelves. The admin reorders these keys and the
 * page renders the same fixed set of rows in that order; unknown or missing
 * keys fall back to the shipped sequence so a bad settings value can never
 * blank the wall. Pure module: no server imports, unit-testable.
 */

export const FEED_ROW_KEYS = [
  "continue",
  "top10",
  "promo",
  "latest",
  "subjects",
  "exams",
  "library",
  "programmes",
] as const;

export type FeedRowKey = (typeof FEED_ROW_KEYS)[number];

export const FEED_ROW_LABELS: Record<FeedRowKey, string> = {
  continue: "Continue watching",
  top10: "Top 10 subjects",
  promo: "Promotions",
  latest: "Latest articles",
  subjects: "Subjects to start with",
  exams: "Exam schedule",
  library: "Notes, papers & videos",
  programmes: "Programmes",
};

export const DEFAULT_FEED_ROW_ORDER: readonly FeedRowKey[] = FEED_ROW_KEYS;

export function isFeedRowKey(value: unknown): value is FeedRowKey {
  return typeof value === "string" && (FEED_ROW_KEYS as readonly string[]).includes(value);
}

/**
 * Keep only known keys, drop duplicates, then append every missing row in the
 * shipped order. A partial or hand-edited settings value still renders the
 * full wall, just with the missing shelves back at their default slot.
 */
export function resolveFeedRowOrder(raw: unknown): FeedRowKey[] {
  const source = Array.isArray(raw) ? raw : [];
  const order: FeedRowKey[] = [];
  for (const key of source) {
    if (isFeedRowKey(key) && !order.includes(key)) order.push(key);
  }
  for (const key of FEED_ROW_KEYS) {
    if (!order.includes(key)) order.push(key);
  }
  return order;
}

/** Move one row one step; returns a new array, unchanged at the edges. */
export function moveFeedRow(
  order: readonly FeedRowKey[],
  key: FeedRowKey,
  direction: "up" | "down",
): FeedRowKey[] {
  const next = [...order];
  const index = next.indexOf(key);
  if (index < 0) return next;
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}
