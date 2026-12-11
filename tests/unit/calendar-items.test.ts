import { describe, expect, test } from "bun:test";
import {
  expandCalendarItems,
  formatClockTime,
  formatTimeRange,
  isClockTime,
  isIsoDateKey,
  itemOccursOn,
  itemsForDate,
  monthProgress,
  nextCalendarOccurrence,
  normalizeClockTime,
  normalizeDateKey,
  normalizeCalendarTitle,
  weekDaysAround,
  istRangeToUtc,
  type CalendarItem,
} from "../../src/lib/calendar-items";

function item(overrides: Partial<CalendarItem> = {}): CalendarItem {
  return {
    id: "item-1",
    title: "Revise DBMS",
    notes: "",
    kind: "reminder",
    itemDate: "2026-12-11",
    startTime: "09:00",
    endTime: "10:30",
    repeat: "none",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("calendar validation", () => {
  test("accepts real ISO dates and rejects impossible ones", () => {
    expect(isIsoDateKey("2028-02-29")).toBe(true);
    expect(isIsoDateKey("2027-02-29")).toBe(false);
    expect(isIsoDateKey("2026-13-01")).toBe(false);
    expect(isIsoDateKey("11-12-2026")).toBe(false);
    expect(normalizeDateKey("nope", "2026-12-11")).toBe("2026-12-11");
  });

  test("clock times are strict 24-hour IST strings", () => {
    expect(isClockTime("00:00")).toBe(true);
    expect(isClockTime("23:59")).toBe(true);
    expect(isClockTime("24:00")).toBe(false);
    expect(isClockTime("9:00")).toBe(false);
    expect(normalizeClockTime(" 18:05 ")).toBe("18:05");
    expect(normalizeClockTime("")).toBeNull();
    expect(normalizeClockTime("7pm")).toBeNull();
  });

  test("titles collapse whitespace and cap at 120 characters", () => {
    expect(normalizeCalendarTitle("  Read   chapter   4 ")).toBe("Read chapter 4");
    expect(normalizeCalendarTitle("x".repeat(200))).toHaveLength(120);
  });
});

describe("calendar formatting", () => {
  test("formats 12-hour and 24-hour clock strings", () => {
    expect(formatClockTime("00:05")).toBe("12:05 am");
    expect(formatClockTime("09:00")).toBe("9:00 am");
    expect(formatClockTime("12:30")).toBe("12:30 pm");
    expect(formatClockTime("18:45")).toBe("6:45 pm");
    expect(formatClockTime("18:45", "24h")).toBe("18:45");
    expect(formatClockTime(null)).toBe("All day");
  });

  test("time ranges fall back cleanly when an end is missing", () => {
    expect(formatTimeRange({ startTime: "09:00", endTime: "10:30" })).toBe(
      "9:00 am – 10:30 am",
    );
    expect(formatTimeRange({ startTime: "09:00", endTime: null })).toBe("9:00 am");
    expect(formatTimeRange({ startTime: null, endTime: null })).toBe("All day");
  });
});

describe("recurrence", () => {
  test("a one-off item exists only on its own date", () => {
    const once = item();
    expect(itemOccursOn(once, "2026-12-11")).toBe(true);
    expect(itemOccursOn(once, "2026-12-12")).toBe(false);
    expect(itemOccursOn(once, "2026-12-10")).toBe(false);
  });

  test("daily items start on their date and never move backwards", () => {
    const daily = item({ repeat: "daily" });
    expect(itemOccursOn(daily, "2026-12-10")).toBe(false);
    expect(itemOccursOn(daily, "2026-12-11")).toBe(true);
    expect(itemOccursOn(daily, "2027-03-01")).toBe(true);
  });

  test("weekly items keep the starting weekday across a year boundary", () => {
    const weekly = item({ itemDate: "2026-12-07", repeat: "weekly" }); // Monday
    expect(itemOccursOn(weekly, "2026-12-14")).toBe(true);
    expect(itemOccursOn(weekly, "2027-01-04")).toBe(true);
    expect(itemOccursOn(weekly, "2027-01-05")).toBe(false);
    expect(itemOccursOn(weekly, "2026-12-08")).toBe(false);
  });

  test("itemsForDate sorts timed items before all-day and then by title", () => {
    const sorted = itemsForDate(
      [
        item({ id: "all-day", title: "Zeta", startTime: null }),
        item({ id: "late", title: "Beta", startTime: "18:00" }),
        item({ id: "early", title: "Alpha", startTime: "09:00" }),
      ],
      "2026-12-11",
    ).map((entry) => entry.id);
    expect(sorted).toEqual(["early", "late", "all-day"]);
  });

  test("expandCalendarItems keeps only dates with occurrences", () => {
    const daily = item({ repeat: "daily", itemDate: "2026-12-11" });
    const expanded = expandCalendarItems([daily], "2026-12-10", "2026-12-13");
    expect(expanded.map((entry) => entry.date)).toEqual([
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
    expect(expandCalendarItems([daily], "2026-12-13", "2026-12-10")).toEqual([]);
  });

  test("nextCalendarOccurrence stops at the first date with items", () => {
    const weekly = item({ itemDate: "2026-12-14", repeat: "weekly" });
    expect(nextCalendarOccurrence([weekly], "2026-12-11", 10)).toMatchObject({
      date: "2026-12-14",
    });
    expect(nextCalendarOccurrence([weekly], "2026-12-11", 2)).toBeNull();
  });
});

describe("calendar maths", () => {
  test("weekDaysAround is Monday-first", () => {
    expect(weekDaysAround("2026-12-11")).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
    expect(weekDaysAround("2026-12-13")[0]).toBe("2026-12-07");
  });

  test("monthProgress counts elapsed days and clamps outside the month", () => {
    expect(monthProgress(2026, 12, "2026-12-11")).toEqual({
      day: 11,
      days: 31,
      percent: 35,
    });
    expect(monthProgress(2027, 2, "2026-12-11")).toEqual({
      day: 0,
      days: 28,
      percent: 0,
    });
    expect(monthProgress(2026, 11, "2026-12-11")).toEqual({
      day: 30,
      days: 30,
      percent: 100,
    });
  });

  test("IST day range becomes a UTC ISO window", () => {
    expect(istRangeToUtc("2026-12-11", "2026-12-11")).toEqual({
      fromIso: "2026-12-10T18:30:00.000Z",
      toIso: "2026-12-11T18:29:59.999Z",
    });
  });
});
