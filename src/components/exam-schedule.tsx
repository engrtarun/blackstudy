"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CalendarPlus,
  ChevronRight,
  ExternalLink,
  FileText,
} from "lucide-react";
import {
  cbseExamSession,
  countdownLabel,
  daysUntil,
  defaultExamSession,
  examPaperHref,
  focusIndex,
  formatClock,
  formatExamDate,
  formatShortDate,
  formatTime12,
  formatWeekday,
  paperDateTime,
  paperPhase,
  type ExamPaper,
  type ExamSession,
} from "@/data/exams";
import { useNow } from "@/lib/use-now";
import { useCourseSelection } from "@/lib/course-selection";
import { cn } from "@/lib/utils";

function StatusChip({ phase, label }: { phase: "upcoming" | "live" | "done"; label: string }) {
  if (phase === "live") {
    return (
      <span className="label inline-flex items-center gap-1.5 rounded-full bg-lime px-2.5 py-1 text-ink">
        <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-ink" />
        In progress
      </span>
    );
  }
  if (phase === "done") {
    return <span className="label rounded-full border border-line px-2.5 py-1 text-muted">{label}</span>;
  }
  return <span className="label rounded-full border border-paper/25 px-2.5 py-1 text-paper/80">{label}</span>;
}

function Countdown({ paper }: { paper: ExamPaper }) {
  const [seconds, setSeconds] = useState<number | null>(null);
  const target = paperDateTime(paper, "start");

  // 1s tick. The parent only mounts this while the paper is upcoming, so no
  // phase branch is needed here — unmount is the phase change.
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, target - Date.now()));
    // Defer the first read past hydration (same reason as useNow).
    const frame = window.requestAnimationFrame(tick);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(id);
    };
  }, [target]);

  if (seconds === null) return null;
  return (
    <span className="font-mono text-sm tabular-nums text-lime" aria-label="Time until this paper starts">
      {formatClock(seconds)}
    </span>
  );
}

function ScheduleRow({
  paper,
  index,
  now,
  effectiveNow,
  focused,
}: {
  paper: ExamPaper;
  index: number;
  now: number | null;
  effectiveNow: number;
  focused: boolean;
}) {
  const phase = paperPhase(paper, effectiveNow);
  // Before hydration there is no "now", so use the date. A relative label
  // like "Today" would be wrong on the server's build-time clock.
  const label =
    now === null ? formatShortDate(paper) : countdownLabel(paper, now);
  const materialHref = examPaperHref(paper);

  return (
    <li
      className={cn(
        "relative border-t border-line transition-colors",
        focused && phase === "upcoming" && "bg-forest/70",
      )}
    >
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3 px-4 py-5 sm:px-6">
        {/* Date block — mono, tabular, the row's anchor on mobile */}
        <div className="flex w-16 shrink-0 flex-col items-start">
          <span className="font-mono text-xs text-muted">{formatWeekday(paper)}</span>
          <span className="font-serif text-2xl leading-none text-paper">{formatExamDate(paper).split(" ")[0]}</span>
          <span className="font-mono text-[0.6875rem] text-muted">
            {formatExamDate(paper).split(" ").slice(1).join(" ")}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-[0.6875rem] text-muted">{paper.code}</span>
            <StatusChip phase={phase} label={label} />
          </div>
          <h3 className="mt-1.5 text-base font-medium leading-snug text-paper">{paper.subject}</h3>
          <p className="mt-1 font-mono text-xs text-muted">
            {paper.start}–{paper.end} IST · {paper.durationMinutes} min · {paper.marks} marks
          </p>
          {materialHref ? (
            <Link
              href={materialHref}
              className="label mt-3 inline-flex min-h-8 items-center gap-1.5 rounded-sm border border-line px-2.5 text-paper/80 transition-colors hover:border-paper/40 hover:text-paper"
            >
              <BookOpen className="size-3.5" aria-hidden />
              Study material
              <ChevronRight className="size-3" aria-hidden />
            </Link>
          ) : null}
          {focused && phase === "upcoming" ? (
            <div className="mt-2.5">
              <Countdown paper={paper} />
            </div>
          ) : null}
        </div>

        <span className="label ml-auto hidden shrink-0 text-muted sm:block">
          {String(index + 1).padStart(2, "0")}
        </span>
      </div>
      {focused && phase === "upcoming" ? (
        <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 bg-lime" />
      ) : null}
    </li>
  );
}

