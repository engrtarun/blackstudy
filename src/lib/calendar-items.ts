import { offsetDay } from "@/lib/diary-streak";

/**
 * Pure calendar-item rules shared by the web forms, the Creator MCP and the
 * tests. Dates are IST civil dates and times are 24-hour IST clock strings,
 * so no recurrence maths ever depends on the browser's timezone.
 */

export const CALENDAR_KINDS = ["event", "reminder", "habit", "task"] as const;
export const CALENDAR_REPEATS = ["none", "daily", "weekly"] as const;

export type CalendarKind = (typeof CALENDAR_KINDS)[number];
export type CalendarRepeat = (typeof CALENDAR_REPEATS)[number];
export type CalendarTimeFormat = "12h" | "24h";

export type CalendarItem = {
  id: string;
  title: string;
  notes: string;
  kind: CalendarKind;
  itemDate: string;
  startTime: string | null;
  endTime: string | null;
  repeat: CalendarRepeat;
  createdAt: string;
  updatedAt: string;
};

/** Validated fields the forms, MCP tools and queries all write. */
export type CalendarItemInput = {
  title: string;
  notes?: string;
  kind: CalendarKind;
  itemDate: string;
  startTime?: string | null;
  endTime?: string | null;
  repeat: CalendarRepeat;
};

export const CALENDAR_KIND_LABELS: Record<CalendarKind, string> = {
  event: "Event",
  reminder: "Reminder",
  habit: "Habit",
  task: "Task",
};

export const CALENDAR_REPEAT_LABELS: Record<CalendarRepeat, string> = {
  none: "One day",
  daily: "Every day",
  weekly: "Every week",
};

export function isCalendarKind(value: string): value is CalendarKind {
  return (CALENDAR_KINDS as readonly string[]).includes(value);
}

export function isCalendarRepeat(value: string): value is CalendarRepeat {
  return (CALENDAR_REPEATS as readonly string[]).includes(value);
}

export function normalizeCalendarKind(value: unknown): CalendarKind {
  const text = String(value ?? "").trim();
  return isCalendarKind(text) ? text : "event";
}

export function normalizeCalendarRepeat(value: unknown): CalendarRepeat {
  const text = String(value ?? "").trim();
  return isCalendarRepeat(text) ? text : "none";
}

export function isIsoDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function normalizeDateKey(value: unknown, fallback: string): string {
  const text = String(value ?? "").trim();
  return isIsoDateKey(text) ? text : fallback;
}

export function isClockTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** `HH:MM` in IST, or null for an all-day item. */
export function normalizeClockTime(value: unknown): string | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (!isClockTime(text)) return null;
  return text;
}

export function normalizeCalendarTitle(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
}

export function normalizeCalendarNotes(value: unknown): string {
  return String(value ?? "").trim().slice(0, 2000);
}

/**
 * A repeating item starts on `itemDate` and moves forward only. A weekly item
 * recurs on the same weekday; `cursor` arithmetic uses UTC noon-free dates,
 * so a DST change can never shift an IST civil date.
 */
export function itemOccursOn(
  item: Pick<CalendarItem, "itemDate" | "repeat">,
  date: string,
): boolean {
  if (!isIsoDateKey(date) || date < item.itemDate) return false;
  if (item.repeat === "daily") return true;
  if (item.repeat === "weekly") {
    const start = Date.parse(`${item.itemDate}T00:00:00Z`);
    const target = Date.parse(`${date}T00:00:00Z`);
    return (target - start) % (7 * 86_400_000) === 0;
  }
  return item.itemDate === date;
}

export type CalendarOccurrence = {
  date: string;
  items: CalendarItem[];
};

