import type { CalendarCheck } from "@/db/calendar-queries";
import {
  dayNumber,
  formatClockTime,
  itemsForDate,
  weekdayShort,
  type CalendarItem,
} from "@/lib/calendar-items";
import { articleSlotsForDate, type CalendarArticleSlot } from "@/lib/calendar-articles";
import { festivalKindLabel, type Festival } from "@/lib/festivals";
import { CalendarItemCard } from "@/components/calendar/item-card";
import { FestivalDot } from "@/components/festival-legend";
import { cn } from "@/lib/utils";

type Day = {
  date: string;
  isToday: boolean;
  festivals: Festival[];
};

type Row = {
  key: string;
  time: string | null;
  item?: CalendarItem;
  article?: CalendarArticleSlot;
};

const FESTIVAL_EDGE: Record<Festival["kind"], string> = {
  hindu: "bg-[var(--cal-danger)]",
  national: "bg-[#5c7a46]",
  international: "bg-[#3f6fbf]",
};

/**
 * Desktop reference timeline: oversized day numerals, two-letter weekday in
 * red, hairline rules, then festival and event blocks with a coloured edge.
 */
export function DayTimeline({
  days,
  items,
  articles,
  checks,
  month,
  signedIn,
}: {
  days: readonly Day[];
  items: readonly CalendarItem[];
  articles: readonly CalendarArticleSlot[];
  checks: readonly CalendarCheck[];
  month: string;
  signedIn: boolean;
}) {
  return (
    <section aria-label="Day by day" className="min-w-0">
      {days.map((day) => {
        const dayItems = itemsForDate(items, day.date);
        const dayArticles = articleSlotsForDate(articles, day.date);
        const rows: Row[] = [
          ...dayItems.map((item) => ({
            key: `item-${item.id}-${day.date}`,
            time: item.startTime,
            item,
          })),
          ...dayArticles.map((article) => ({
            key: `article-${article.id}`,
            time: article.time,
            article,
          })),
        ].sort((a, b) => (a.time ?? "99:99").localeCompare(b.time ?? "99:99"));
        const checked = new Set(
          checks.filter((check) => check.checkDate === day.date).map((check) => check.itemId),
        );
        const hasAnything = rows.length > 0 || day.festivals.length > 0;

        return (
          <article
            key={day.date}
            id={`day-${day.date}`}
            data-cal-day
            className="scroll-mt-24 border-t border-[var(--cal-line-soft)] py-7 first:border-t-0 first:pt-5"
          >
            <div className="grid gap-5 md:grid-cols-[8.75rem_minmax(0,1fr)] md:gap-7 xl:grid-cols-[10.5rem_minmax(0,1fr)]">
              <div>
                <div className="flex items-start gap-2">
                  <p
                    className={cn(
                      "text-[5rem] font-bold leading-[0.78] tracking-[-0.08em] tabular-nums xl:text-[6.4rem]",
                      "text-[var(--cal-ink)]",
                    )}
                  >
                    {dayNumber(day.date)}
                  </p>
                  <span className="mt-2 text-xs font-semibold tracking-[0.02em] text-[var(--cal-danger)]">
                    {weekdayShort(day.date).slice(0, 2)}
                  </span>
                </div>
              </div>

              <div className="min-w-0 space-y-2 pt-0.5">
                {day.festivals.map((festival) => (
                  <div
                    key={festival.id}
                    className="relative overflow-hidden rounded-xl border border-[var(--cal-card-line)] bg-[var(--cal-card)] px-3 py-2.5 pl-4 shadow-[var(--cal-shadow)]"
                  >
                    <span
                      aria-hidden
                      className={cn("absolute inset-y-0 left-0 w-[3px]", FESTIVAL_EDGE[festival.kind])}
                    />
                    <div className="flex items-center gap-2">
                      <FestivalDot kind={festival.kind} className="size-2" />
                      <p className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--cal-ink)]">
                        {festival.name}
                      </p>
                      <span className="shrink-0 rounded-full bg-[var(--cal-soft)] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.08em] text-[var(--cal-faint)]">
                        {festivalKindLabel(festival.kind)}
                      </span>
                    </div>
                    {festival.note ? (
                      <p className="mt-1 pl-4 text-[11px] leading-4 text-[var(--cal-faint)]">
                        {festival.note}
                      </p>
                    ) : null}
                  </div>
                ))}

                {rows.map((row) =>
                  row.item ? (
                    <CalendarItemCard
                      key={row.key}
                      item={row.item}
                      date={day.date}
                      month={month}
                      checked={checked.has(row.item.id)}
                    />
                  ) : row.article ? (
                    <div
                      key={row.key}
                      className="relative overflow-hidden rounded-xl border border-[var(--cal-card-line)] bg-[var(--cal-card)] px-3 py-2.5 pl-4 shadow-[var(--cal-shadow)]"
                    >
                      <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-[#3f6fbf]" />
                      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
                        <span className="font-mono text-[10px] leading-4 text-[var(--cal-muted)]">
                          {formatClockTime(row.article.time)}
                        </span>
                        <div className="min-w-0 border-l border-[var(--cal-card-line)] pl-3">
                          <p className="truncate text-sm font-medium text-[var(--cal-ink)]">
                            {row.article.title}
                          </p>
                          <p className="mt-0.5 text-[10px] uppercase tracking-wide text-[var(--cal-muted)]">
                            Article ·{" "}
                            {row.article.status === "pending" ? "pending review" : "scheduled"}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : null,
                )}

                {!hasAnything && day.isToday ? (
                  <p className="flex items-center gap-2 rounded-lg border border-dashed border-[var(--cal-line-dashed)] px-3.5 py-3 text-xs text-[var(--cal-dim)]">
                    <span aria-hidden className="size-1.5 rounded-full bg-[var(--cal-line-dashed)]" />
                    {signedIn ? "There is no meeting yet." : "No festival on this date."}
                  </p>
                ) : null}
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
