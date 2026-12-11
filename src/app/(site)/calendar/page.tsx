import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { FestivalDot, FestivalLegend } from "@/components/festival-legend";
import { JsonLd } from "@/components/seo/json-ld";
import { CalendarMotion } from "@/components/calendar/calendar-motion";
import { DayTimeline } from "@/components/calendar/day-timeline";
import { HabitsCard } from "@/components/calendar/habits-card";
import { MonthMini } from "@/components/calendar/month-mini";
import { NextUp } from "@/components/calendar/next-up";
import { ProgressRing } from "@/components/calendar/progress-ring";
import { QuickAdd } from "@/components/calendar/quick-add";
import { ScheduledArticlesCard } from "@/components/calendar/scheduled-articles";
import { TodayPanel } from "@/components/calendar/today-panel";
import { WeatherCard } from "@/components/calendar/weather-card";
import { getCurrentUser } from "@/lib/auth";
import {
  listCalendarChecks,
  listCalendarItems,
  listScheduledArticlesForUser,
} from "@/db/calendar-queries";
import { dayKey, offsetDay } from "@/lib/diary-streak";
import {
  formatDateShort,
  istRangeToUtc,
  monthProgress,
  nextCalendarOccurrence,
  weekDaysAround,
} from "@/lib/calendar-items";
import { toCalendarArticleSlots } from "@/lib/calendar-articles";
import {
  FESTIVAL_COVERAGE,
  FESTIVAL_SOURCE,
  buildFestivalMonth,
  festivalKindLabel,
  festivalsOn,
  parseFestivalMonthParam,
  upcomingFestivals,
  type Festival,
  type FestivalKind,
} from "@/lib/festivals";
import { getDefaultWeather } from "@/lib/weather";
import { breadcrumbJsonLd, jsonLdGraph, webPageJsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Calendar: festivals, reminders & habits",
  description:
    "A month-by-month calendar of Hindu festivals, Indian national days and international observances for 2026–2028, plus your own reminders, habits and scheduled articles when signed in. Dates in IST.",
  path: "/calendar",
  keywords: [
    "Hindu festival calendar",
    "international days calendar",
    "India holidays 2026",
    "India holidays 2027",
    "festival calendar 2028",
    "study planner",
    "reminders and habits",
  ],
});

const FILTERS = [
  { id: "all", label: "All" },
  { id: "hindu", label: "Hindu" },
  { id: "national", label: "National" },
  { id: "international", label: "International" },
] as const;

const ERROR_COPY: Record<string, string> = {
  title: "Add a title before saving.",
  date: "Pick a real date.",
  time: "Use a valid time, with the end after the start.",
  missing: "That item no longer exists.",
  origin: "That request came from another site, so it was blocked.",
};

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function filterHref(year: number, month: number, active: FestivalKind | "all") {
  const params = new URLSearchParams({ month: `${year}-${pad2(month)}` });
  if (active !== "all") params.set("kind", active);
  return `/calendar?${params.toString()}#festival-agenda`;
}

function shortMonth(query: string) {
  const [year, month] = query.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}

