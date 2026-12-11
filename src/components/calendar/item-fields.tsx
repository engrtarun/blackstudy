import {
  CALENDAR_KINDS,
  CALENDAR_KIND_LABELS,
  CALENDAR_REPEATS,
  CALENDAR_REPEAT_LABELS,
  type CalendarItem,
  type CalendarKind,
} from "@/lib/calendar-items";
import { cn } from "@/lib/utils";

export const inputClass =
  "w-full rounded-lg border border-[var(--cal-card-line)] bg-[var(--cal-card)] px-3 py-2 text-sm text-[var(--cal-ink)] placeholder:text-[var(--cal-dim)] focus:border-[var(--cal-danger)] focus:outline-none focus:ring-2 focus:ring-[var(--cal-focus)]";

/** Shared create/edit fields, so the two forms can never drift apart. */
export function CalendarItemFields({
  item,
  defaultDate,
  defaultKind = "reminder",
  compact = false,
}: {
  item?: CalendarItem;
  defaultDate: string;
  defaultKind?: CalendarKind;
  compact?: boolean;
}) {
  return (
    <div className={cn("grid gap-3", compact ? "grid-cols-1" : "sm:grid-cols-2")}>
      <label className="block sm:col-span-2">
        <span className="label text-muted">Title</span>
        <input
          name="title"
          required
          maxLength={120}
          defaultValue={item?.title ?? ""}
          placeholder="Revise DBMS unit 3"
          className={cn(inputClass, "mt-1")}
        />
      </label>

      <label className="block">
        <span className="label text-muted">Type</span>
        <select
          name="kind"
          defaultValue={item?.kind ?? defaultKind}
          className={cn(inputClass, "mt-1")}
        >
          {CALENDAR_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {CALENDAR_KIND_LABELS[kind]}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="label text-muted">Date</span>
        <input
          type="date"
          name="itemDate"
          required
          defaultValue={item?.itemDate ?? defaultDate}
          className={cn(inputClass, "mt-1")}
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="label text-muted">Start</span>
          <input
            type="time"
            name="startTime"
            defaultValue={item?.startTime ?? ""}
            className={cn(inputClass, "mt-1")}
          />
        </label>
        <label className="block">
          <span className="label text-muted">End</span>
          <input
            type="time"
            name="endTime"
            defaultValue={item?.endTime ?? ""}
            className={cn(inputClass, "mt-1")}
          />
        </label>
      </div>

      <label className="block">
        <span className="label text-muted">Repeat</span>
        <select
          name="repeat"
          defaultValue={item?.repeat ?? "none"}
          className={cn(inputClass, "mt-1")}
        >
          {CALENDAR_REPEATS.map((repeat) => (
            <option key={repeat} value={repeat}>
              {CALENDAR_REPEAT_LABELS[repeat]}
            </option>
          ))}
        </select>
      </label>

      <label className="block sm:col-span-2">
        <span className="label text-muted">Note (optional)</span>
        <textarea
          name="notes"
          rows={2}
          maxLength={2000}
          defaultValue={item?.notes ?? ""}
          placeholder="Chapter 4, pages 90–120"
          className={cn(inputClass, "mt-1 resize-y")}
        />
      </label>
    </div>
  );
}
