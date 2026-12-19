"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  ListOrdered,
  LockKeyhole,
  Plus,
  Printer,
  RotateCcw,
  Scissors,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  inviteToSharedDiary,
  purgeDiaryEntry,
  respondToSharedDiaryInvite,
  restoreDiaryEntry,
  saveDiaryBook,
  saveDiaryEntry,
  tearOutDiaryEntry,
} from "@/lib/actions/diary";
import { lockDiaryNow } from "@/lib/actions/diary-lock";
import { DiaryCoverField } from "@/components/diary/diary-cover-field";
import { DiaryPagesManager, type DiaryPageItem } from "@/components/diary/pages-manager";
import { cn } from "@/lib/utils";

export type DiaryTimelineEntry = {
  id: string;
  title: string;
  body: string;
  pageNumber: number | null;
  entryDate: string;
  createdAt: string;
  updatedAt: string;
  mood: string | null;
  tags: string[];
  mediaLinks: string[];
  visibility: string;
  status: "sealed" | "draft" | "torn";
};

export type DiaryTornPage = {
  id: string;
  title: string;
  pageNumber: number | null;
  daysLeft: number;
  expired: boolean;
};

export type DiarySharedBookItem = {
  id: string;
  title: string;
  bookType: "collab" | "partner";
  status: "pending" | "accepted" | "declined" | "revoked";
  isOwner: boolean;
  ownerUsername: string;
  coverUrl: string | null;
};

const DIARY_TIME_ZONE = "Asia/Kolkata";

const MOOD_OPTIONS = [
  { value: "", label: "No mood" },
  { value: "great", label: "Great" },
  { value: "good", label: "Good" },
  { value: "okay", label: "Okay" },
  { value: "low", label: "Low" },
  { value: "tough", label: "Tough" },
] as const;