function FestivalLine({ item }: { item: Festival }) {
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span aria-hidden className="w-7 shrink-0 pt-0.5 text-center">
        <span className="block text-[13px] font-semibold leading-4 tabular-nums text-[var(--cal-ink)]">
          {item.date.slice(8, 10)}
        </span>
        <span className="mt-0.5 block text-[8px] font-medium uppercase tracking-[0.08em] text-[var(--cal-dim)]">
          {formatDateShort(item.date).split(",")[0]}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-1.5">
          <FestivalDot kind={item.kind} className="mt-1.5" />
          <span className="text-[13px] leading-5 text-[var(--cal-ink)]">{item.name}</span>
        </span>
        <span className="mt-0.5 block pl-3 text-[10px] uppercase tracking-[0.06em] text-[var(--cal-faint)]">
          {festivalKindLabel(item.kind)}
          {item.note ? ` · ${item.note}` : ""}
        </span>
      </span>
    </li>
  );
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{
    month?: string;
    kind?: string;
    saved?: string;
    updated?: string;
    deleted?: string;
    error?: string;
  }>;
}) {
  const params = await searchParams;
  const now = new Date();
  const today = dayKey(now);
  const { year, month: monthNumber } = parseFestivalMonthParam(params.month, now);
  const grid = buildFestivalMonth(year, monthNumber, now);
  const monthKey = `${year}-${pad2(monthNumber)}`;

  const activeKind: FestivalKind | "all" =
    params.kind === "hindu" ||
    params.kind === "national" ||
    params.kind === "international"
      ? params.kind
      : "all";
  const visibleFestivals = grid.festivals.filter(
    (item) => activeKind === "all" || item.kind === activeKind,
  );

  const user = await getCurrentUser();
  const inMonthDays = grid.days.filter((day) => day.inMonth);
  const firstDay = inMonthDays[0]?.date ?? `${monthKey}-01`;
  const lastDay = inMonthDays[inMonthDays.length - 1]?.date ?? `${monthKey}-28`;
  // The Work OS opens on today, like the reference, instead of making the
  // reader scroll past the start of the month. Other months show in full.
  const timelineDays =
    monthKey === today.slice(0, 7)
      ? inMonthDays.filter((day) => day.date >= today)
      : inMonthDays;
  const upcomingEdge = offsetDay(today, 60);
  const rangeFrom = today < firstDay ? today : firstDay;
  const rangeTo = upcomingEdge > lastDay ? upcomingEdge : lastDay;
  const articleRange = istRangeToUtc(rangeFrom, rangeTo);

  const weatherPromise = getDefaultWeather();
  const [items, checks, articleRows] = user
    ? await Promise.all([
        listCalendarItems(user.id, rangeFrom, rangeTo),
        listCalendarChecks(user.id, rangeFrom, rangeTo),
        listScheduledArticlesForUser(user.id, articleRange.fromIso, articleRange.toIso),
      ])
    : [[], [], []];
  const weather = await weatherPromise;
  const articleSlots = toCalendarArticleSlots(articleRows);

  const todayFestivals = festivalsOn(today);
  const nextFestival = upcomingFestivals(offsetDay(today, 1), 1)[0] ?? null;
  const week = weekDaysAround(today);
  const progress = monthProgress(year, monthNumber, today);
  const nextItem = nextCalendarOccurrence(items, today, 60);
  const nextArticle = articleSlots.find((slot) => slot.date >= today) ?? null;
  const daysLeft = progress.days - progress.day;

  const notice = params.error
    ? { tone: "error" as const, text: ERROR_COPY[params.error] ?? "That action failed." }
    : params.saved
      ? { tone: "ok" as const, text: "Saved to your calendar." }
      : params.updated
        ? { tone: "ok" as const, text: "Calendar item updated." }
        : params.deleted
          ? { tone: "ok" as const, text: "Calendar item deleted." }
          : null;

  const jsonLd = jsonLdGraph([
    webPageJsonLd({
      name: "Calendar",
      description:
        "Hindu festivals, Indian national days and international observances for 2026–2028, plus private reminders and habits, mapped to IST dates.",
      path: "/calendar",
      lastModified: "2026-12-11",
      about: "Hindu and international festivals",
    }),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "Calendar", path: "/calendar" },
    ]),
  ]);

  return (
    <div className="min-h-dvh bg-ink text-paper">
      <JsonLd data={jsonLd} />
      <h1 className="sr-only">Calendar: festivals, reminders, habits and scheduled articles</h1>

      {notice ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <p
            role="status"
            className={
              notice.tone === "error"
                ? "pointer-events-auto rounded-full bg-[#7f1d1d] px-4 py-2 text-xs font-medium text-white shadow-lg"
                : "pointer-events-auto rounded-full bg-[#111310] px-4 py-2 text-xs font-medium text-white shadow-lg"
            }
          >
            {notice.text}
          </p>
        </div>
      ) : null}

      <CalendarMotion>
        {/* Phone: the reference Today screen, then the real schedule. */}
        <div className="bg-[#eef2f9] lg:hidden">
          <TodayPanel
            today={today}
            month={monthKey}
            week={week}
            progress={progress}
            items={items}
            articles={articleSlots}
            checks={checks}
            todayFestivals={todayFestivals}
            nextFestival={nextFestival}
            signedIn={Boolean(user)}
            weather={weather}
          />

          <div className="px-4 pb-12">
            {user ? (
              <div id="calendar-add" className="mt-5 scroll-mt-24">
                <QuickAdd today={today} month={monthKey} />
              </div>
            ) : null}

            <section id="festival-agenda" aria-labelledby="mobile-festivals-heading" className="mt-8 scroll-mt-24">
              <div className="flex items-center gap-2 px-1">
                <Sparkles className="size-3.5 text-[#cf1f1f]" aria-hidden />
                <h2
                  id="mobile-festivals-heading"
                  className="text-[1.35rem] font-semibold tracking-[-0.02em]"
                >
                  Festivals this month
                </h2>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 px-1">
                {FILTERS.map((filter) => (
                  <Link
                    key={filter.id}
                    href={filterHref(year, monthNumber, filter.id)}
                    aria-current={activeKind === filter.id ? "true" : undefined}
                    className={
                      activeKind === filter.id
                        ? "rounded-full bg-[#0b0f18] px-3 py-1.5 text-[11px] font-medium text-white"
                        : "rounded-full border border-[#d8e0ee] bg-white/70 px-3 py-1.5 text-[11px] text-[#697386]"
                    }
                  >
                    {filter.label}
                  </Link>
                ))}
              </div>

              {visibleFestivals.length ? (
                <ul className="mt-3 divide-y divide-[#e7ecf4] rounded-2xl border border-[#dfe6f1] bg-white px-4">
                  {visibleFestivals.map((item) => (
                    <FestivalLine key={item.id} item={item} />
                  ))}
                </ul>
              ) : (
                <p className="mt-3 rounded-2xl border border-dashed border-[#c9d3e3] bg-white/60 px-4 py-5 text-sm text-[#697386]">
                  No festival matches this filter in {grid.monthLabel}.
                </p>
              )}

              <div className="mt-4 px-1">
                <FestivalLegend />
              </div>
            </section>

            {user ? (
              <ScheduledArticlesCard className="mt-5" slots={articleSlots} today={today} />
            ) : null}

            {!grid.covered ? (
              <p className="mt-4 rounded-xl border border-dashed border-[#c9d3e3] bg-white/60 px-4 py-3 text-sm leading-5 text-[#697386]">
                Festival markers are curated for {FESTIVAL_COVERAGE.from}-
                {FESTIVAL_COVERAGE.to}. This month sits outside that window, so the
                calendar has no festival markers.
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-start justify-between gap-3 px-1">
              <p className="max-w-2xl text-[11px] leading-5 text-[#697386]">
                Dates follow {FESTIVAL_SOURCE}. Regional panchang dates can differ by a
                day. Your own reminders, habits and article slots are private to your
                account. The{" "}
                <a href="/calendar/festivals.ics" download className="underline underline-offset-4">
                  .ics download
                </a>{" "}
                works with Google Calendar, Apple Calendar and Outlook.
              </p>
              <div className="flex flex-wrap gap-3 text-[11px]">
                <Link href="/exams" className="text-[#697386] underline underline-offset-4">
                  Exam dates
                </Link>
                <Link href="/diary/calendar" className="text-[#697386] underline underline-offset-4">
                  Diary calendar
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Desktop: Work OS sheet with a flat month rail, oversized timeline and a day rail. */}
        <div className="hidden min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)_21rem] xl:grid-cols-[18rem_minmax(0,1fr)_23rem]">
          <aside className="sticky top-0 flex h-dvh flex-col overflow-hidden border-r border-line bg-[var(--cal-canvas)]">
            <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-line px-5">
              <div className="flex items-center gap-2.5">
                <span className="grid size-7 place-items-center rounded-full bg-[var(--cal-solid)] text-[var(--cal-solid-ink)]">
                  <CalendarDays className="size-3.5" aria-hidden />
                </span>
                <span className="text-[15px] font-semibold tracking-[-0.01em]">
                  Calendar
                </span>
              </div>
              <span
                aria-hidden
                className="grid size-7 place-items-center rounded-full border border-[var(--cal-line)] text-[var(--cal-faint)]"
              >
                <Search className="size-3.5" />
              </span>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="px-5 pt-5">
                <MonthMini
                  days={grid.days}
                  weekdayLabels={grid.weekdayLabels}
                  monthLabel={grid.monthLabel}
                  prevQuery={grid.prevQuery}
                  nextQuery={grid.nextQuery}
                  items={items}
                />
              </div>

              <div className="mt-6 border-t border-[var(--cal-line)] px-5 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--cal-ink)]">
                    Festivals
                  </h2>
                  <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--cal-dim)]">
                    {visibleFestivals.length}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {FILTERS.map((filter) => (
                    <Link
                      key={filter.id}
                      href={filterHref(year, monthNumber, filter.id)}
                      aria-current={activeKind === filter.id ? "true" : undefined}
                      className={
                        activeKind === filter.id
                          ? "rounded-full bg-[var(--cal-solid)] px-2.5 py-1 text-[10px] font-medium text-[var(--cal-solid-ink)]"
                          : "rounded-full border border-[var(--cal-line)] px-2.5 py-1 text-[10px] text-[var(--cal-muted)] transition-colors hover:border-[var(--cal-ink)] hover:text-[var(--cal-ink)]"
                      }
                    >
                      {filter.label}
                    </Link>
                  ))}
                </div>

                {visibleFestivals.length ? (
                  <ul className="mt-3 divide-y divide-[var(--cal-line-soft)]">
                    {visibleFestivals.slice(0, 12).map((item) => (
                      <FestivalLine key={item.id} item={item} />
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-[11px] leading-5 text-[var(--cal-faint)]">
                    No festival matches this filter this month.
                  </p>
                )}

                <div className="mt-3 border-t border-[var(--cal-line)] pt-3 pb-4">
                  <FestivalLegend />
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between border-t border-[var(--cal-line)] bg-[var(--cal-canvas)] px-5 py-4">
              <Link
                href="/diary"
                className="inline-flex items-center gap-2 text-xs font-medium text-[var(--cal-muted)] transition-colors hover:text-[var(--cal-ink)]"
              >
                <span className="grid size-7 place-items-center rounded-full bg-[var(--cal-chip)] text-[10px] font-semibold text-[var(--cal-ink)]">
                  BS
                </span>
                Diary
              </Link>
              <a
                href={user ? "#calendar-add-desktop" : "/login?next=/calendar"}
                aria-label={user ? "Add a calendar item" : "Sign in to add items"}
                className="grid size-9 place-items-center rounded-full bg-[var(--cal-solid)] text-[var(--cal-solid-ink)] transition-transform hover:scale-105"
              >
                <Plus className="size-4" aria-hidden />
              </a>
            </div>
          </aside>

          <section className="min-w-0 bg-[var(--cal-sheet)]">
            <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between gap-4 border-b border-[var(--cal-line-soft)] bg-[var(--cal-sheet)] px-8 backdrop-blur">
              <div className="flex min-w-0 items-baseline gap-3">
                <h2 className="truncate text-[22px] font-semibold tracking-[-0.03em] text-[var(--cal-ink)]">
                  {grid.monthLabel}
                </h2>
                <span className="hidden text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--cal-dim)] sm:inline">
                  {grid.festivals.length} festival{grid.festivals.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <nav aria-label="Month navigation" className="flex items-center gap-1">
                  <Link
                    href={`/calendar?month=${grid.prevQuery}${
                      activeKind === "all" ? "" : `&kind=${activeKind}`
                    }#month`}
                    rel="prev"
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--cal-line)] px-2.5 text-[11px] text-[var(--cal-ink)] transition-colors hover:border-[var(--cal-ink)]"
                  >
                    <ChevronLeft className="size-3" aria-hidden />
                    {shortMonth(grid.prevQuery)}
                  </Link>
                  <Link
                    href="/calendar#month"
                    className="inline-flex h-8 items-center rounded-full border border-[var(--cal-line)] px-3 text-[11px] text-[var(--cal-muted)] transition-colors hover:border-[var(--cal-ink)] hover:text-[var(--cal-ink)]"
                  >
                    Today
                  </Link>
                  <Link
                    href={`/calendar?month=${grid.nextQuery}${
                      activeKind === "all" ? "" : `&kind=${activeKind}`
                    }#month`}
                    rel="next"
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--cal-line)] px-2.5 text-[11px] text-[var(--cal-ink)] transition-colors hover:border-[var(--cal-ink)]"
                  >
                    {shortMonth(grid.nextQuery)}
                    <ChevronRight className="size-3" aria-hidden />
                  </Link>
                </nav>
                <a
                  href="/calendar/festivals.ics"
                  download
                  aria-label="Download festival calendar"
                  className="grid size-8 place-items-center rounded-full border border-[var(--cal-line)] text-[var(--cal-muted)] transition-colors hover:border-[var(--cal-ink)] hover:text-[var(--cal-ink)]"
                >
                  <Download className="size-3.5" aria-hidden />
                </a>
                {user ? (
                  <a
                    href="#calendar-add-desktop"
                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--cal-solid)] px-4 text-[11px] font-semibold text-[var(--cal-solid-ink)] transition-colors hover:bg-[var(--cal-solid-hover)]"
                  >
                    <Plus className="size-3" aria-hidden />
                    Add item
                  </a>
                ) : (
                  <Link
                    href="/login?next=/calendar"
                    className="inline-flex h-8 items-center rounded-full bg-[var(--cal-solid)] px-4 text-[11px] font-semibold text-[var(--cal-solid-ink)] transition-colors hover:bg-[var(--cal-solid-hover)]"
                  >
                    Sign in
                  </Link>
                )}
              </div>
            </header>

            <div id="month" className="scroll-mt-20 px-8 pb-16 pt-6">
              <DayTimeline
                days={timelineDays}
                items={items}
                articles={articleSlots}
                checks={checks}
                month={monthKey}
                signedIn={Boolean(user)}
              />

              {!grid.covered ? (
                <p className="mt-4 rounded-lg border border-dashed border-[var(--cal-line-dashed)] px-4 py-3 text-sm leading-5 text-[var(--cal-faint)]">
                  Festival markers are curated for {FESTIVAL_COVERAGE.from}-
                  {FESTIVAL_COVERAGE.to}. This month sits outside that window, so the
                  calendar has no festival markers.
                </p>
              ) : null}

              <div className="mt-8 flex flex-wrap items-start justify-between gap-4 border-t border-[var(--cal-line-soft)] pt-4">
                <p className="max-w-2xl text-[11px] leading-5 text-[var(--cal-faint)]">
                  Dates follow {FESTIVAL_SOURCE}. Regional panchang dates can differ by a
                  day. Your own reminders, habits and article slots are private to your
                  account. The{" "}
                  <a
                    href="/calendar/festivals.ics"
                    download
                    className="underline underline-offset-4 hover:text-[var(--cal-ink)]"
                  >
                    .ics download
                  </a>{" "}
                  works with Google Calendar, Apple Calendar and Outlook.
                </p>
                <div className="flex flex-wrap gap-3 text-[11px]">
                  <Link
                    href="/exams"
                    className="text-[var(--cal-faint)] underline underline-offset-4 hover:text-[var(--cal-ink)]"
                  >
                    Exam dates
                  </Link>
                  <Link
                    href="/diary/calendar"
                    className="text-[var(--cal-faint)] underline underline-offset-4 hover:text-[var(--cal-ink)]"
                  >
                    Diary calendar
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <aside className="sticky top-0 h-dvh overflow-y-auto border-l border-[var(--cal-line)] bg-[var(--cal-canvas)] px-5 py-5">
            <div className="flex items-center justify-between border-b border-[var(--cal-line)] pb-3">
              <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--cal-ink)]">
                Your day
              </h2>
              <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--cal-dim)]">
                {formatDateShort(today)}
              </span>
            </div>

            <div className="mt-4 space-y-3.5">
              <section
                aria-label="Month progress"
                className="rounded-xl border border-[var(--cal-card-line)] bg-[var(--cal-card)] p-4 shadow-[var(--cal-shadow)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--cal-faint)]">
                    This month
                  </p>
                  <span className="text-[10px] font-medium tabular-nums text-[var(--cal-dim)]">
                    {progress.day}/{progress.days}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-3.5">
                  <ProgressRing percent={progress.percent} caption="overall" size={72} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold tracking-[-0.01em] text-[var(--cal-ink)]">
                      {grid.monthLabel}
                    </p>
                    <p className="mt-1 text-[11px] leading-4 text-[var(--cal-faint)]">
                      {progress.day === 0
                        ? "This month has not started yet."
                        : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left on the calendar.`}
                    </p>
                  </div>
                </div>
              </section>

              <WeatherCard initial={weather} />

              <NextUp
                nextItem={nextItem}
                nextArticle={nextArticle}
                nextFestival={nextFestival}
              />

              {user ? (
                <HabitsCard
                  items={items}
                  checks={checks}
                  today={today}
                  addHref="#calendar-add-desktop"
                />
              ) : (
                <section className="rounded-xl border border-[var(--cal-card-line)] bg-[var(--cal-card)] p-4 shadow-[var(--cal-shadow)]">
                  <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--cal-faint)]">
                    Your schedule
                  </p>
                  <p className="mt-2 text-xs leading-5 text-[var(--cal-muted)]">
                    Sign in to keep reminders, habits and scheduled article slots on this
                    calendar.
                  </p>
                  <Link
                    href="/login?next=/calendar"
                    className="mt-3 inline-flex h-8 items-center rounded-full bg-[var(--cal-solid)] px-4 text-[11px] font-semibold text-[var(--cal-solid-ink)]"
                  >
                    Sign in
                  </Link>
                </section>
              )}

              {user ? (
                <div id="calendar-add-desktop" className="scroll-mt-24">
                  <QuickAdd today={today} month={monthKey} />
                </div>
              ) : null}

              {user ? (
                <ScheduledArticlesCard slots={articleSlots} today={today} />
              ) : null}
            </div>
          </aside>
        </div>
      </CalendarMotion>
    </div>
  );
}
