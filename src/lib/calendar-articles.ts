import { dayKey } from "@/lib/diary-streak";

/** A scheduled article, as stored in `articles`, reduced for the calendar. */
export type ScheduledArticleRow = {
  id: string;
  slug: string;
  title: string;
  status: "scheduled" | "pending";
  scheduledFor: string;
};

export type CalendarArticleSlot = ScheduledArticleRow & {
  /** IST civil date. */
  date: string;
  /** IST 24-hour clock, e.g. "09:00". */
  time: string;
  startsAt: number;
};

export function toCalendarArticleSlot(
  row: ScheduledArticleRow,
): CalendarArticleSlot | null {
  const startsAt = Date.parse(row.scheduledFor);
  if (Number.isNaN(startsAt)) return null;
  const date = dayKey(row.scheduledFor);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(startsAt));
  return { ...row, date, time, startsAt };
}

export function toCalendarArticleSlots(
  rows: readonly ScheduledArticleRow[],
): CalendarArticleSlot[] {
  return rows
    .map(toCalendarArticleSlot)
    .filter((slot): slot is CalendarArticleSlot => slot !== null)
    .sort((a, b) => a.startsAt - b.startsAt);
}

export function articleSlotsForDate(
  slots: readonly CalendarArticleSlot[],
  date: string,
): CalendarArticleSlot[] {
  return slots.filter((slot) => slot.date === date);
}
