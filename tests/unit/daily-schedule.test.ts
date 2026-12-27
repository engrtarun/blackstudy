import { describe, expect, test } from "bun:test";
import {
  candidateSlots,
  findTargetSlot,
  isSlotFilled,
  istDateOf,
  slotInstant,
} from "../../src/lib/daily-schedule";

const TANYA_HOUR_IST = 8; // 08:00 IST = 02:30 UTC
const TARUN_HOUR_IST = 20; // 20:00 IST = 14:30 UTC

describe("daily slot clock", () => {
  test("08:00 IST is 02:30 UTC and 20:00 IST is 14:30 UTC", () => {
    expect(slotInstant("2026-12-27", TANYA_HOUR_IST).toISOString()).toBe("2026-12-27T02:30:00.000Z");
    expect(slotInstant("2026-12-27", TARUN_HOUR_IST).toISOString()).toBe("2026-12-27T14:30:00.000Z");
  });

  test("IST date rolls over before UTC midnight", () => {
    expect(istDateOf(new Date("2026-12-26T19:00:00.000Z"))).toBe("2026-12-27");
    expect(istDateOf(new Date("2026-12-26T18:00:00.000Z"))).toBe("2026-12-26");
  });

  test("candidateSlots returns the window oldest first", () => {
    const now = new Date("2026-12-27T13:52:00.000Z");
    const slots = candidateSlots(now, TANYA_HOUR_IST, 36, 90);
    expect(slots.map((slot) => slot.iso)).toEqual([
      "2026-12-26T02:30:00.000Z",
      "2026-12-27T02:30:00.000Z",
    ]);
  });

  test("isSlotFilled uses a window around the slot", () => {
    // A row caught up with its nominal slot fills that slot.
    expect(isSlotFilled("2026-12-26T14:30:00.000Z", [{ scheduled_for: "2026-12-26T14:30:00.000Z" }])).toBe(true);
    expect(isSlotFilled("2026-12-26T14:30:00.000Z", [{ published_at: "2026-12-26T14:42:00.000Z" }])).toBe(true);
    expect(isSlotFilled("2026-12-26T14:30:00.000Z", [{ scheduled_for: "2026-12-25T14:30:00.000Z" }])).toBe(false);
    expect(isSlotFilled("2026-12-26T14:30:00.000Z", [{ scheduled_for: null, published_at: null }])).toBe(false);
  });

  test("isSlotFilled honours coveredSlots from catch-up state", () => {
    // The catch-up row published at 19:35 IST (14:05Z), outside the missed
    // slot's own window, so only coveredSlots marks the missed slot as done.
    const rows = [{ scheduled_for: null, published_at: "2026-12-27T14:05:00.000Z" }];
    expect(isSlotFilled("2026-12-26T14:30:00.000Z", rows)).toBe(false);
    expect(isSlotFilled("2026-12-26T14:30:00.000Z", rows, ["2026-12-26T14:30:00.000Z"])).toBe(true);
  });
});

