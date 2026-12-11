import { dayKey, offsetDay } from "@/lib/diary-streak";
import { festivalsOn, type Festival } from "@/lib/festivals";

/**
 * Month calendar for `/diary/calendar`.
 *
 * Every day boundary is computed with the same IST `dayKey` the streak uses,
 * so a page counted on the calendar is exactly a page counted in the streak —
 * including the UTC-evening case where it is already tomorrow in India.
 */

export const DIARY_MOODS = ["great", "good", "okay", "low", "tough"] as const;
export type DiaryMood = (typeof DIARY_MOODS)[number];

export function isDiaryMood(value: unknown): value is DiaryMood {
  return typeof value === "string" && (DIARY_MOODS as readonly string[]).includes(value);
}

/** Two-letter cell abbreviation; the full word travels in title/aria text. */
export function moodShort(mood: string): string {
  const known: Record<string, string> = { great: "gr", good: "go", okay: "ok", low: "lo", tough: "tu" };
  return known[mood] ?? mood.slice(0, 2).toLowerCase();
}

export type DiaryMonthPage = { entryDate: string; mood?: string | null };

export type DiaryMonthDay = {
  /** YYYY-MM-DD in IST — same key the streak writes. */
  date: string;
  dayOfMonth: number;
  inMonth: boolean;
  isToday: boolean;
  count: number;
  /** Distinct moods written that day, in DIARY_MOODS order. */
  moods: string[];
  /** Hindu, national and international festivals on this date (in-month only). */
  festivals: Festival[];
  label: string;
};

export type DiaryMonthNav = { year: number; month: number; query: string };

export type DiaryMonthGrid = {
  year: number;
  month: number;
  monthLabel: string;
  weekdayLabels: string[];
  days: DiaryMonthDay[];
  totalPages: number;
  daysWritten: number;
  prev: DiaryMonthNav;
  next: DiaryMonthNav;
};

export const DIARY_WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function monthQuery(year: number, month: number) {
  return `${year}-${pad2(month)}`;
}

/** Accepts `YYYY-MM`; anything else becomes the IST month of `now`. */
export function parseMonthParam(raw: string | undefined | null, now = new Date()): { year: number; month: number } {
  const match = typeof raw === "string" ? /^(\d{4})-(\d{2})$/.exec(raw.trim()) : null;
  if (!match) {
    const today = dayKey(now);
    return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12) {
    return parseMonthParam(undefined, now);
  }
  return { year, month };
}

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function shiftMonth(year: number, month: number, delta: number): DiaryMonthNav {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  const nextYear = date.getUTCFullYear();
  const nextMonth = date.getUTCMonth() + 1;
  return { year: nextYear, month: nextMonth, query: monthQuery(nextYear, nextMonth) };
}

/**
 * Builds the full grid: leading/trailing days from the neighbouring months so
 * the weeks stay whole, but only in-month days count toward totals.
 */
export function buildDiaryMonthGrid(
  year: number,
  month: number,
  pages: DiaryMonthPage[],
  now = new Date(),
): DiaryMonthGrid {
  const firstKey = `${year}-${pad2(month)}-01`;
  const leading = new Date(`${firstKey}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  const total = daysInMonth(year, month);
  const today = dayKey(now);

  const byDay = new Map<string, { count: number; moods: string[] }>();
  for (const page of pages) {
    const key = dayKey(page.entryDate);
    const bucket = byDay.get(key) ?? { count: 0, moods: [] };
    bucket.count += 1;
    if (isDiaryMood(page.mood) && !bucket.moods.includes(page.mood)) bucket.moods.push(page.mood);
    byDay.set(key, bucket);
  }

  const days: DiaryMonthDay[] = [];
  const totalCells = Math.ceil((leading + total) / 7) * 7;
  for (let cell = 0; cell < totalCells; cell += 1) {
    const offset = cell - leading;
    const date = offsetDay(firstKey, offset);
    const inMonth = offset >= 0 && offset < total;
    const bucket = byDay.get(date) ?? { count: 0, moods: [] };
    const orderedMoods = DIARY_MOODS.filter((mood) => bucket.moods.includes(mood));
    days.push({
      date,
      dayOfMonth: Number(date.slice(8, 10)),
      inMonth,
      isToday: date === today,
      count: bucket.count,
      moods: orderedMoods,
      festivals: inMonth ? festivalsOn(date) : [],
      label: bucket.count
        ? `${bucket.count} page${bucket.count === 1 ? "" : "s"}${orderedMoods.length ? ` · ${orderedMoods.join(", ")}` : ""}`
        : "No pages",
    });
  }

  const inMonthKeys = days.filter((day) => day.inMonth);
  return {
    year,
    month,
    monthLabel: new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(
      new Date(`${firstKey}T12:00:00Z`),
    ),
    weekdayLabels: DIARY_WEEKDAY_LABELS,
    days,
    totalPages: inMonthKeys.reduce((sum, day) => sum + day.count, 0),
    daysWritten: inMonthKeys.filter((day) => day.count > 0).length,
    prev: shiftMonth(year, month, -1),
    next: shiftMonth(year, month, 1),
  };
}