export function ExamSchedule({
  session,
  documentHref,
  documentSourceHref,
  calendarHref = "/exams/calendar",
}: {
  session: ExamSession;
  documentHref: string;
  documentSourceHref?: string;
  calendarHref?: string;
}) {
  const now = useNow(30_000);
  const railRef = useRef<HTMLDivElement>(null);
  const [autoScrolled, setAutoScrolled] = useState(false);

  const effectiveNow = now ?? Date.parse(`${session.papers[0].date}T00:00:00+05:30`);
  const focus = useMemo(
    () => focusIndex(session.papers, effectiveNow),
    [session.papers, effectiveNow],
  );
  const focusedPaper = session.papers[focus];

  // Slide the timeline rail to the active marker once, after hydration.
  useEffect(() => {
    if (autoScrolled || now === null || !railRef.current) return;
    const rail = railRef.current;
    const marker = rail.querySelector<HTMLElement>('[data-focus="true"]');
    if (marker) {
      rail.scrollLeft = marker.offsetLeft - rail.clientWidth / 2 + marker.clientWidth / 2;
    }
    setAutoScrolled(true);
  }, [now, autoScrolled]);

  const remaining = session.papers.filter((paper) => paperPhase(paper, effectiveNow) !== "done").length;

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-forest/40">
      {/* Timeline rail: dates on a line, focus auto-advances as days pass */}
      <div
        ref={railRef}
        className="flex gap-1 overflow-x-auto border-b border-line px-4 py-5 sm:px-6"
        role="list"
        aria-label="Exam timeline"
      >
        {session.papers.map((paper, index) => {
          const phase = paperPhase(paper, effectiveNow);
          const isFocus = index === focus;
          return (
            <div
              key={paper.code}
              role="listitem"
              data-focus={isFocus ? "true" : "false"}
              className={cn(
                "flex min-w-24 flex-1 flex-col gap-2 border-t-2 pt-3 transition-colors",
                isFocus ? "border-lime" : phase === "done" ? "border-line" : "border-paper/25",
              )}
            >
              <span
                className={cn(
                  "font-mono text-[0.6875rem]",
                  isFocus ? "text-lime" : "text-muted",
                )}
              >
                {formatWeekday(paper)} {formatExamDate(paper).split(" ")[0]}
              </span>
              <span
                className={cn(
                  "text-xs leading-snug",
                  isFocus ? "text-paper" : "text-muted",
                  phase === "done" && "line-through decoration-line",
                )}
              >
                {paper.subject.length > 26 ? `${paper.subject.slice(0, 24)}…` : paper.subject}
              </span>
            </div>
          );
        })}
      </div>

      {/* Focus strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-ink/60 px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <p className="label text-muted">
            {remaining === 0 ? "Schedule complete" : remaining === 1 ? "Last paper" : `${remaining} papers left`}
          </p>
          <p className="mt-1 truncate text-sm text-paper">
            Next up: <span className="text-lime">{focusedPaper.subject}</span>
            {remaining > 0
              ? ` · ${
                  now === null
                    ? formatShortDate(focusedPaper)
                    : countdownLabel(focusedPaper, effectiveNow)
                }`
              : ""}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <a
            href={documentHref}
            className="label inline-flex items-center gap-1.5 rounded-sm border border-line px-3 py-2 text-muted transition-colors hover:border-paper/40 hover:text-paper"
          >
            <FileText className="size-3.5" aria-hidden />
            Official PDF
            <ChevronRight className="size-3" aria-hidden />
          </a>
          {documentSourceHref ? (
            <a
              href={documentSourceHref}
              target="_blank"
              rel="noopener noreferrer"
              className="label inline-flex items-center gap-1.5 rounded-sm border border-line px-3 py-2 text-muted transition-colors hover:border-paper/40 hover:text-paper"
            >
              Official source
              <ExternalLink className="size-3" aria-hidden />
            </a>
          ) : null}
        </div>
      </div>

      <ul aria-label="Exam schedule">
        {session.papers.map((paper, index) => (
          <ScheduleRow
            key={paper.code}
            paper={paper}
            index={index}
            now={now}
            effectiveNow={effectiveNow}
            focused={index === focus}
          />
        ))}
      </ul>

      <div className="border-t border-line px-4 py-4 sm:px-6">
        <a
          href={calendarHref}
          className="label inline-flex items-center gap-2 text-lime underline underline-offset-4 hover:text-paper"
        >
          <CalendarPlus className="size-3.5" aria-hidden />
          Add all papers to your calendar (.ics)
        </a>
      </div>
    </div>
  );
}

/** The homepage strip only earns its space near the exam. */
const BANNER_WINDOW_DAYS = 15;

/** "Tomorrow, 9:30 am IST" or "8 Dec, 9:30 am IST" for the homepage strip. */
function bannerWhen(paper: ExamPaper, now: number): string {
  const days = daysUntil(paper, now);
  const day =
    days <= 0
      ? "Today"
      : days === 1
        ? "Tomorrow"
        : formatShortDate(paper);
  return `${day}, ${formatTime12(paper.start)} IST`;
}

/** Static strip for the homepage: next paper, date, countdown, one link.
 *  Hidden until the next paper is within 15 days, and once every paper is
 *  over. A live paper stays visible until it ends. */
export function ExamBanner({ sessions }: { sessions: ExamSession[] }) {
  const course = useCourseSelection();
  const fallback = defaultExamSession(sessions);
  const activeSession =
    course === "cbse-12"
      ? cbseExamSession
      : course === "cbse-10"
        ? sessions.find((item) => item.programme === "Class 10 CBSE") ?? fallback
        : fallback;
  const now = useNow(30_000);

  if (!activeSession) return null;

  // Wait for the client clock: hiding after a server-rendered banner would
  // shift the page on every load.
  if (now === null) return null;

  const focus = focusIndex(activeSession.papers, now);
  const paper = activeSession.papers[focus];
  const phase = paperPhase(paper, now);
  const allDone = activeSession.papers.every((item) => paperPhase(item, now) === "done");

  if (allDone || (phase !== "live" && daysUntil(paper, now) > BANNER_WINDOW_DAYS)) {
    return null;
  }

  return (
    <section className="border-b border-line bg-forest/70">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 md:px-10">
        <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-3">
          <div className="flex items-center gap-2">
            <span className="label inline-flex shrink-0 items-center gap-1.5 rounded-full border border-lime/35 bg-lime/10 px-2.5 py-0.5 text-[0.6875rem] text-lime">
              <span aria-hidden className="size-1.5 rounded-full bg-lime" />
              {phase === "live" ? "Live now" : "Next exam"}
            </span>
            <span className="font-mono text-[0.7rem] text-muted sm:hidden">
              {phase === "live"
                ? `till ${formatTime12(paper.end)} IST`
                : bannerWhen(paper, now)}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[0.8125rem] font-medium text-paper sm:mt-0 sm:text-sm">
            {paper.subject}
          </p>
          <span
            aria-hidden
            className="hidden shrink-0 text-line sm:inline"
          >
            ·
          </span>
          <span className="hidden shrink-0 font-mono text-xs text-muted sm:inline">
            {phase === "live"
              ? `till ${formatTime12(paper.end)} IST`
              : bannerWhen(paper, now)}
          </span>
        </div>

        <Link
          href="/exams"
          className="label inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-line bg-card/85 px-3 text-xs text-paper transition-colors hover:border-lime/50 hover:text-lime sm:min-h-8"
        >
          Schedule
          <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </section>
  );
}