describe("findTargetSlot", () => {
  test("catches up the earliest missed slot before pre-generating the next one", () => {
    const now = new Date("2026-12-27T14:00:00.000Z"); // 19:30 IST
    const target = findTargetSlot({
      now,
      hourIST: TARUN_HOUR_IST,
      rows: [], // Dec 26 20:00 IST and Dec 27 20:00 IST are both empty
      catchupHours: 36,
      pregenMinutes: 90,
    });
    expect(target).toEqual({
      iso: "2026-12-26T14:30:00.000Z",
      dateIST: "2026-12-26",
      mode: "immediate",
    });
  });

  test("after a catch-up published inside the next slot's window, nothing more is due", () => {
    // Catch-up for Dec 26 (covered) flipped at 19:35 IST, ten minutes before
    // Tarun's Dec 27 20:00 IST slot. At 19:40 IST that row covers the 20:00
    // slot window, so the run does not publish a second article tonight.
    const target = findTargetSlot({
      now: new Date("2026-12-27T14:10:00.000Z"), // 19:40 IST
      hourIST: TARUN_HOUR_IST,
      rows: [{ scheduled_for: null, published_at: "2026-12-27T14:05:00.000Z" }],
      coveredSlots: ["2026-12-26T14:30:00.000Z"],
      catchupHours: 36,
      pregenMinutes: 90,
    });
    expect(target).toBeNull();
  });

  test("after a morning catch-up, the next slot is still pre-generated in its window", () => {
    const rows = [{ scheduled_for: null, published_at: "2026-12-27T04:35:00.000Z" }]; // 10:05 IST flip
    const coveredSlots = ["2026-12-26T14:30:00.000Z"];
    // 10:30 IST: Dec 27 20:00 IST is still far outside the 90 min look-ahead.
    const morning = findTargetSlot({
      now: new Date("2026-12-27T05:00:00.000Z"),
      hourIST: TARUN_HOUR_IST,
      rows,
      coveredSlots,
      catchupHours: 36,
      pregenMinutes: 90,
    });
    expect(morning).toBeNull();
    // 18:31 IST: Dec 27 20:00 IST enters the pre-gen window -> scheduled.
    const evening = findTargetSlot({
      now: new Date("2026-12-27T13:01:00.000Z"),
      hourIST: TARUN_HOUR_IST,
      rows,
      coveredSlots,
      catchupHours: 36,
      pregenMinutes: 90,
    });
    expect(evening).toEqual({
      iso: "2026-12-27T14:30:00.000Z",
      dateIST: "2026-12-27",
      mode: "scheduled",
    });
  });

  test("returns null when every slot in the window is filled", () => {
    const now = new Date("2026-12-27T13:52:00.000Z");
    const target = findTargetSlot({
      now,
      hourIST: TANYA_HOUR_IST,
      rows: [
        { scheduled_for: "2026-12-26T02:30:00.000Z" },
        { scheduled_for: "2026-12-27T02:30:00.000Z" },
      ],
      catchupHours: 36,
      pregenMinutes: 90,
    });
    expect(target).toBeNull();
  });

  test("pre-generates the next slot inside the pre-gen window", () => {
    const now = new Date("2026-12-27T01:05:00.000Z"); // 06:35 IST
    const target = findTargetSlot({
      now,
      hourIST: TANYA_HOUR_IST,
      rows: [{ scheduled_for: "2026-12-26T02:30:00.000Z" }],
      catchupHours: 36,
      pregenMinutes: 90,
    });
    expect(target).toEqual({ iso: "2026-12-27T02:30:00.000Z", dateIST: "2026-12-27", mode: "scheduled" });
  });

  test("missed slot older than the catch-up window is not resurrected", () => {
    const now = new Date("2026-12-29T00:00:00.000Z");
    const target = findTargetSlot({
      now,
      hourIST: TANYA_HOUR_IST,
      rows: [{ scheduled_for: "2026-12-27T02:30:00.000Z" }],
      catchupHours: 36,
      pregenMinutes: 90,
    });
    // Window starts 2026-12-27T12:00Z; Dec 28 02:30Z is the earliest empty slot.
    expect(target).toEqual({ iso: "2026-12-28T02:30:00.000Z", dateIST: "2026-12-28", mode: "immediate" });
  });

  test("force ignores filled slots and publishes an extra article now", () => {
    const now = new Date("2026-12-27T13:52:00.000Z");
    const target = findTargetSlot({
      now,
      hourIST: TANYA_HOUR_IST,
      rows: [
        { scheduled_for: "2026-12-26T02:30:00.000Z" },
        { scheduled_for: "2026-12-27T02:30:00.000Z" },
      ],
      catchupHours: 36,
      pregenMinutes: 90,
      force: true,
    });
    expect(target?.mode).toBe("immediate");
    expect(target?.forced).toBe(true);
    expect(target?.iso).toBe("2026-12-27T13:55:00.000Z");
    expect(target?.dateIST).toBe("2026-12-27");
  });
});
