import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, Flame, Plus } from "lucide-react";
import { getDb } from "@/db";
import { diaryEntries } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { requireDiaryUnlocked } from "@/lib/diary-access";
import { getDiaryStreak } from "@/lib/diary-streak";
import { buildDiaryMonthGrid, moodShort, parseMonthParam } from "@/lib/diary-month";
import { FestivalDot, FestivalLegend } from "@/components/festival-legend";
import { buttonStyles } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Diary calendar", robots: { index: false, follow: false } };

export default async function DiaryCalendarPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary/calendar");
  if (!user.hasPassword) redirect("/start?next=/diary/calendar");
  await requireDiaryUnlocked(user.id, "/diary/calendar");

  const { month } = await searchParams;
  const { year, month: monthNumber } = parseMonthParam(month);

  const db = await getDb();
  const pages = await db
    .select({ entryDate: diaryEntries.entryDate, mood: diaryEntries.mood })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.userId, user.id), eq(diaryEntries.status, "sealed")))
    .orderBy(desc(diaryEntries.entryDate))
    .limit(10_000);

  const grid = buildDiaryMonthGrid(year, monthNumber, pages);
  const streak = getDiaryStreak(pages.map((page) => page.entryDate));

  return (
    <main className="mx-auto max-w-4xl px-5 py-10 md:px-10 md:py-14">
      <Link
        href="/diary"
        className="inline-flex items-center gap-1.5 text-sm text-muted underline underline-offset-4 hover:text-paper"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to diary
      </Link>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow inline-flex items-center gap-1.5 text-lime">
            <CalendarDays className="size-3.5" aria-hidden />
            Month view
          </p>
          <h1 className="mt-3 font-serif text-4xl text-paper md:text-5xl">{grid.monthLabel}</h1>
          <p className="mt-3 text-sm text-muted">
            {grid.totalPages} page{grid.totalPages === 1 ? "" : "s"} across {grid.daysWritten} day
            {grid.daysWritten === 1 ? "" : "s"} · current streak {streak.currentStreak} day
            {streak.currentStreak === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/diary/calendar?month=${grid.prev.query}`}
            rel="prev"
            className="inline-flex min-h-10 items-center gap-1 rounded-sm border border-line px-3 text-sm text-paper transition-colors hover:border-lime/50 hover:text-lime"
          >
            <ChevronLeft className="size-4" aria-hidden />
            {monthName(grid.prev.month)}
          </Link>
          <Link
            href="/diary/calendar"
            className="inline-flex min-h-10 items-center rounded-sm border border-line px-3 text-sm text-muted transition-colors hover:border-lime/50 hover:text-lime"
          >
            Today
          </Link>
          <Link
            href={`/diary/calendar?month=${grid.next.query}`}
            rel="next"
            className="inline-flex min-h-10 items-center gap-1 rounded-sm border border-line px-3 text-sm text-paper transition-colors hover:border-lime/50 hover:text-lime"
          >
            {monthName(grid.next.month)}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
          <Link href="/diary/new" className={buttonStyles({ variant: "primary", size: "sm" })}>
            <Plus className="size-3.5" aria-hidden />
            New page
          </Link>
        </div>
      </div>

      <section aria-label={`${grid.monthLabel} calendar`} className="mt-8 overflow-hidden rounded-xl border border-line bg-card p-3 sm:p-5">
        <table className="w-full table-fixed border-separate border-spacing-1">
          <caption className="sr-only">
            {grid.monthLabel}: diary pages written each day, with the mood recorded for that day
          </caption>
          <thead>
            <tr>
              {grid.weekdayLabels.map((label) => (
                <th key={label} scope="col" className="pb-2 text-center font-sans text-[11px] font-medium uppercase tracking-wider text-muted">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: grid.days.length / 7 }, (_, week) => (
              <tr key={week}>
                {grid.days.slice(week * 7, week * 7 + 7).map((day) => (
                  <td key={day.date} className="p-0 align-top">
                    <div
                      aria-label={`${day.date}: ${day.label}${
                        day.festivals.length
                          ? ` · ${day.festivals.map((festival) => festival.name).join(", ")}`
                          : ""
                      }`}
                      className={[
                        "flex min-h-16 flex-col gap-1 rounded-sm border p-1.5 sm:min-h-24 sm:p-2",
                        !day.inMonth
                          ? "border-transparent bg-transparent text-muted/40"
                          : day.isToday
                            ? "border-lime/60 bg-lime/5"
                            : day.count > 0
                              ? "border-line bg-forest/70"
                              : "border-line/70 bg-forest/30",
                      ].join(" ")}
                    >
                      <span className="flex items-center justify-between gap-1">
                        <span
                          className={[
                            "font-mono text-[11px] tabular-nums",
                            day.isToday ? "text-lime" : day.inMonth ? "text-paper" : "text-muted/40",
                          ].join(" ")}
                        >
                          {day.dayOfMonth}
                        </span>
                        {day.count > 0 ? (
                          <span className="rounded-full bg-lime px-1.5 font-mono text-[10px] font-semibold leading-4 text-ink">
                            {day.count}
                          </span>
                        ) : null}
                      </span>
                      {day.count > 0 ? (
                        <span className="flex flex-wrap gap-1">
                          {day.moods.slice(0, 3).map((mood) => (
                            <span
                              key={mood}
                              title={mood}
                              className="rounded-full border border-line px-1 font-mono text-[10px] leading-4 text-muted"
                            >
                              {moodShort(mood)}
                            </span>
                          ))}
                          {day.moods.length > 3 ? (
                            <span className="font-mono text-[10px] leading-4 text-muted">+{day.moods.length - 3}</span>
                          ) : null}
                        </span>
                      ) : null}
                      {day.festivals.length ? (
                        <>
                          <span
                            title={day.festivals.map((festival) => festival.name).join(" · ")}
                            className="mt-auto hidden items-center gap-1 overflow-hidden text-[10px] leading-3 text-muted sm:flex"
                          >
                            <FestivalDot kind={day.festivals[0].kind} />
                            <span className="truncate">{day.festivals[0].name}</span>
                            {day.festivals.length > 1 ? (
                              <span className="shrink-0">+{day.festivals.length - 1}</span>
                            ) : null}
                          </span>
                          <span className="mt-1 flex flex-wrap gap-1 sm:hidden">
                            {day.festivals.slice(0, 3).map((festival) => (
                              <FestivalDot key={festival.id} kind={festival.kind} />
                            ))}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs leading-5 text-muted">
          Mood abbreviations: <span className="font-mono text-paper">gr</span> great ·{" "}
          <span className="font-mono text-paper">go</span> good · <span className="font-mono text-paper">ok</span>{" "}
          okay · <span className="font-mono text-paper">lo</span> low · <span className="font-mono text-paper">tu</span>{" "}
          tough day. Days are counted in IST, same as your streak.
        </p>
        <p className="inline-flex items-center gap-1.5 text-xs text-muted">
          <Flame className="size-3.5 text-lime" aria-hidden />
          {streak.longestStreak}-day best
        </p>
      </div>

      <FestivalLegend className="mt-2" />

      {grid.totalPages === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          No pages in {grid.monthLabel}. Write one and it will land here.
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        <Link href="/diary" className="text-muted underline underline-offset-4">
          All pages
        </Link>
        <Link href="/calendar" className="text-muted underline underline-offset-4">
          Festival calendar
        </Link>
        <Link href="/diary/export" className="text-muted underline underline-offset-4">
          Export JSON
        </Link>
        <Link href="/diary/print" className="text-muted underline underline-offset-4">
          Print / Save as PDF
        </Link>
      </div>
    </main>
  );
}

function monthName(month: number) {
  return new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2000, month - 1, 1)));
}