/** Expand items across a bounded range, one entry per date that has any. */
export function expandCalendarItems(
  items: readonly CalendarItem[],
  from: string,
  to: string,
): CalendarOccurrence[] {
  if (!isIsoDateKey(from) || !isIsoDateKey(to) || to < from) return [];
  const occurrences: CalendarOccurrence[] = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 400) {
    const dayItems = itemsForDate(items, cursor);
    if (dayItems.length > 0) occurrences.push({ date: cursor, items: dayItems });
    cursor = offsetDay(cursor, 1);
    guard += 1;
  }
  return occurrences;
}

export function itemsForDate(
  items: readonly CalendarItem[],
  date: string,
): CalendarItem[] {
  return items
    .filter((item) => itemOccursOn(item, date))
    .sort(compareCalendarItems);
}

export function compareCalendarItems(a: CalendarItem, b: CalendarItem): number {
  const aTime = a.startTime ?? "99:99";
  const bTime = b.startTime ?? "99:99";
  if (aTime !== bTime) return aTime < bTime ? -1 : 1;
  return a.title.localeCompare(b.title);
}

export function nextCalendarOccurrence(
  items: readonly CalendarItem[],
  from: string,
  days = 60,
): CalendarOccurrence | null {
  let cursor = from;
  for (let index = 0; index < Math.min(days, 400); index += 1) {
    const dayItems = itemsForDate(items, cursor);
    if (dayItems.length > 0) return { date: cursor, items: dayItems };
    cursor = offsetDay(cursor, 1);
  }
  return null;
}

/** e.g. "9:00 am" — the month rail and mobile cards both use this. */
export function formatClockTime(value: string | null, format: CalendarTimeFormat = "12h"): string {
  if (!value || !isClockTime(value)) return "All day";
  if (format === "24h") return value;
  const [hourText, minute] = value.split(":");
  const hour = Number(hourText);
  const suffix = hour < 12 ? "am" : "pm";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${minute} ${suffix}`;
}

export function formatTimeRange(
  item: Pick<CalendarItem, "startTime" | "endTime">,
): string {
  if (!item.startTime) return "All day";
  if (!item.endTime) return formatClockTime(item.startTime);
  return `${formatClockTime(item.startTime)} – ${formatClockTime(item.endTime)}`;
}

/** Number of days in a 1-indexed month, using UTC calendar maths. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** How much of the visible month has elapsed, for the progress ring. */
export function monthProgress(
  year: number,
  month: number,
  today: string,
): { day: number; days: number; percent: number } {
  const days = daysInMonth(year, month);
  const monthKey = `${year}-${String(month).padStart(2, "0")}`;
  let day = 0;
  if (today.startsWith(monthKey)) day = Number(today.slice(8, 10));
  else if (today > `${monthKey}-${String(days).padStart(2, "0")}`) day = days;
  const percent = days > 0 ? Math.round((day / days) * 100) : 0;
  return { day, days, percent: Math.max(0, Math.min(100, percent)) };
}

/** Monday-first week around a date, matching the phone reference strip. */
export function weekDaysAround(today: string): string[] {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const mondayOffset = (weekday + 6) % 7;
  const monday = offsetDay(today, -mondayOffset);
  return Array.from({ length: 7 }, (_, index) => offsetDay(monday, index));
}

export const WEEKDAY_INITIALS = ["M", "T", "W", "T", "F", "S", "S"] as const;
export const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function weekdayInitial(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return WEEKDAY_INITIALS[(weekday + 6) % 7];
}

export function weekdayShort(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return WEEKDAY_SHORT[(weekday + 6) % 7];
}

export function dayNumber(date: string): string {
  return date.slice(8, 10);
}

/** "Fri, 11 Dec" for cards and the next-up row. */
export function formatDateShort(date: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "Friday, 11 December 2026" for the Today heading. */
export function formatDateLong(date: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** Inclusive IST civil-day range as UTC ISO strings, safe for SQL comparisons. */
export function istRangeToUtc(from: string, to: string): { fromIso: string; toIso: string } {
  return {
    fromIso: new Date(`${from}T00:00:00+05:30`).toISOString(),
    toIso: new Date(`${to}T23:59:59.999+05:30`).toISOString(),
  };
}
