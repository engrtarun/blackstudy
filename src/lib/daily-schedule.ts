/**
 * Pure slot planning for the daily article pipeline (`scripts/daily-article.mjs`).
 *
 * The pipeline used to pick only the next future slot, so any run that failed
 * or was skipped left a permanent gap in the feed. Planning now looks at a
 * window around "now":
 * - the earliest empty slot already in the past (within the catch-up window)
 *   is caught up immediately, so missed slots self-heal on the next tick;
 * - the next empty slot inside the pre-generation window is scheduled ahead.
 *
 * No I/O lives here so the rules can be unit-tested without D1 or wrangler.
 */

const IST_MS = 5.5 * 3600 * 1000;
const MINUTE_MS = 60 * 1000;

export type SlotRow = {
  scheduled_for?: string | null;
  published_at?: string | null;
};

export type SlotCandidate = {
  /** UTC ISO instant of the author's IST wall-clock slot. */
  iso: string;
  /** IST calendar date (`YYYY-MM-DD`) the slot belongs to. */
  dateIST: string;
};

export type TargetSlot = SlotCandidate & {
  mode: "scheduled" | "immediate";
  forced?: boolean;
};

/** UTC instant of `hourIST:00` IST on an IST calendar date (`YYYY-MM-DD`). */
export function slotInstant(istDate: string, hourIST: number): Date {
  const [year, month, day] = istDate.split("-").map(Number);
  return new Date(Date.UTC(year!, month! - 1, day!, hourIST, 0, 0) - IST_MS);
}

export function istDateOf(date: Date): string {
  return new Date(date.getTime() + IST_MS).toISOString().slice(0, 10);
}

export function shiftIstDate(istDate: string, days: number): string {
  const [year, month, day] = istDate.split("-").map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + days)).toISOString().slice(0, 10);
}

/** Candidate slots in `[now - lookbackHours, now + lookaheadMinutes]`, oldest first. */
export function candidateSlots(
  now: Date,
  hourIST: number,
  lookbackHours: number,
  lookaheadMinutes: number,
): SlotCandidate[] {
  const lo = now.getTime() - lookbackHours * 3600 * 1000;
  const hi = now.getTime() + lookaheadMinutes * MINUTE_MS;
  const todayIST = istDateOf(now);
  const out: SlotCandidate[] = [];
  for (let offset = -Math.ceil(lookbackHours / 24) - 2; offset <= 2; offset += 1) {
    const instant = slotInstant(shiftIstDate(todayIST, offset), hourIST);
    if (instant.getTime() >= lo && instant.getTime() <= hi) {
      out.push({ iso: instant.toISOString(), dateIST: istDateOf(instant) });
    }
  }
  out.sort((a, b) => Date.parse(a.iso) - Date.parse(b.iso));
  return out;
}

/**
 * A slot counts as filled when
 * - a row's scheduled/published time sits inside its window, or
 * - the pipeline already recorded the slot in `coveredSlots` after inserting a
 *   catch-up row. A catch-up row publishes a few minutes after insert, so its
 *   `published_at` can land outside the missed slot's window (or inside the
 *   next slot's window); `coveredSlots` is what stops a second catch-up for the
 *   same missed slot.
 */
export function isSlotFilled(
  slotIso: string,
  rows: SlotRow[],
  coveredSlots: string[] = [],
): boolean {
  const t = Date.parse(slotIso);
  const lo = t - 30 * MINUTE_MS;
  const hi = t + 45 * MINUTE_MS;
  if (
    coveredSlots.some((value) => {
      const at = Date.parse(value);
      return Number.isFinite(at) && Math.abs(at - t) <= MINUTE_MS;
    })
  ) {
    return true;
  }
  return rows.some((row) => {
    for (const value of [row.scheduled_for, row.published_at]) {
      const at = value ? Date.parse(value) : NaN;
      if (Number.isFinite(at) && at >= lo && at <= hi) return true;
    }
    return false;
  });
}

/**
 * Decide what a run should write.
 * - catch-up: earliest empty slot already in the past -> `immediate`
 * - pre-generate: next empty slot inside the pre-gen window -> `scheduled`
 * - `force`: ignore filled slots; take the next future slot inside the window
 *   if one exists, otherwise publish one extra article right now.
 */
export function findTargetSlot(input: {
  now: Date;
  hourIST: number;
  rows: SlotRow[];
  /** Nominal slots already covered by a catch-up insert (from D1 state). */
  coveredSlots?: string[];
  catchupHours: number;
  pregenMinutes: number;
  force?: boolean;
}): TargetSlot | null {
  const {
    now,
    hourIST,
    rows,
    coveredSlots = [],
    catchupHours,
    pregenMinutes,
    force = false,
  } = input;
  const slots = candidateSlots(now, hourIST, catchupHours, pregenMinutes);
  const empty = slots.filter((slot) => !isSlotFilled(slot.iso, rows, coveredSlots));
  if (!force) {
    const slot = empty[0];
    if (!slot) return null;
    return {
      ...slot,
      mode: Date.parse(slot.iso) <= now.getTime() ? "immediate" : "scheduled",
    };
  }
  const future = empty.find((slot) => Date.parse(slot.iso) > now.getTime() + 20 * MINUTE_MS);
  if (future) return { ...future, mode: "scheduled" };
  return {
    iso: new Date(now.getTime() + 3 * MINUTE_MS).toISOString(),
    dateIST: istDateOf(now),
    mode: "immediate",
    forced: true,
  };
}
