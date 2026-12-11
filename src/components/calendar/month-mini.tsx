import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { itemsForDate, type CalendarItem } from "@/lib/calendar-items";
import type { Festival } from "@/lib/festivals";
import { cn } from "@/lib/utils";

type MiniDay = {
  date: string;
  dayOfMonth: number;
  inMonth: boolean;
  isToday: boolean;
  festivals: Festival[];
};

/**
 * Flat mini-month for the desktop left rail, matching the Work OS reference:
 * bare weekday initials, small numerals, a red today block and tiny dots.
 */
export function MonthMini({
  days,
  weekdayLabels,
  monthLabel,
  prevQuery,
  nextQuery,
  items,
}: {
  days: readonly MiniDay[];
  weekdayLabels: readonly string[];
  monthLabel: string;
  prevQuery: string;
  nextQuery: string;
  items: readonly CalendarItem[];
}) {
  return (
    <section aria-label={`${monthLabel} mini calendar`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--cal-ink)]">
          {monthLabel}
        </h2>
        <div className="flex items-center gap-0.5">
          <Link
            href={`/calendar?month=${prevQuery}#month`}
            aria-label="Previous month"
            className="rounded-md p-1 text-[var(--cal-faint)] transition-colors hover:bg-[var(--cal-card)] hover:text-[var(--cal-ink)]"
          >
            <ChevronLeft className="size-3.5" aria-hidden />
          </Link>
          <Link
            href={`/calendar?month=${nextQuery}#month`}
            aria-label="Next month"
            className="rounded-md p-1 text-[var(--cal-faint)] transition-colors hover:bg-[var(--cal-card)] hover:text-[var(--cal-ink)]"
          >
            <ChevronRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-y-1 text-center">
        {weekdayLabels.map((label) => (
          <span
            key={label}
            className="pb-1 text-[9px] font-medium uppercase tracking-[0.06em] text-[var(--cal-dim)]"
          >
            {label.slice(0, 2)}
          </span>
        ))}
        {days.map((day) => {
          const ownItems = day.inMonth ? itemsForDate(items, day.date).length : 0;
          return (
            <Link
              key={day.date}
              href={`/calendar?month=${day.date.slice(0, 7)}#day-${day.date}`}
              aria-label={`${day.date}${
                day.festivals.length
                  ? `: ${day.festivals.map((festival) => festival.name).join(", ")}`
                  : ""
              }`}
              className={cn(
                "relative mx-auto flex size-7 flex-col items-center justify-center rounded-md text-[11px] leading-none transition-colors",
                day.inMonth
                  ? "text-[var(--cal-ink)] hover:bg-[var(--cal-card)]"
                  : "text-[var(--cal-disabled)] opacity-60",
                day.isToday &&
                  "bg-[var(--cal-danger)] font-semibold text-[var(--cal-danger-ink)] hover:bg-[var(--cal-danger)]",
              )}
            >
              <span className="tabular-nums">{day.dayOfMonth}</span>
              <span className="absolute bottom-0.5 flex h-1 items-center gap-0.5">
                {day.festivals.slice(0, 3).map((festival) => (
                  <span
                    key={festival.id}
                    className={cn(
                      "size-1 rounded-full",
                      day.isToday
                        ? "bg-[var(--cal-danger-ink)]"
                        : festival.kind === "hindu"
                          ? "bg-[var(--cal-danger)]"
                          : festival.kind === "national"
                            ? "bg-[#5c7a46]"
                            : "bg-[#3f6fbf]",
                    )}
                  />
                ))}
                {ownItems > 0 && day.festivals.length === 0 ? (
                  <span
                    className={cn(
                      "size-1 rounded-full",
                      day.isToday ? "bg-[var(--cal-danger-ink)]" : "bg-[var(--cal-dot)]",
                    )}
                  />
                ) : null}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
