import { describe, expect, test } from "bun:test";
import { getDiaryStreak } from "../../src/lib/diary-streak";

// Fixed reference: Wednesday 2026-12-09, 09:00 IST (= 03:30 UTC).
const NOW = new Date("2026-12-09T03:30:00Z");

describe("getDiaryStreak", () => {
  test("an empty diary has no streak", () => {
    const streak = getDiaryStreak([], NOW);
    expect(streak.currentStreak).toBe(0);
    expect(streak.longestStreak).toBe(0);
    expect(streak.todayDone).toBe(false);
  });

  test("writing today starts the streak at one", () => {
    const streak = getDiaryStreak(["2026-12-09T05:00:00.000Z"], NOW);
    expect(streak.currentStreak).toBe(1);
    expect(streak.todayDone).toBe(true);
  });

  test("yesterday only, today not yet written: the run survives until the day ends", () => {
    // 09:00 IST — the day is not over, so a streak that reached yesterday
    // still counts as current. This is the rule that keeps the counter from
    // punishing someone who writes in the evening.
    const streak = getDiaryStreak(["2026-12-08T10:00:00.000Z"], NOW);
    expect(streak.currentStreak).toBe(1);
    expect(streak.todayDone).toBe(false);
  });

  test("a gap older than yesterday breaks the current streak but not the longest", () => {
    const streak = getDiaryStreak(
      ["2026-12-07T10:00:00.000Z", "2026-12-06T10:00:00.000Z", "2026-12-02T10:00:00.000Z"],
      NOW,
    );
    expect(streak.currentStreak).toBe(0); // 12-08 missing → run broken
    expect(streak.longestStreak).toBe(2); // 12-06..12-07
  });

  test("consecutive days count, duplicates collapse", () => {
    const streak = getDiaryStreak(
      [
        "2026-12-09T04:00:00.000Z",
        "2026-12-09T10:00:00.000Z", // same IST day, written twice
        "2026-12-08T10:00:00.000Z",
        "2026-12-07T10:00:00.000Z",
      ],
      NOW,
    );
    expect(streak.currentStreak).toBe(3);
    expect(streak.longestStreak).toBe(3);
  });

  test("a UTC evening timestamp belongs to the next IST day", () => {
    // 2026-12-09 18:30 UTC = 2026-12-10 00:00 IST. Writing "late" credits
    // tomorrow's page, not today's — the Asia/Kolkata rule the whole site uses.
    const streak = getDiaryStreak(["2026-12-09T18:30:00.000Z"], NOW);
    expect(streak.todayDone).toBe(false); // today is still the 9th at 09:00 IST
    expect(streak.currentStreak).toBe(0); // the 10th has not happened yet
    expect(streak.longestStreak).toBe(1);
  });

  test("lastSevenDays runs oldest→newest, ends today, marks done days", () => {
    const streak = getDiaryStreak(["2026-12-09T04:00:00.000Z", "2026-12-05T04:00:00.000Z"], NOW);
    expect(streak.lastSevenDays).toHaveLength(7);
    expect(streak.lastSevenDays[6]!.date).toBe("2026-12-09");
    expect(streak.lastSevenDays[6]!.isToday).toBe(true);
    expect(streak.lastSevenDays[6]!.done).toBe(true);
    expect(streak.lastSevenDays[0]!.date).toBe("2026-12-03");
    expect(streak.lastSevenDays[0]!.done).toBe(false);
    expect(streak.lastSevenDays[2]!.done).toBe(true); // 12-05, the older page
    expect(streak.lastSevenDays.map((day) => day.done)).toEqual([
      false, false, true, false, false, false, true,
    ]);
  });

  test("the longest streak may predate the current run", () => {
    const streak = getDiaryStreak(
      [
        "2026-11-01T10:00:00.000Z",
        "2026-11-02T10:00:00.000Z",
        "2026-11-03T10:00:00.000Z",
        "2026-11-04T10:00:00.000Z",
        "2026-12-09T04:00:00.000Z",
      ],
      NOW,
    );
    expect(streak.currentStreak).toBe(1);
    expect(streak.longestStreak).toBe(4);
  });
});
