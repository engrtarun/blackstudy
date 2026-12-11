import { describe, expect, test } from "bun:test";
import {
  ALL_FESTIVALS,
  FESTIVAL_COVERAGE,
  buildFestivalMonth,
  festivalKindLabel,
  festivalsInMonth,
  festivalsOn,
  isCoveredYear,
  parseFestivalMonthParam,
  upcomingFestivals,
} from "../../src/lib/festivals";

// Fixed reference: Wednesday 2026-12-09, 09:00 IST (= 03:30 UTC).
const NOW = new Date("2026-12-09T03:30:00Z");

describe("festival lookup", () => {
  test("finds Diwali on its IST civil date", () => {
    const items = festivalsOn("2026-11-08");
    expect(items.map((item) => item.name)).toContain("Diwali");
    expect(items.map((item) => item.name)).toContain("Narak Chaturdashi");
    expect(items.every((item) => item.kind === "hindu")).toBe(true);
  });

  test("finds generated international observances in every covered year", () => {
    for (const year of [2026, 2027, 2028]) {
      expect(festivalsOn(`${year}-06-21`).map((item) => item.name)).toContain(
        "International Yoga Day",
      );
      expect(festivalsOn(`${year}-12-25`).map((item) => item.name)).toContain(
        "Christmas",
      );
    }
  });

  test("finds a Hindu festival on a 2028 date", () => {
    expect(
      festivalsOn("2028-03-27").some((item) => item.name.includes("Gudi Padwa")),
    ).toBe(true);
  });

  test("accepts a Date and resolves it in IST", () => {
    // 07 Nov 2026 20:00 UTC is already 08 Nov 00:30 IST — Diwali's civil date.
    expect(festivalsOn(new Date("2026-11-07T20:00:00Z")).map((item) => item.name)).toContain(
      "Diwali",
    );
  });

  test("upcoming festivals start after today and stay in order", () => {
    const next = upcomingFestivals("2026-12-21", 2);
    expect(next[0]).toMatchObject({ date: "2026-12-23", name: "Dattatreya Jayanti" });
    expect(next[1]).toMatchObject({ date: "2026-12-25", name: "Christmas" });
  });

  test("month lookup keeps only that month", () => {
    const march = festivalsInMonth(2027, 3);
    expect(march.every((item) => item.date.startsWith("2027-03-"))).toBe(true);
    expect(march.map((item) => item.name)).toContain("Holika Dahan");
    expect(march.map((item) => item.name)).toContain("Holi");
    expect(march.map((item) => item.name)).toContain("International Women's Day");
  });

  test("labels each kind", () => {
    expect(festivalKindLabel("hindu")).toBe("Hindu & Indian");
    expect(festivalKindLabel("national")).toBe("National");
    expect(festivalKindLabel("international")).toBe("International");
  });
});

describe("festival dataset integrity", () => {
  test("every date is a real ISO date inside the covered years", () => {
    expect(isCoveredYear(FESTIVAL_COVERAGE.from)).toBe(true);
    expect(isCoveredYear(FESTIVAL_COVERAGE.to)).toBe(true);
    expect(isCoveredYear(FESTIVAL_COVERAGE.to + 1)).toBe(false);

    for (const item of ALL_FESTIVALS) {
      expect(item.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const parsed = new Date(`${item.date}T12:00:00Z`);
      expect(Number.isNaN(parsed.getTime())).toBe(false);
      expect(parsed.toISOString().slice(0, 10)).toBe(item.date);
      expect(Number(item.date.slice(0, 4))).toBeGreaterThanOrEqual(FESTIVAL_COVERAGE.from);
      expect(Number(item.date.slice(0, 4))).toBeLessThanOrEqual(FESTIVAL_COVERAGE.to);
    }
  });

  test("ids are unique across dates, names and years", () => {
    const ids = ALL_FESTIVALS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test("every month in 2026–2028 carries at least one marker", () => {
    for (let year = FESTIVAL_COVERAGE.from; year <= FESTIVAL_COVERAGE.to; year += 1) {
      for (let month = 1; month <= 12; month += 1) {
        expect(festivalsInMonth(year, month).length).toBeGreaterThan(0);
      }
    }
  });

  test("all three kinds exist", () => {
    for (const kind of ["hindu", "national", "international"] as const) {
      expect(ALL_FESTIVALS.some((item) => item.kind === kind)).toBe(true);
    }
  });
});

describe("parseFestivalMonthParam", () => {
  test("accepts YYYY-MM and falls back to the IST month", () => {
    expect(parseFestivalMonthParam("2027-02")).toEqual({ year: 2027, month: 2 });
    expect(parseFestivalMonthParam("nope", NOW)).toEqual({ year: 2026, month: 12 });
    expect(parseFestivalMonthParam("2026-13", NOW)).toEqual({ year: 2026, month: 12 });
    expect(parseFestivalMonthParam(undefined, NOW)).toEqual({ year: 2026, month: 12 });
  });

  test("the fallback rolls over in IST, not UTC", () => {
    expect(parseFestivalMonthParam(undefined, new Date("2026-03-31T20:00:00Z"))).toEqual({
      year: 2026,
      month: 4,
    });
  });
});

describe("buildFestivalMonth", () => {
  test("December 2026 spans five whole weeks and marks today", () => {
    const grid = buildFestivalMonth(2026, 12, NOW);
    expect(grid.monthLabel).toBe("December 2026");
    expect(grid.days).toHaveLength(35);
    expect(grid.days[0].date).toBe("2026-11-29");
    expect(grid.days[0].festivals).toEqual([]);
    expect(grid.days.filter((day) => day.inMonth)).toHaveLength(31);
    expect(grid.days.find((day) => day.date === "2026-12-09")?.isToday).toBe(true);
    expect(grid.days.find((day) => day.date === "2026-12-25")?.festivals.map((item) => item.name)).toContain(
      "Christmas",
    );
    expect(grid.prevQuery).toBe("2026-11");
    expect(grid.nextQuery).toBe("2027-01");
    expect(grid.covered).toBe(true);
  });

  test("February 2028 has 29 in-month cells", () => {
    const grid = buildFestivalMonth(2028, 2, NOW);
    expect(grid.days.filter((day) => day.inMonth)).toHaveLength(29);
    expect(grid.days.length % 7).toBe(0);
  });

  test("a year outside the dataset is flagged and carries no markers", () => {
    const grid = buildFestivalMonth(2032, 1, NOW);
    expect(grid.covered).toBe(false);
    expect(grid.festivals).toEqual([]);
    expect(grid.days.every((day) => day.festivals.length === 0)).toBe(true);
  });
});
