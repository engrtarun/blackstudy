import { Check, Circle } from "lucide-react";
import type { CalendarCheck } from "@/db/calendar-queries";
import {
  CALENDAR_REPEAT_LABELS,
  formatClockTime,
  itemOccursOn,
  type CalendarItem,
} from "@/lib/calendar-items";
import { toggleCalendarItemAction } from "@/lib/actions/calendar";
import { cn } from "@/lib/utils";

/** Today's habits and tasks, checked off in place. */
export function HabitsCard({
  items,
  checks,
  today,
  addHref = "#calendar-add",
  className,
}: {
  items: readonly CalendarItem[];
  checks: readonly CalendarCheck[];
  today: string;
  addHref?: string;
  className?: string;
}) {
  const due = items.filter(
    (item) =>
      (item.kind === "habit" || item.kind === "task") && itemOccursOn(item, today),
  );
  const done = new Set(
    checks.filter((check) => check.checkDate === today).map((check) => check.itemId),
  );

  return (
    <section
      aria-labelledby="habits-heading"
      className={cn(
        "rounded-xl border border-[var(--cal-card-line)] bg-[var(--cal-card)] p-4 shadow-[var(--cal-shadow)]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="habits-heading" className="text-sm font-semibold text-[var(--cal-ink)]">
          Habits &amp; tasks
        </h2>
        <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--cal-faint)]">
          {done.size}/{due.length}
        </span>
      </div>

      {due.length === 0 ? (
        <p className="mt-2.5 text-xs leading-5 text-[var(--cal-muted)]">
          No habits due today.{" "}
          <a href={addHref} className="text-[var(--cal-ink)] underline underline-offset-4">
            Add a reminder or habit
          </a>{" "}
          and pick Habit to start a streak.
        </p>
      ) : (
        <ul className="mt-2 space-y-0.5">
          {due.map((item) => {
            const checked = done.has(item.id);
            return (
              <li key={item.id}>
                <form action={toggleCalendarItemAction}>
                  <input type="hidden" name="itemId" value={item.id} />
                  <input type="hidden" name="date" value={today} />
                  <input type="hidden" name="checked" value={checked ? "0" : "1"} />
                  <button
                    type="submit"
                    aria-pressed={checked}
                    className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1.5 text-left transition-colors hover:bg-[var(--cal-hover)]"
                  >
                    {checked ? (
                      <span className="inline-flex size-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--cal-solid)] text-[var(--cal-solid-ink)]">
                        <Check className="size-3" aria-hidden />
                      </span>
                    ) : (
                      <Circle className="size-[18px] shrink-0 text-[var(--cal-line-dashed)]" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-[13px] text-[var(--cal-ink)]",
                          checked && "text-[var(--cal-faint)] line-through",
                        )}
                      >
                        {item.title}
                      </span>
                      <span className="block text-[9px] uppercase tracking-[0.08em] text-[var(--cal-dim)]">
                        {item.startTime ? `${formatClockTime(item.startTime)} · ` : ""}
                        {CALENDAR_REPEAT_LABELS[item.repeat]}
                      </span>
                    </span>
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
