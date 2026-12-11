import { FileClock } from "lucide-react";
import { formatClockTime, formatDateShort } from "@/lib/calendar-items";
import type { CalendarArticleSlot } from "@/lib/calendar-articles";
import { cn } from "@/lib/utils";

/** Read-only view of the owner's scheduled article slots. */
export function ScheduledArticlesCard({
  slots,
  today,
  className,
}: {
  slots: readonly CalendarArticleSlot[];
  today: string;
  className?: string;
}) {
  const upcoming = slots.filter((slot) => slot.date >= today).slice(0, 6);

  return (
    <section
      aria-labelledby="scheduled-articles-heading"
      className={cn(
        "rounded-xl border border-[var(--cal-card-line)] bg-[var(--cal-card)] p-4 shadow-[var(--cal-shadow)]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="scheduled-articles-heading"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--cal-ink)]"
        >
          <FileClock className="size-3.5 text-[#3f6fbf]" aria-hidden />
          Scheduled articles
        </h2>
      </div>

      {upcoming.length === 0 ? (
        <p className="mt-2.5 text-xs leading-5 text-[var(--cal-muted)]">
          No article is queued. Use the Creator MCP or the editor to schedule one;
          it will appear here with its IST time.
        </p>
      ) : (
        <ol className="mt-2.5 space-y-1.5">
          {upcoming.map((slot) => (
            <li
              key={slot.id}
              className="rounded-lg border border-[var(--cal-line-soft)] bg-[var(--cal-soft)] px-2.5 py-2"
            >
              <p className="truncate text-[13px] text-[var(--cal-ink)]">{slot.title}</p>
              <p className="mt-0.5 text-[9px] uppercase tracking-[0.08em] text-[var(--cal-faint)]">
                {formatDateShort(slot.date)} · {formatClockTime(slot.time)}
                {slot.status === "pending" ? " · pending review" : " · scheduled"}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
