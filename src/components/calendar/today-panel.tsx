import Link from "next/link";
import { Play } from "lucide-react";
import { ProgressRing } from "@/components/calendar/progress-ring";
import { HabitsCard } from "@/components/calendar/habits-card";
import { CalendarItemCard } from "@/components/calendar/item-card";
import { WeatherCard } from "@/components/calendar/weather-card";
import type { WeatherSnapshot } from "@/lib/weather";
import type { CalendarCheck } from "@/db/calendar-queries";
import {
  dayNumber,
  formatClockTime,
  formatDateShort,
  itemsForDate,
  weekdayInitial,
  type CalendarItem,
} from "@/lib/calendar-items";
import { articleSlotsForDate, type CalendarArticleSlot } from "@/lib/calendar-articles";
import type { Festival } from "@/lib/festivals";

type MonthProgress = { day: number; days: number; percent: number };

/** "2h", "45m" or the start time, matching the reference's small duration chip. */
function durationLabel(item: CalendarItem): string {
  if (!item.startTime) return "All day";
  if (!item.endTime) return formatClockTime(item.startTime);
  const [sh, sm] = item.startTime.split(":").map(Number);
  const [eh, em] = item.endTime.split(":").map(Number);
  const minutes = eh * 60 + em - (sh * 60 + sm);
  if (minutes <= 0) return formatClockTime(item.startTime);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

function weekRange(week: readonly string[]): string {
  const start = new Date(`${week[0]}T00:00:00Z`);
  const end = new Date(`${week[6]}T00:00:00Z`);
  const month = new Intl.DateTimeFormat("en-IN", {
    month: "short",
    timeZone: "UTC",
  }).format(start);
  if (start.getUTCMonth() === end.getUTCMonth()) {
    return `${month} ${start.getUTCDate()}–${end.getUTCDate()}`;
  }
  return `${formatDateShort(week[0])} – ${formatDateShort(week[6])}`;
}

/**
 * Phone reference, rebuilt: night-blue Today header, progress ring, white
 * focus card with the black Start task pill, frosted Next Up strip, week
 * strip, then the real schedule on a pale blue sheet.
 */
export function TodayPanel({
  today,
  month,
  week,
  progress,
  items,
  articles,
  checks,
  todayFestivals,
  nextFestival,
  signedIn,
  weather,
}: {
  today: string;
  month: string;
  week: readonly string[];
  progress: MonthProgress;
  items: readonly CalendarItem[];
  articles: readonly CalendarArticleSlot[];
  checks: readonly CalendarCheck[];
  todayFestivals: readonly Festival[];
  nextFestival: Festival | null;
  signedIn: boolean;
  weather: WeatherSnapshot | null;
}) {
  const todayItems = itemsForDate(items, today);
  const todayArticles = articleSlotsForDate(articles, today);
  const done = new Set(
    checks.filter((check) => check.checkDate === today).map((check) => check.itemId),
  );
  const focusItem = todayItems[0];
  const focusArticle = todayArticles[0];

  const focus = focusItem
    ? {
        title: focusItem.title,
        body:
          focusItem.notes ||
          `A ${focusItem.kind} on your calendar. Open the schedule to edit it or check it off.`,
        meta: durationLabel(focusItem),
        cta: "Start task",
        href: "#today-schedule",
      }
    : focusArticle
      ? {
          title: focusArticle.title,
          body:
            focusArticle.status === "pending"
              ? "This article is queued for publication and still waiting on review. Open the schedule to confirm the slot."
              : "This article goes live at its scheduled IST time. Read it once before it publishes.",
          meta: formatClockTime(focusArticle.time),
          cta: "View schedule",
          href: "#today-schedule",
        }
      : todayFestivals[0]
        ? {
            title: todayFestivals[0].name,
            body:
              todayFestivals[0].note ||
              "A festival on today's IST calendar. Add a reminder so the day does not slip.",
            meta: "All day",
            cta: "Open calendar",
            href: "#today-schedule",
          }
        : {
            title: "A clear day",
            body: nextFestival
              ? `Next festival: ${nextFestival.name} on ${formatDateShort(nextFestival.date)}. Use the quiet stretch to revise one unit.`
              : "No festival today. Add a reminder, habit or lesson to make the day count.",
            meta: "All day",
            cta: signedIn ? "Add a task" : "Open calendar",
            href: signedIn ? "#calendar-add" : "#festival-agenda",
          };

  const nextCandidates: { date: string; title: string; time: string }[] = [];
  for (const item of todayItems) {
    nextCandidates.push({ date: today, title: item.title, time: item.startTime ?? "99:99" });
  }
  for (const article of todayArticles) {
    nextCandidates.push({ date: today, title: article.title, time: article.time });
  }
  for (const date of week) {
    if (date <= today) continue;
    for (const item of itemsForDate(items, date)) {
      nextCandidates.push({ date, title: item.title, time: item.startTime ?? "99:99" });
    }
    for (const article of articleSlotsForDate(articles, date)) {
      nextCandidates.push({ date, title: article.title, time: article.time });
    }
  }
  nextCandidates.sort((a, b) =>
    a.date === b.date ? a.time.localeCompare(b.time) : a.date.localeCompare(b.date),
  );
  const nextUp = nextCandidates[0];

  return (
    <>
      <section className="relative isolate overflow-hidden bg-[#050b1b] px-4 pb-8 pt-[max(1.5rem,env(safe-area-inset-top))] text-white">
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,#050b1b_0%,#081020_14%,#0f1a30_27%,#1a2c4d_39%,#2f4c79_49%,#5c7dae_58%,#93aed6_67%,#c2d3ed_76%,#e2eaf6_86%,#eef2f9_100%)]"
        />
        <div
          aria-hidden
          className="absolute -left-24 top-6 h-56 w-[130%] rounded-[50%] bg-[#22395a]/45 blur-3xl"
        />
        <div
          aria-hidden
          className="absolute -right-24 top-40 h-72 w-[90%] rounded-[50%] bg-[#3d5d8c]/35 blur-3xl"
        />

        <div className="relative">
          <header className="flex items-start justify-between gap-4 px-1">
            <div>
              <h2 className="text-[2.05rem] font-semibold leading-none tracking-[-0.035em]">
                Today
              </h2>
              <p className="mt-2 text-[1.5rem] font-light leading-none tracking-[-0.02em] text-[#9fb3d1]">
                {formatDateShort(today)}
              </p>
              <div className="mt-3.5">
                <WeatherCard variant="line" tone="dark" initial={weather} />
              </div>
            </div>
            <ProgressRing
              percent={progress.percent}
              caption="Overall progress"
              tone="dark"
              size={88}
            />
          </header>

          <article className="mt-8 flex flex-col rounded-[28px] bg-[linear-gradient(180deg,#e9edf5_0%,#f7fafc_58%,#f6f8fb_100%)] px-5 pb-5 pt-6 text-[#0b0f18] shadow-[0_34px_70px_-34px_rgba(5,11,27,0.65)]">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-medium text-black/45">
                Today&apos;s focus
              </p>
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#f01d2c] text-white">
                <Play className="size-2.5 fill-current" aria-hidden />
              </span>
            </div>
            <h2 className="mt-6 text-[1.9rem] font-semibold leading-[1.06] tracking-[-0.04em]">
              {focus.title}
            </h2>
            <p className="mt-3.5 line-clamp-3 text-[13.5px] leading-[1.65] text-black/55">
              {focus.body}
            </p>
            <div className="mt-7">
              <a
                href={focus.href}
                className="flex w-full items-center justify-center gap-2.5 rounded-full bg-[#0b0f18] px-6 py-3.5 text-[13px] font-semibold text-white transition-transform active:scale-[0.99]"
              >
                <span>{focus.cta}</span>
                <span className="text-[12px] font-normal text-white/50">{focus.meta}</span>
              </a>
            </div>
          </article>

          <div className="mt-2.5 flex items-center gap-3 rounded-2xl bg-white/30 px-4 py-3 backdrop-blur-xl">
            <span className="shrink-0 text-[11.5px] text-[#46566f]">Next Up</span>
            {nextUp ? (
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-[#16223a]">
                {nextUp.title}
              </span>
            ) : (
              <span className="min-w-0 flex-1 text-[13px] text-[#46566f]">
                Nothing queued
              </span>
            )}
            {nextUp && nextUp.date !== today ? (
              <span className="shrink-0 text-[10px] uppercase tracking-wide text-[#46566f]">
                {formatDateShort(nextUp.date)}
              </span>
            ) : null}
          </div>

          <div className="mt-7 flex items-center justify-between px-1">
            <h2 className="text-[13px] font-medium text-[#16223a]">This week</h2>
            <span className="text-[12px] text-[#4a5b74]">{weekRange(week)}</span>
          </div>

          <div className="mt-2.5 grid grid-cols-7 gap-0.5">
            {week.map((date) => {
              const isToday = date === today;
              const dayItems = itemsForDate(items, date);
              const dayArticles = articleSlotsForDate(articles, date);
              const hasContent = dayItems.length + dayArticles.length > 0;
              return (
                <a
                  key={date}
                  href={`#day-${date}`}
                  aria-current={isToday ? "date" : undefined}
                  className={
                    isToday
                      ? "flex flex-col items-center rounded-[18px] bg-white px-1 py-5 text-[#0b0f18] shadow-[0_12px_28px_-18px_rgba(2,8,23,0.9)]"
                      : "flex flex-col items-center rounded-[18px] px-1 py-5 text-[#24344d] transition-colors hover:bg-white/25"
                  }
                >
                  <span className="text-[10px] font-medium leading-none">
                    {weekdayInitial(date)}
                  </span>
                  <span className="mt-1.5 text-[17px] font-medium leading-none tabular-nums">
                    {dayNumber(date)}
                  </span>
                  <span className="mt-1.5 flex h-1 items-center gap-0.5">
                    <span
                      className={
                        isToday
                          ? "size-1 rounded-full bg-[#0b0f18]"
                          : hasContent
                            ? "size-1 rounded-full bg-[#24344d]/70"
                            : "size-1 rounded-full bg-[#24344d]/25"
                      }
                    />
                  </span>
                </a>
              );
            })}
          </div>

          <div className="mt-7 flex justify-center">
            <Link
              href="/diary"
              className="rounded-full border border-white/50 bg-white/30 px-5 py-2.5 text-[11.5px] text-[#3e4f6a] backdrop-blur transition-colors hover:border-white/70 hover:text-[#162032]"
            >
              I want to become…
            </Link>
          </div>
        </div>
      </section>

      <div className="bg-[#eef2f9] px-4 pb-2 pt-5 text-[#0b1220]">
        <section
          id="today-schedule"
          aria-labelledby="today-schedule-heading"
          className="scroll-mt-24"
        >
          <div className="flex items-end justify-between gap-3 px-1">
            <h2 id="today-schedule-heading" className="text-[1.35rem] font-semibold tracking-[-0.02em]">
              Today&apos;s schedule
            </h2>
            <span className="pb-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#697386]">
              {todayItems.length + todayArticles.length} shown
            </span>
          </div>

          {todayItems.length + todayArticles.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-[#c9d3e3] bg-white/60 px-4 py-5 text-sm leading-6 text-[#697386]">
              {signedIn
                ? "Nothing on today's schedule. Add a reminder or habit below."
                : "Sign in to keep reminders, habits and scheduled articles on this calendar."}
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {todayItems.map((item) => (
                <CalendarItemCard
                  key={item.id}
                  item={item}
                  date={today}
                  month={month}
                  checked={done.has(item.id)}
                />
              ))}
              {todayArticles.map((article) => (
                <div
                  key={article.id}
                  className="rounded-xl border border-[#cfd9ea] bg-white px-3 py-2.5"
                >
                  <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
                    <span className="font-mono text-[10px] leading-4 text-[#4967e8]">
                      {formatClockTime(article.time)}
                    </span>
                    <div className="min-w-0 border-l border-[#4967e8]/30 pl-3">
                      <p className="truncate text-sm text-[#0b1220]">{article.title}</p>
                      <p className="mt-0.5 text-[10px] uppercase tracking-wide text-[#697386]">
                        Article · {article.status === "pending" ? "pending review" : "scheduled"}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="mt-5">
          <HabitsCard items={items} checks={checks} today={today} />
        </div>

        {signedIn ? (
          <p className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-[#d8e0ee] bg-white/70 px-4 py-3 text-xs text-[#697386]">
            Need to add a lesson or reminder?
            <a
              href="#calendar-add"
              className="rounded-full bg-[#0b0f18] px-3.5 py-1.5 text-[11px] font-medium text-white"
            >
              Add item
            </a>
          </p>
        ) : (
          <p className="mt-3 text-center text-xs text-[#697386]">
            <Link href="/login?next=/calendar" className="font-medium text-[#0b1220] underline underline-offset-4">
              Sign in
            </Link>{" "}
            to see your reminders, habits and article slots here.
          </p>
        )}
      </div>
    </>
  );
}
