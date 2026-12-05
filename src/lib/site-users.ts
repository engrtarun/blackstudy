export const SITE_USER_TARGET = 890;
export const SITE_USER_START = "2026-12-01";
export const SITE_USER_END = "2026-12-25";

function toIstMidnight(date: string) {
  const parsed = Date.parse(`${date}T00:00:00+05:30`);
  return Number.isFinite(parsed) ? parsed : null;
}

/** The campaign is a straight line from the starting count to the target over
 *  the clock time between the two dates. The value follows the exact clock, so
 *  it moves during the day instead of jumping at midnight.
 *
 *  A bare formula cannot know real growth: 19,999 users can arrive in five
 *  minutes, or seven in a year. `base` is the real count at `baseAt`; the line
 *  starts there, so the admin can keep the projection honest without visitor
 *  tracking. */
export function siteUserStats(
  now: number = Date.now(),
  target: number = SITE_USER_TARGET,
  start: string = SITE_USER_START,
  end: string = SITE_USER_END,
  base: number = 0,
  baseAt: number | null = null,
) {
  const startMs = toIstMidnight(start);
  const endMs = toIstMidnight(end);
  const fallbackStart = toIstMidnight(SITE_USER_START)!;
  const fallbackEnd = toIstMidnight(SITE_USER_END)!;

  // A bad or inverted pair falls back to the shipped campaign instead of
  // dividing by zero or showing a negative count.
  const validPair = startMs !== null && endMs !== null && endMs > startMs;
  const safeStart = validPair ? startMs : fallbackStart;
  const safeEnd = validPair ? endMs : fallbackEnd;

  const safeTarget = Number.isFinite(target) && target > 0 ? Math.round(target) : 0;
  const safeBase = Number.isFinite(base) && base > 0 ? Math.round(base) : 0;

  // Once the admin records a real count, the line starts at that exact moment.
  // It can never start before the campaign or after the target date.
  const recorded = baseAt !== null && Number.isFinite(baseAt) ? baseAt : safeStart;
  const lineStart = Math.min(safeEnd, Math.max(safeStart, recorded));

  const totalMs = Math.max(1, safeEnd - lineStart);
  const elapsedMs = Math.min(totalMs, Math.max(0, now - lineStart));

  // A goal below the real count is already met: show the real count, never a
  // negative slide back to the target.
  if (safeTarget <= safeBase) return { value: safeBase };

  return {
    value: Math.round(safeBase + (safeTarget - safeBase) * (elapsedMs / totalMs)),
  };
}
