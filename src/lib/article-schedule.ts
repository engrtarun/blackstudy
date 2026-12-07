/**
 * Scheduling helpers shared by the editor, the article page and the cron job.
 *
 * Rule: the database stores UTC ISO. The editor accepts an IST wall-clock
 * value because every reader here is in India; no browser timezone detection
 * is involved, so a laptop set to another zone cannot move the slot.
 */

export const IST_OFFSET_MINUTES = 330;
export const MIN_SCHEDULE_LEAD_MINUTES = 5;
export const MAX_SCHEDULE_AHEAD_DAYS = 365;

export function parseScheduledFor(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function validateScheduledFor(
  value: string,
  now: number = Date.now(),
): { ok: true; iso: string } | { ok: false; error: string } {
  const date = parseScheduledFor(value);
  if (!date) return { ok: false, error: "Pick a valid date and time." };
  const lead = date.getTime() - now;
  if (lead < MIN_SCHEDULE_LEAD_MINUTES * 60_000) {
    return { ok: false, error: `Pick a time at least ${MIN_SCHEDULE_LEAD_MINUTES} minutes from now.` };
  }
  if (lead > MAX_SCHEDULE_AHEAD_DAYS * 86_400_000) {
    return { ok: false, error: "Pick a time within the next year." };
  }
  return { ok: true, iso: date.toISOString() };
}

/** "07 Dec 2026, 7:00 am IST" or null when the value is missing/invalid. */
export function formatIstDateTime(value: string | null | undefined): string | null {
  const date = parseScheduledFor(value);
  if (!date) return null;
  const formatted = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
  return `${formatted} IST`;
}

/** ISO -> `YYYY-MM-DDTHH:mm` in IST, the value a datetime-local expects. */
export function toIstInputValue(value: string | null | undefined): string {
  const date = parseScheduledFor(value);
  if (!date) return "";
  const shifted = new Date(date.getTime() + IST_OFFSET_MINUTES * 60_000);
  return shifted.toISOString().slice(0, 16);
}

/** `YYYY-MM-DDTHH:mm` (IST wall clock) -> UTC ISO. */
export function fromIstInputValue(value: string): string | null {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) return null;
  const date = new Date(`${trimmed}:00+05:30`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function scheduleIntentLabel(status: string): string {
  if (status === "scheduled") return "Reschedule";
  if (status === "pending") return "Update request";
  return "Schedule";
}

/**
 * True when a requested slot is still ahead of `now`. Lives here so the
 * moderation list can pick its button label without calling `Date.now()`
 * inside render, which `react-hooks/purity` rejects.
 */
export function isFutureSlot(value: string | null | undefined, now: number = Date.now()): boolean {
  const date = parseScheduledFor(value);
  return date !== null && date.getTime() > now;
}

export function articleStatusMessage(input: {
  status: string;
  scheduledFor: string | null;
  rejectionReason?: string | null;
}): string | null {
  const when = formatIstDateTime(input.scheduledFor);
  switch (input.status) {
    case "scheduled":
      return when
        ? `Scheduled for ${when}. Only you can see this page until then.`
        : "Scheduled. The publish time is missing, so the cron job will not pick it up.";
    case "pending":
      return when
        ? `Waiting for admin approval. If it is approved before ${when}, it goes live then. If approval comes later, it publishes immediately.`
        : "Submitted for admin moderation. Only you can preview this page until it is approved.";
    case "rejected":
      return `Returned by moderation${input.rejectionReason ? `: ${input.rejectionReason}` : "."}`;
    case "draft":
      return "Private draft. Only you can see this page until you submit or publish it.";
    default:
      return null;
  }
}
