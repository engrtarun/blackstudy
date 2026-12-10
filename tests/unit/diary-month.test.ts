import { describe, expect, test } from "bun:test";
import { buildDiaryMonthGrid, moodShort, parseMonthParam } from "../../src/lib/diary-month";

// Fixed reference: Wednesday 2026-12-09, 09:00 IST (= 03:30 UTC).
const NOW = new Date("2026-12-09T03:30:00Z");

describe("parseMonthParam", () => {
  test("accepts YYYY-MM", () => {
    expect(parseMonthParam("2026-02")).toEqual({ year: 2026, month: 2 });
  });

  test("falls back to the current IST month for junk", () => {
    expect(parseMonthParam("not-a-month", NOW)).toEqual({ year: 2026, month: 12 });
    expect(parseMonthParam("2026-13", NOW)).toEqual({ year: 2026, month: 12 });
    expect(parseMonthParam(undefined, NOW)).toEqual({ year: 2026, month: 12 });
  });

  test("the fallback month rolls over in IST, not UTC", () => {
    // 31 March 20:00 UTC is already 1 April 01:30 in India.
    expect(parseMonthParam(undefined, new Date("2026-03-31T20:00:00Z"))).toEqual({
      year: 2026,
      month: 4,
    });
  });
});

describe("buildDiaryMonthGrid", () => {
  test("December 2026 starts on a Tuesday and spans five whole weeks", () => {
    const grid = buildDiaryMonthGrid(2026, 12, [], NOW);
    expect(grid.monthLabel).toBe("December 2026");
    expect(grid.days).toHaveLength(35);
    expect(grid.days[0].date).toBe("2026-11-29");
    expect(grid.days[0].inMonth).toBe(false);
    expect(grid.days[2]).toMatchObject({ date: "2026-12-01", dayOfMonth: 1, inMonth: true });
    expect(grid.days[34]).toMatchObject({ date: "2027-01-02", inMonth: false });
    expect(grid.totalPages).toBe(0);
    expect(grid.daysWritten).toBe(0);
  });

  test("grid cells always start on a Sunday", () => {
    for (const [year, month] of [
      [2026, 2],
      [2026, 4],
      [2026, 12],
      [2024, 2],
    ] as const) {
      const grid = buildDiaryMonthGrid(year, month, [], NOW);
      const first = new Date(`${grid.days[0].date}T12:00:00Z`).getUTCDay();
      expect(first).toBe(0);
      expect(grid.days.length % 7).toBe(0);
    }
  });

  test("counts pages on their IST day, including the UTC-evening rollover", () => {
    // 01 Dec 19:00 UTC = 02 Dec 00:30 IST, so it belongs to the 2nd.
    const grid = buildDiaryMonthGrid(2026, 12, [{ entryDate: "2026-12-01T19:00:00.000Z" }], NOW);
    const dec1 = grid.days.find((day) => day.date === "2026-12-01");
    const dec2 = grid.days.find((day) => day.date === "2026-12-02");
    expect(dec1?.count).toBe(0);
    expect(dec2?.count).toBe(1);
    expect(grid.totalPages).toBe(1);
    expect(grid.daysWritten).toBe(1);
  });

  test("pages outside the displayed month are visible but never counted", () => {
    const grid = buildDiaryMonthGrid(
      2026,
      12,
      [
        { entryDate: "2026-11-30T04:00:00.000Z" },
        { entryDate: "2027-01-01T04:00:00.000Z" },
        { entryDate: "2026-12-05T04:00:00.000Z" },
      ],
      NOW,
    );
    expect(grid.totalPages).toBe(1);
    expect(grid.daysWritten).toBe(1);
    expect(grid.days.find((day) => day.date === "2026-11-30")?.count).toBe(1);
    expect(grid.days.find((day) => day.date === "2027-01-01")?.count).toBe(1);
  });

  test("moods are deduplicated and always ordered by the canonical list", () => {
    const grid = buildDiaryMonthGrid(
      2026,
      12,
      [
        { entryDate: "2026-12-05T04:00:00.000Z", mood: "tough" },
        { entryDate: "2026-12-05T05:00:00.000Z", mood: "great" },
        { entryDate: "2026-12-05T06:00:00.000Z", mood: "great" },
        { entryDate: "2026-12-05T07:00:00.000Z", mood: "sunny" },
        { entryDate: "2026-12-05T08:00:00.000Z", mood: null },
      ],
      NOW,
    );
    const dec5 = grid.days.find((day) => day.date === "2026-12-05");
    expect(dec5?.count).toBe(5);
    expect(dec5?.moods).toEqual(["great", "tough"]);
    expect(dec5?.label).toBe("5 pages · great, tough");
  });

  test("a page without a mood still reports a plain count", () => {
    const grid = buildDiaryMonthGrid(2026, 12, [{ entryDate: "2026-12-05T04:00:00.000Z" }], NOW);
    const dec5 = grid.days.find((day) => day.date === "2026-12-05");
    expect(dec5?.label).toBe("1 page");
    const empty = grid.days.find((day) => day.date === "2026-12-06");
    expect(empty?.label).toBe("No pages");
  });

  test("marks today and steps to the neighbouring months", () => {
    const grid = buildDiaryMonthGrid(2026, 12, [], NOW);
    expect(grid.days.find((day) => day.date === "2026-12-09")?.isToday).toBe(true);
    expect(grid.prev).toEqual({ year: 2026, month: 11, query: "2026-11" });
    expect(grid.next).toEqual({ year: 2027, month: 1, query: "2027-01" });

    const january = buildDiaryMonthGrid(2026, 1, [], NOW);
    expect(january.prev).toEqual({ year: 2025, month: 12, query: "2025-12" });
  });

  test("February in a leap year has 29 days", () => {
    const grid = buildDiaryMonthGrid(2024, 2, [], NOW);
    expect(grid.days.filter((day) => day.inMonth)).toHaveLength(29);
    expect(grid.days).toHaveLength(35); // 1 Feb 2024 is a Thursday
  });
});

describe("moodShort", () => {
  test("maps each known mood to its two-letter chip", () => {
    expect(moodShort("great")).toBe("gr");
    expect(moodShort("good")).toBe("go");
    expect(moodShort("okay")).toBe("ok");
    expect(moodShort("low")).toBe("lo");
    expect(moodShort("tough")).toBe("tu");
  });
});