function getDateKey(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return getDateKey(new Date());
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DIARY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

function addDays(dateKey: string, delta: number): string {
  const date = new Date(`${dateKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function formatTime(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "--:--";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: DIARY_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function formatWeekdayShort(dateKey: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
  }).format(new Date(`${dateKey}T12:00:00Z`));
}

function formatDayNumber(dateKey: string): string {
  return String(new Date(`${dateKey}T12:00:00Z`).getUTCDate());
}

function formatMonthYear(dateKey: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    month: "short",
    year: "numeric",
  }).format(new Date(`${dateKey}T12:00:00Z`));
}

function formatDayDividerLabel(dateKey: string, todayKey: string): string {
  const yesterdayKey = addDays(todayKey, -1);
  const shortDate = new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(new Date(`${dateKey}T12:00:00Z`));
  if (dateKey === todayKey) return `Today · ${shortDate}`;
  if (dateKey === yesterdayKey) return `Yesterday · ${shortDate}`;
  const weekday = formatWeekdayShort(dateKey);
  return `${weekday} · ${shortDate}`;
}

export function DiaryTimelineHub({
  bookTitle,
  coverUrl,
  entries,
  tornPages,
  sharedBooks = [],
  canCreateShared = false,
  lockEnabled,
  currentQuery,
  notice,
  coverError,
  serverNowIso,
}: {
  bookTitle: string;
  coverUrl: string | null;
  entries: DiaryTimelineEntry[];
  tornPages: DiaryTornPage[];
  sharedBooks?: DiarySharedBookItem[];
  canCreateShared?: boolean;
  lockEnabled: boolean;
  currentQuery: string;
  notice: { text: string; tone: "ok" | "error" } | null;
  coverError: string | null;
  serverNowIso: string;
}) {
  const [todayKey, setTodayKey] = useState(() => getDateKey(serverNowIso));
  // Anchor the visible 7-day window so today is always the rightmost day (never future days).
  const [windowEndDay, setWindowEndDay] = useState(() => getDateKey(serverNowIso));
  const [selectedDay, setSelectedDay] = useState(() => getDateKey(serverNowIso));
  const [filterMode, setFilterMode] = useState<"day" | "all">("all");
  const [viewMode, setViewMode] = useState<"timeline" | "arrange">("timeline");
  const [nowTime, setNowTime] = useState(() => formatTime(serverNowIso));
  const [searchOpen, setSearchOpen] = useState(Boolean(currentQuery));
  const [bookDrawerOpen, setBookDrawerOpen] = useState(Boolean(coverError));
  const [editorEntry, setEditorEntry] = useState<DiaryTimelineEntry | "new" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Live clock for today's divider pill.
  useEffect(() => {
    const update = () => {
      const now = new Date();
      setNowTime(formatTime(now));
      setTodayKey(getDateKey(now));
    };
    const id = window.setInterval(update, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Keyboard accessibility: Escape closes open overlays.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (editorEntry) {
        setEditorEntry(null);
        setConfirmDelete(false);
      } else if (bookDrawerOpen) {
        setBookDrawerOpen(false);
      } else if (searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editorEntry, bookDrawerOpen, searchOpen]);

  const entryCountsByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      const key = getDateKey(entry.entryDate);
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [entries]);

  // 7-day strip ending at windowEndDay (clamped to <= todayKey — no future days!).
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const key = addDays(windowEndDay, index - 6);
      const isFuture = key > todayKey;
      return {
        key,
        weekday: formatWeekdayShort(key).toUpperCase(),
        day: formatDayNumber(key),
        isSelected: key === selectedDay,
        isToday: key === todayKey,
        isFuture,
        count: entryCountsByDay.get(key) ?? 0,
      };
    });
  }, [windowEndDay, selectedDay, todayKey, entryCountsByDay]);

  const canGoNextWeek = windowEndDay < todayKey;

  const filteredEntries = useMemo(() => {
    const list =
      filterMode === "day"
        ? entries.filter((entry) => getDateKey(entry.entryDate) === selectedDay)
        : entries;
    return [...list].sort(
      (a, b) => Date.parse(b.entryDate) - Date.parse(a.entryDate),
    );
  }, [entries, filterMode, selectedDay]);

  // Group entries strictly by day so the orange bar acts as a real day divider.
  const dayGroups = useMemo(() => {
    const groups: { dateKey: string; label: string; items: DiaryTimelineEntry[] }[] = [];
    for (const entry of filteredEntries) {
      const key = getDateKey(entry.entryDate);
      const last = groups.at(-1);
      if (last && last.dateKey === key) {
        last.items.push(entry);
      } else {
        groups.push({
          dateKey: key,
          label: formatDayDividerLabel(key, todayKey),
          items: [entry],
        });
      }
    }
    return groups;
  }, [filteredEntries, todayKey]);

  const managerItems: DiaryPageItem[] = useMemo(
    () =>
      entries.map((entry) => ({
        id: entry.id,
        title: entry.title,
        pageNumber: entry.status === "draft" ? null : entry.pageNumber,
        entryDate: entry.entryDate,
        mood: entry.mood,
        tags: entry.tags,
        excerpt: `${entry.body.slice(0, 320)}${entry.body.length > 320 ? "…" : ""}`,
        visibility: entry.visibility,
      })),
    [entries],
  );

  const tornNumbers = useMemo(
    () =>
      tornPages
        .map((page) => page.pageNumber)
        .filter((n): n is number => typeof n === "number"),
    [tornPages],
  );

  const headerWeekday = formatWeekdayShort(selectedDay);
  const headerDayNum = formatDayNumber(selectedDay);

  function openEditor(entry: DiaryTimelineEntry | "new") {
    setConfirmDelete(false);
    setEditorEntry(entry);
  }

  return (
    <div className="diary-timeline-shell min-h-[calc(100dvh-4rem)]">
      <div aria-hidden="true" className="diary-timeline-glow" />

      <main className="relative z-10 mx-auto w-full max-w-2xl px-4 pb-24 pt-6 sm:px-6 md:max-w-3xl md:pt-9">
        {/* Top utility bar */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setBookDrawerOpen(true)}
            aria-label={`Diary settings for ${bookTitle}`}
            className="group inline-flex min-w-0 max-w-[65%] items-center gap-2.5 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] py-1 pl-1 pr-3 text-left transition-colors hover:border-[var(--dt-accent)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60"
          >
            <span className="relative grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--dt-pill)] text-[var(--dt-accent)]">
              {coverUrl ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-cover bg-center"
                  style={{ backgroundImage: `url(${coverUrl})` }}
                />
              ) : (
                <BookOpen className="size-3.5" aria-hidden />
              )}
            </span>
            <span className="truncate text-xs font-medium text-[var(--dt-text)]">
              {bookTitle}
            </span>
            <Settings2
              className="size-3.5 shrink-0 text-[var(--dt-muted)] transition-colors group-hover:text-[var(--dt-text)]"
              aria-hidden
            />
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen((open) => !open)}
              aria-label="Search pages"
              aria-expanded={searchOpen}
              className={cn(
                "grid size-9 place-items-center rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] text-[var(--dt-muted)] transition-colors hover:text-[var(--dt-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60",
                searchOpen && "border-[var(--dt-accent)]/50 text-[var(--dt-accent)]",
              )}
            >
              <Search className="size-4" aria-hidden />
            </button>

            {lockEnabled ? (
              <form action={lockDiaryNow}>
                <input type="hidden" name="next" value="/diary" />
                <button
                  type="submit"
                  aria-label="Lock diary"
                  className="grid size-9 place-items-center rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] text-[var(--dt-muted)] transition-colors hover:border-[var(--dt-accent)]/50 hover:text-[var(--dt-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60"
                >
                  <LockKeyhole className="size-4" aria-hidden />
                </button>
              </form>
            ) : (
              <Link
                href="/settings/diary-lock"
                aria-label="Diary lock settings"
                className="grid size-9 place-items-center rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] text-[var(--dt-muted)] transition-colors hover:border-[var(--dt-accent)]/50 hover:text-[var(--dt-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60"
              >
                <LockKeyhole className="size-4" aria-hidden />
              </Link>
            )}

            <button
              type="button"
              onClick={() => openEditor("new")}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--dt-accent)] px-3.5 text-xs font-semibold text-white transition-transform active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/70"
            >
              <Plus className="size-3.5" aria-hidden />
              <span>New</span>
            </button>
          </div>
        </div>

        {/* Bold weekday + day number header */}
        <header className="mt-6 flex items-baseline justify-between gap-4">
          <div className="flex items-baseline gap-0.5">
            <h1 className="text-[3.1rem] font-semibold leading-none tracking-[-0.04em] text-[var(--dt-text)] sm:text-[3.7rem]">
              {headerWeekday}
            </h1>
            <span
              aria-hidden="true"
              className="inline-block size-3.5 rounded-full bg-[var(--dt-accent)] sm:size-4"
            />
          </div>
          <div className="text-right">
            <span className="block text-[2.9rem] font-normal leading-none tracking-[-0.04em] text-[var(--dt-muted)]/60 tabular-nums sm:text-[3.5rem]">
              {headerDayNum}
            </span>
            <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--dt-muted)]">
              {formatMonthYear(selectedDay)}
            </span>
          </div>
        </header>

        {/* Horizontal 7-day strip (past & today only — future dates disabled) */}
        <section aria-label="Calendar strip" className="mt-7">
          <div className="flex items-start gap-1">
            <button
              type="button"
              aria-label="Previous week"
              onClick={() => {
                const nextEnd = addDays(windowEndDay, -7);
                setWindowEndDay(nextEnd);
                setSelectedDay(nextEnd);
              }}
              className="mt-1 grid size-8 shrink-0 place-items-center rounded-full text-[var(--dt-muted)] transition-colors hover:bg-[var(--dt-surface)] hover:text-[var(--dt-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>

            <div className="grid flex-1 grid-cols-7 gap-1">
              {weekDays.map((d) => (
                <button
                  key={d.key}
                  type="button"
                  disabled={d.isFuture}
                  onClick={() => {
                    if (d.isFuture) return;
                    setSelectedDay(d.key);
                    setFilterMode("day");
                  }}
                  aria-pressed={d.isSelected && filterMode === "day"}
                  aria-disabled={d.isFuture || undefined}
                  aria-label={`${d.weekday} ${d.day}${d.isFuture ? ", upcoming" : `, ${d.count} ${d.count === 1 ? "page" : "pages"}`}`}
                  className={cn(
                    "group flex flex-col items-center gap-1.5 rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60",
                    d.isFuture && "cursor-not-allowed opacity-30",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-9 place-items-center rounded-xl text-[15px] font-medium tabular-nums transition-all sm:size-10",
                      d.isSelected && !d.isFuture
                        ? "bg-[var(--dt-pill)] text-[var(--dt-text)] ring-1 ring-[var(--dt-line-strong)]"
                        : !d.isFuture
                          ? "text-[var(--dt-muted)] group-hover:bg-[var(--dt-surface)] group-hover:text-[var(--dt-text)]"
                          : "text-[var(--dt-muted)]",
                    )}
                  >
                    {d.day}
                  </span>
                  <span
                    className={cn(
                      "font-mono text-[10px] tracking-[0.12em]",
                      d.isSelected && !d.isFuture
                        ? "font-semibold text-[var(--dt-accent)]"
                        : d.isToday
                          ? "text-[var(--dt-text)]"
                          : "text-[var(--dt-muted)]/80",
                    )}
                  >
                    {d.weekday}
                  </span>
                  <span className="flex flex-col items-center" aria-hidden="true">
                    <span
                      className={cn(
                        "h-3 w-px",
                        !d.isFuture && (d.count > 0 || d.isSelected)
                          ? "bg-[var(--dt-line-strong)]"
                          : "bg-transparent",
                      )}
                    />
                    <span
                      className={cn(
                        "size-1.5 rounded-full transition-colors",
                        d.isSelected && !d.isFuture
                          ? "bg-[var(--dt-accent)]"
                          : d.count > 0
                            ? "bg-[var(--dt-muted)]"
                            : "bg-transparent",
                      )}
                    />
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-label="Next week"
              disabled={!canGoNextWeek}
              onClick={() => {
                if (!canGoNextWeek) return;
                const nextEnd = addDays(windowEndDay, 7);
                const clamped = nextEnd > todayKey ? todayKey : nextEnd;
                setWindowEndDay(clamped);
                setSelectedDay(clamped);
              }}
              className="mt-1 grid size-8 shrink-0 place-items-center rounded-full text-[var(--dt-muted)] transition-colors hover:bg-[var(--dt-surface)] hover:text-[var(--dt-text)] disabled:cursor-not-allowed disabled:opacity-25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>

          <div className="mt-2 h-px w-full bg-[var(--dt-line)]" />

          {/* Clean filter & view tabs */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterMode("all")}
                aria-pressed={filterMode === "all"}
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60",
                  filterMode === "all"
                    ? "bg-[var(--dt-pill)] text-[var(--dt-text)] ring-1 ring-[var(--dt-line-strong)]"
                    : "text-[var(--dt-muted)] hover:text-[var(--dt-text)]",
                )}
              >
                All ({entries.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("day")}
                aria-pressed={filterMode === "day"}
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60",
                  filterMode === "day"
                    ? "bg-[var(--dt-pill)] text-[var(--dt-text)] ring-1 ring-[var(--dt-line-strong)]"
                    : "text-[var(--dt-muted)] hover:text-[var(--dt-text)]",
                )}
              >
                {selectedDay === todayKey ? "Today" : formatDayNumber(selectedDay)} ({entryCountsByDay.get(selectedDay) ?? 0})
              </button>
              {selectedDay !== todayKey ? (
                <button
                  type="button"
                  onClick={() => {
                    setWindowEndDay(todayKey);
                    setSelectedDay(todayKey);
                    setFilterMode("day");
                  }}
                  className="rounded-full px-2.5 py-1 text-[11px] font-medium text-[var(--dt-accent)] hover:underline"
                >
                  Today
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-1 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("timeline")}
                aria-pressed={viewMode === "timeline"}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                  viewMode === "timeline"
                    ? "bg-[var(--dt-pill)] text-[var(--dt-text)]"
                    : "text-[var(--dt-muted)] hover:text-[var(--dt-text)]",
                )}
              >
                Timeline
              </button>
              <button
                type="button"
                onClick={() => setViewMode("arrange")}
                aria-pressed={viewMode === "arrange"}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                  viewMode === "arrange"
                    ? "bg-[var(--dt-pill)] text-[var(--dt-text)]"
                    : "text-[var(--dt-muted)] hover:text-[var(--dt-text)]",
                )}
              >
                <ListOrdered className="size-3" aria-hidden />
                Arrange
              </button>
            </div>
          </div>
        </section>

        {/* Expandable inline search */}
        {searchOpen ? (
          <form action="/diary" className="mt-4 flex gap-2">
            <label className="flex min-h-10 flex-1 items-center gap-2 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3.5">
              <Search className="size-3.5 text-[var(--dt-muted)]" aria-hidden />
              <input
                name="q"
                defaultValue={currentQuery}
                placeholder="Search pages"
                autoFocus
                className="w-full bg-transparent text-sm text-[var(--dt-text)] outline-none placeholder:text-[var(--dt-muted)]"
              />
            </label>
            <button
              type="submit"
              className="rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-4 text-xs font-medium text-[var(--dt-text)] hover:border-[var(--dt-accent)]/50"
            >
              Find
            </button>
            {currentQuery ? (
              <Link
                href="/diary"
                aria-label="Clear search"
                className="grid size-10 place-items-center rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] text-[var(--dt-muted)] hover:text-[var(--dt-text)]"
              >
                <X className="size-4" aria-hidden />
              </Link>
            ) : null}
          </form>
        ) : null}

        {/* Status notice */}
        {notice ? (
          <p
            role={notice.tone === "error" ? "alert" : "status"}
            className={cn(
              "mt-4 rounded-xl border px-4 py-2.5 text-xs",
              notice.tone === "error"
                ? "border-red-500/35 bg-red-500/10 text-red-400"
                : "border-[var(--dt-accent)]/30 bg-[var(--dt-accent)]/10 text-[var(--dt-text)]",
            )}
          >
            {notice.text}
          </p>
        ) : null}

        {/* MAIN CONTENT */}
        {viewMode === "arrange" ? (
          <div className="mt-4">
            <DiaryPagesManager
              key={managerItems.map((i) => i.id).join("|")}
              items={managerItems}
              tornNumbers={tornNumbers}
              canArrange={!currentQuery && managerItems.length > 1}
            />
          </div>
        ) : (
          <section aria-label="Diary pages" className="mt-6">
            {dayGroups.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--dt-line-strong)] bg-[var(--dt-surface)]/50 px-6 py-12 text-center">
                <p className="text-sm font-medium text-[var(--dt-text)]">
                  {filterMode === "day"
                    ? `No pages on ${formatDayDividerLabel(selectedDay, todayKey)}`
                    : "No pages yet"}
                </p>
                <button
                  type="button"
                  onClick={() => openEditor("new")}
                  className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--dt-accent)] px-4 text-xs font-semibold text-white"
                >
                  <Plus className="size-3.5" aria-hidden />
                  New page
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {dayGroups.map((group) => {
                  const isTodayGroup = group.dateKey === todayKey;
                  return (
                    <div key={group.dateKey} className="space-y-3">
                      {/* Orange day divider bar categorizing each day clearly */}
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.04em]",
                            isTodayGroup
                              ? "bg-[var(--dt-accent)] text-white shadow-sm"
                              : "border border-[var(--dt-accent)]/35 bg-[var(--dt-accent)]/12 text-[var(--dt-accent)]",
                          )}
                        >
                          <span>{group.label}</span>
                          {isTodayGroup ? (
                            <span className="opacity-80 tabular-nums">· {nowTime}</span>
                          ) : null}
                        </span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "h-px flex-1",
                            isTodayGroup
                              ? "bg-[var(--dt-accent)]/70"
                              : "bg-[var(--dt-accent)]/25",
                          )}
                        />
                      </div>

                      <div className="space-y-3">
                        {group.items.map((entry, idx) => {
                          const isAccentCard = isTodayGroup && idx === 0 && entry.status === "sealed";
                          const timeLabel = formatTime(entry.entryDate);
                          return (
                            <article
                              key={entry.id}
                              className="grid grid-cols-[50px_minmax(0,1fr)] items-start gap-2.5 sm:grid-cols-[58px_minmax(0,1fr)] sm:gap-3.5"
                            >
                              <div className="pt-4 text-right">
                                <span className="block font-mono text-[11px] tabular-nums text-[var(--dt-muted)]">
                                  {timeLabel}
                                </span>
                              </div>

                              {/* Whole card is directly clickable like a Notion page */}
                              <button
                                type="button"
                                onClick={() => openEditor(entry)}
                                aria-label={`Open ${entry.title || "Untitled page"}`}
                                className={cn(
                                  "diary-entry-card group w-full min-w-0 overflow-hidden rounded-[20px] border border-[var(--dt-line)] bg-[var(--dt-card)] p-4 text-left transition-all hover:border-[var(--dt-line-strong)] hover:-translate-y-[1px] active:scale-[0.995] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/70 sm:p-5",
                                  isAccentCard && "diary-entry-card--accent",
                                )}
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <h2 className="min-w-0 break-words text-[15px] font-semibold leading-snug text-[var(--dt-text)] sm:text-base">
                                    {entry.title || "Untitled page"}
                                  </h2>
                                  {entry.status === "draft" ? (
                                    <span className="shrink-0 rounded-full border border-[var(--dt-line-strong)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--dt-muted)]">
                                      Draft
                                    </span>
                                  ) : entry.pageNumber ? (
                                    <span className="shrink-0 font-mono text-[10px] text-[var(--dt-muted)]">
                                      #{entry.pageNumber}
                                    </span>
                                  ) : null}
                                </div>

                                <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap break-words text-[14px] leading-[1.6] text-[var(--dt-text)]/80">
                                  {entry.body}
                                </p>

                                {entry.mood || entry.tags.length > 0 ? (
                                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                                    {entry.mood ? (
                                      <span className="rounded-full bg-[var(--dt-pill)] px-2.5 py-0.5 text-[11px] capitalize text-[var(--dt-text)]/85">
                                        {entry.mood}
                                      </span>
                                    ) : null}
                                    {entry.tags.map((tag) => (
                                      <span
                                        key={`${entry.id}-${tag}`}
                                        className="rounded-full border border-[var(--dt-line)] px-2.5 py-0.5 text-[11px] text-[var(--dt-muted)]"
                                      >
                                        #{tag}
                                      </span>
                                    ))}
                                  </div>
                                ) : null}
                              </button>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* NOTION-STYLE INSIDE-DIARY PAGE EDITOR MODAL */}
      {editorEntry !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editorEntry === "new" ? "New diary page" : editorEntry.title || "Diary page"}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-5"
          onClick={() => {
            setEditorEntry(null);
            setConfirmDelete(false);
          }}
        >
          <div
            className="flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[var(--dt-line-strong)] bg-[var(--dt-menu)] shadow-2xl sm:max-w-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Clean Notion-like top bar */}
            <div className="flex items-center justify-between gap-2 border-b border-[var(--dt-line)] px-5 py-3.5 sm:px-6">
              <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--dt-muted)]">
                <span>
                  {editorEntry === "new"
                    ? formatDayDividerLabel(todayKey, todayKey)
                    : `${formatDayDividerLabel(getDateKey(editorEntry.entryDate), todayKey)} · ${formatTime(editorEntry.entryDate)}`}
                </span>
                {editorEntry !== "new" && editorEntry.status === "draft" ? (
                  <span className="rounded-full border border-[var(--dt-line-strong)] px-2 py-0.5 text-[10px] uppercase">
                    Draft
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-1.5">
                {editorEntry !== "new" ? (
                  <Link
                    href={`/diary/${editorEntry.id}`}
                    aria-label="Open standalone page"
                    className="grid size-8 place-items-center rounded-full text-[var(--dt-muted)] transition-colors hover:bg-[var(--dt-pill)] hover:text-[var(--dt-text)]"
                  >
                    <ExternalLink className="size-4" aria-hidden />
                  </Link>
                ) : null}
                <button
                  type="button"
                  aria-label="Close page"
                  onClick={() => {
                    setEditorEntry(null);
                    setConfirmDelete(false);
                  }}
                  className="grid size-8 place-items-center rounded-full bg-[var(--dt-pill)] text-[var(--dt-muted)] hover:text-[var(--dt-text)]"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </div>

            <form action={saveDiaryEntry} className="flex flex-1 flex-col overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
              {editorEntry !== "new" ? (
                <input type="hidden" name="id" value={editorEntry.id} />
              ) : null}
              <input type="hidden" name="next" value="/diary" />

              {/* Seamless Notion-style title */}
              <input
                name="title"
                defaultValue={editorEntry === "new" ? "" : editorEntry.title}
                maxLength={160}
                placeholder="Untitled page"
                aria-label="Page title"
                className="w-full bg-transparent font-serif text-2xl font-medium tracking-[-0.01em] text-[var(--dt-text)] outline-none placeholder:text-[var(--dt-muted)]/55 sm:text-3xl"
              />

              {/* Compact property row */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-[var(--dt-line)] py-2.5">
                <select
                  name="mood"
                  aria-label="Mood"
                  defaultValue={editorEntry === "new" ? "" : (editorEntry.mood ?? "")}
                  className="min-h-8 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 text-xs text-[var(--dt-text)] outline-none focus:border-[var(--dt-accent)]"
                >
                  {MOOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <input
                  name="tags"
                  aria-label="Tags"
                  defaultValue={
                    editorEntry === "new" ? "" : editorEntry.tags.join(", ")
                  }
                  maxLength={300}
                  placeholder="tags, comma separated"
                  className="min-h-8 min-w-[140px] flex-1 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 text-xs text-[var(--dt-text)] outline-none placeholder:text-[var(--dt-muted)] focus:border-[var(--dt-accent)]"
                />

                <input type="hidden" name="visibility" value="private" />
              </div>

              {/* Distraction-free body */}
              <textarea
                name="body"
                required
                autoFocus={editorEntry === "new"}
                defaultValue={editorEntry === "new" ? "" : editorEntry.body}
                maxLength={20000}
                rows={10}
                aria-label="Page content"
                placeholder="Start writing..."
                className="mt-4 w-full flex-1 resize-none bg-transparent text-[15px] leading-[1.75] text-[var(--dt-text)] outline-none placeholder:text-[var(--dt-muted)]/55"
              />

              <input
                name="mediaLinks"
                aria-label="Media link"
                defaultValue={
                  editorEntry === "new" ? "" : editorEntry.mediaLinks.join("\n")
                }
                placeholder="Optional link (YouTube, image, Spotify...)"
                className="mt-3 min-h-9 w-full rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 text-xs text-[var(--dt-text)] outline-none placeholder:text-[var(--dt-muted)]/70 focus:border-[var(--dt-accent)]"
              />

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--dt-line)] pt-4">
                <div>
                  {editorEntry !== "new" ? (
                    confirmDelete ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="rounded-full border border-[var(--dt-line-strong)] px-3 py-1.5 text-xs text-[var(--dt-muted)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          formAction={tearOutDiaryEntry}
                          className="rounded-full bg-red-500 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          {editorEntry.status === "draft" ? "Delete" : "Tear out"}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        aria-label={editorEntry.status === "draft" ? "Delete draft" : "Tear out page"}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs text-red-400 transition-colors hover:bg-red-500/10"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        <span>{editorEntry.status === "draft" ? "Delete" : "Tear out"}</span>
                      </button>
                    )
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    name="status"
                    value="draft"
                    className="min-h-10 rounded-full border border-[var(--dt-line-strong)] px-4 text-xs font-medium text-[var(--dt-text)] hover:bg-[var(--dt-pill)]"
                  >
                    Draft
                  </button>
                  <button
                    type="submit"
                    name="status"
                    value="sealed"
                    className="min-h-10 rounded-full bg-[var(--dt-accent)] px-5 text-xs font-semibold text-white transition-transform active:scale-[0.98]"
                  >
                    Save
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* INSIDE-DIARY BOOK SETTINGS & COVER DRAWER */}
      {bookDrawerOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Diary settings"
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
          onClick={() => setBookDrawerOpen(false)}
        >
          <div
            className="h-full w-full max-w-md overflow-y-auto border-l border-[var(--dt-line-strong)] bg-[var(--dt-menu)] p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[var(--dt-text)]">Diary settings</h2>
              <button
                type="button"
                aria-label="Close settings"
                onClick={() => setBookDrawerOpen(false)}
                className="grid size-9 place-items-center rounded-full bg-[var(--dt-pill)] text-[var(--dt-muted)] hover:text-[var(--dt-text)]"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="relative mt-5 flex h-44 flex-col justify-between overflow-hidden rounded-2xl border border-[var(--dt-line)] bg-[var(--dt-surface)] p-5">
              {coverUrl ? (
                <>
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-cover bg-center"
                    style={{ backgroundImage: `url(${coverUrl})` }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/45"
                  />
                </>
              ) : null}
              <div className="relative flex items-center justify-between text-white/90">
                <BookOpen className="size-5" aria-hidden />
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] opacity-80">
                  Private
                </span>
              </div>
              <p
                className={cn(
                  "relative font-serif text-2xl",
                  coverUrl ? "text-white" : "text-[var(--dt-text)]",
                )}
              >
                {bookTitle}
              </p>
            </div>

            <form action={saveDiaryBook} className="mt-5 space-y-4">
              {coverError ? (
                <p role="alert" className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                  {coverError === "size"
                    ? "Max image size is 900 KB."
                    : "Use JPG, PNG, WebP, or GIF."}
                </p>
              ) : null}

              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--dt-muted)]">
                  Diary name
                </span>
                <input
                  name="bookTitle"
                  defaultValue={bookTitle}
                  maxLength={80}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3.5 text-sm text-[var(--dt-text)] outline-none focus:border-[var(--dt-accent)]"
                />
              </label>

              <div>
                <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--dt-muted)]">
                  <ImageIcon className="size-3" aria-hidden />
                  Cover image
                </span>
                <DiaryCoverField />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="min-h-10 rounded-full bg-[var(--dt-accent)] px-5 text-xs font-semibold text-white"
                >
                  Save cover
                </button>
                {coverUrl ? (
                  <button
                    type="submit"
                    name="removeCover"
                    value="1"
                    className="min-h-10 rounded-full border border-[var(--dt-line-strong)] px-4 text-xs text-[var(--dt-muted)] hover:text-[var(--dt-text)]"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </form>

            <div className="mt-6 border-t border-[var(--dt-line)] pt-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--dt-muted)]">
                Security
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link
                  href="/settings/diary-lock"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--dt-line-strong)] bg-[var(--dt-surface)] px-3.5 text-xs text-[var(--dt-text)] hover:border-[var(--dt-accent)]/50"
                >
                  <ShieldCheck className="size-3.5 text-[var(--dt-accent)]" aria-hidden />
                  PIN / Face / Fingerprint
                </Link>
                {lockEnabled ? (
                  <form action={lockDiaryNow}>
                    <input type="hidden" name="next" value="/diary" />
                    <button
                      type="submit"
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--dt-line)] px-3.5 text-xs text-[var(--dt-muted)] hover:text-[var(--dt-text)]"
                    >
                      <LockKeyhole className="size-3.5" aria-hidden />
                      Lock now
                    </button>
                  </form>
                ) : null}
              </div>
            </div>

            {tornPages.length > 0 ? (
              <div className="mt-6 border-t border-[var(--dt-line)] pt-5">
                <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--dt-muted)]">
                  <Scissors className="size-3" aria-hidden />
                  Torn-out ({tornPages.length})
                </p>
                <ul className="mt-3 space-y-2">
                  {tornPages.map((page) => (
                    <li
                      key={page.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[var(--dt-text)]">
                          {page.title || "Untitled page"}
                        </p>
                        <p className="text-[10px] text-[var(--dt-muted)]">
                          {page.expired ? "Expired" : `${page.daysLeft}d left`}
                        </p>
                      </div>
                      {page.expired ? (
                        <form action={purgeDiaryEntry}>
                          <input type="hidden" name="id" value={page.id} />
                          <button className="rounded-full border border-[var(--dt-line)] px-2.5 py-1 text-[11px] text-red-400">
                            Remove
                          </button>
                        </form>
                      ) : (
                        <form action={restoreDiaryEntry}>
                          <input type="hidden" name="id" value={page.id} />
                          <button className="inline-flex items-center gap-1 rounded-full border border-[var(--dt-line-strong)] px-2.5 py-1 text-[11px] text-[var(--dt-text)]">
                            <RotateCcw className="size-3" aria-hidden />
                            Restore
                          </button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-6 border-t border-[var(--dt-line)] pt-5">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--dt-muted)]">
                  <Users className="size-3" aria-hidden />
                  Shared &amp; Partner Diaries
                </p>
              </div>

              {sharedBooks.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {sharedBooks.map((book) => (
                    <li
                      key={`${book.id}-${book.isOwner ? "own" : "mem"}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] p-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-[var(--dt-pill)] text-[var(--dt-accent)]">
                          {book.coverUrl ? (
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 bg-cover bg-center"
                              style={{ backgroundImage: `url(${book.coverUrl})` }}
                            />
                          ) : book.bookType === "partner" ? (
                            <Heart className="size-3.5" aria-hidden />
                          ) : (
                            <Users className="size-3.5" aria-hidden />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-[var(--dt-text)]">
                            {book.title}
                          </p>
                          <p className="text-[10px] text-[var(--dt-muted)]">
                            {book.bookType === "partner" ? "Partner 1-on-1" : "Collab"}
                            {!book.isOwner ? ` · @${book.ownerUsername}` : ""}
                            {book.status === "pending" ? " · Pending" : ""}
                          </p>
                        </div>
                      </div>

                      {!book.isOwner && book.status === "pending" ? (
                        <div className="flex shrink-0 items-center gap-1">
                          <form action={respondToSharedDiaryInvite}>
                            <input type="hidden" name="id" value={book.id} />
                            <button
                              name="response"
                              value="accept"
                              className="rounded-full bg-[var(--dt-accent)] px-2.5 py-1 text-[10px] font-semibold text-white"
                            >
                              Accept
                            </button>
                          </form>
                          <form action={respondToSharedDiaryInvite}>
                            <input type="hidden" name="id" value={book.id} />
                            <button
                              name="response"
                              value="decline"
                              className="rounded-full border border-[var(--dt-line-strong)] px-2 py-1 text-[10px] text-[var(--dt-muted)]"
                            >
                              No
                            </button>
                          </form>
                        </div>
                      ) : (
                        <Link
                          href={`/diary/shared/${book.id}`}
                          className="shrink-0 rounded-full border border-[var(--dt-line-strong)] px-3 py-1 text-[11px] font-medium text-[var(--dt-text)] hover:border-[var(--dt-accent)]/50"
                        >
                          Open
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}

              {canCreateShared ? (
                <form action={inviteToSharedDiary} className="mt-3 space-y-2 rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)]/70 p-3">
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="cursor-pointer">
                      <input type="radio" name="bookType" value="collab" defaultChecked className="peer sr-only" />
                      <span className="flex min-h-8 items-center justify-center gap-1 rounded-lg border border-[var(--dt-line)] text-[11px] text-[var(--dt-muted)] peer-checked:border-[var(--dt-accent)] peer-checked:bg-[var(--dt-accent)]/15 peer-checked:text-[var(--dt-text)]">
                        <Users className="size-3" aria-hidden />
                        Collab
                      </span>
                    </label>
                    <label className="cursor-pointer">
                      <input type="radio" name="bookType" value="partner" className="peer sr-only" />
                      <span className="flex min-h-8 items-center justify-center gap-1 rounded-lg border border-[var(--dt-line)] text-[11px] text-[var(--dt-muted)] peer-checked:border-[var(--dt-accent)] peer-checked:bg-[var(--dt-accent)]/15 peer-checked:text-[var(--dt-text)]">
                        <Heart className="size-3" aria-hidden />
                        Partner (1-on-1)
                      </span>
                    </label>
                  </div>
                  <input
                    name="title"
                    maxLength={80}
                    placeholder="Diary name"
                    className="min-h-9 w-full rounded-lg border border-[var(--dt-line)] bg-[var(--dt-menu)] px-3 text-xs text-[var(--dt-text)] outline-none focus:border-[var(--dt-accent)]"
                  />
                  <div className="flex gap-2">
                    <input
                      name="username"
                      required
                      pattern="@?[A-Za-z0-9_-]{3,30}"
                      placeholder="@username"
                      className="min-h-9 flex-1 rounded-lg border border-[var(--dt-line)] bg-[var(--dt-menu)] px-3 text-xs text-[var(--dt-text)] outline-none focus:border-[var(--dt-accent)]"
                    />
                    <button
                      type="submit"
                      className="min-h-9 shrink-0 rounded-lg bg-[var(--dt-accent)] px-3.5 text-xs font-semibold text-white"
                    >
                      Invite
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link
                    href="/subscription"
                    className="flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)]/70 px-3 text-[11px] font-medium text-[var(--dt-text)] hover:border-[var(--dt-accent)]/50"
                  >
                    <Users className="size-3 text-[var(--dt-accent)]" aria-hidden />
                    Collab diary
                  </Link>
                  <Link
                    href="/subscription"
                    className="flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)]/70 px-3 text-[11px] font-medium text-[var(--dt-text)] hover:border-[var(--dt-accent)]/50"
                  >
                    <Heart className="size-3 text-[var(--dt-accent)]" aria-hidden />
                    Partner diary
                  </Link>
                </div>
              )}
            </div>

            <div className="mt-6 border-t border-[var(--dt-line)] pt-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--dt-muted)]">
                Tools
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <Link
                  href="/diary/calendar"
                  className="flex items-center gap-2 rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 py-2.5 text-[var(--dt-text)] hover:border-[var(--dt-accent)]/40"
                >
                  <CalendarDays className="size-3.5 text-[var(--dt-muted)]" aria-hidden />
                  Calendar
                </Link>
                <Link
                  href="/diary/print"
                  className="flex items-center gap-2 rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 py-2.5 text-[var(--dt-text)] hover:border-[var(--dt-accent)]/40"
                >
                  <Printer className="size-3.5 text-[var(--dt-muted)]" aria-hidden />
                  Print / PDF
                </Link>
                <Link
                  href="/diary/export"
                  className="flex items-center gap-2 rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 py-2.5 text-[var(--dt-text)] hover:border-[var(--dt-accent)]/40"
                >
                  <Download className="size-3.5 text-[var(--dt-muted)]" aria-hidden />
                  Export JSON
                </Link>
                <Link
                  href="/diary/export?format=md"
                  className="flex items-center gap-2 rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 py-2.5 text-[var(--dt-text)] hover:border-[var(--dt-accent)]/40"
                >
                  <Download className="size-3.5 text-[var(--dt-muted)]" aria-hidden />
                  Export MD
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
