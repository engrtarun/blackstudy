import { ArrowUpRight } from "lucide-react";
import type { CalendarOccurrence } from "@/lib/calendar-items";
import {
  CALENDAR_KIND_LABELS,
  formatClockTime,
  formatDateShort,
  formatTimeRange,
} from "@/lib/calendar-items";
import type { CalendarArticleSlot } from "@/lib/calendar-articles";
import type { Festival } from "@/lib/festivals";
import { FestivalDot } from "@/components/festival-legend";
import { cn } from "@/lib/utils";

type Candidate = {
  date: string;
  sortTime: string;
  title: string;
  meta: string;
  kind: "item" | "article" | "festival";
};

/** The nearest item, article slot or festival, whichever comes first. */
export function NextUp({
  nextItem,
  nextArticle,
  nextFestival,
  className,
}: {
  nextItem: CalendarOccurrence | null;
  nextArticle: CalendarArticleSlot | null;
  nextFestival: Festival | null;
  className?: string;
}) {
  const candidates: Candidate[] = [];

  if (nextItem) {
    const first = nextItem.items[0];
    candidates.push({
      date: nextItem.date,
      sortTime: first.startTime ?? "99:99",
      title: first.title,
      meta: `${CALENDAR_KIND_LABELS[first.kind]} · ${
        first.startTime ? formatTimeRange(first) : "All day"
      }`,
      kind: "item",
    });
  }

  if (nextArticle) {
    candidates.push({
      date: nextArticle.date,
      sortTime: nextArticle.time,
      title: nextArticle.title,
      meta: `Article · ${formatClockTime(nextArticle.time)}`,
      kind: "article",
    });
  }

  if (nextFestival) {
    candidates.push({
      date: nextFestival.date,
      sortTime: "99:99",
      title: nextFestival.name,
      meta: "Festival · all day",
      kind: "festival",
    });
  }

  candidates.sort((a, b) =>
    a.date === b.date
      ? a.sortTime.localeCompare(b.sortTime)
      : a.date.localeCompare(b.date),
  );
  const next = candidates[0];

  return (
    <section
      aria-labelledby="next-up-heading"
      className={cn(
        "rounded-xl border border-[var(--cal-card-line)] bg-[var(--cal-card)] p-4 shadow-[var(--cal-shadow)]",
        className,
      )}
    >
      <p
        id="next-up-heading"
        className="text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--cal-faint)]"
      >
        Next up
      </p>
      {next ? (
        <a
          href={`#day-${next.date}`}
          className="mt-2.5 flex items-start justify-between gap-3 rounded-lg transition-colors hover:text-[var(--cal-danger)]"
        >
          <span className="min-w-0">
            {next.kind === "festival" ? (
              <FestivalDot kind={nextFestival?.kind ?? "international"} className="mb-1" />
            ) : null}
            <span className="block truncate text-sm font-medium text-[var(--cal-ink)]">
              {next.title}
            </span>
            <span className="mt-0.5 block text-[9px] uppercase tracking-[0.08em] text-[var(--cal-faint)]">
              {formatDateShort(next.date)} · {next.meta}
            </span>
          </span>
          <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 text-[var(--cal-dim)]" aria-hidden />
        </a>
      ) : (
        <p className="mt-2 text-xs leading-5 text-[var(--cal-muted)]">
          Nothing queued yet. Add a reminder or lesson to fill this card.
        </p>
      )}
    </section>
  );
}
