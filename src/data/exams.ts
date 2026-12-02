// Exam schedule lives in code, not D1: the page must render even before the
// database is seeded, and the timetable changes once a semester.
// All times are IST (+05:30) — the exam centre's zone.

export type ExamPaper = {
  code: string;
  subject: string;
  /** Slug of the catalog subject this paper belongs to, when the subject
   *  exists in the catalog (used by homepage subject cards). */
  subjectSlug?: string;
  /** ISO local date, YYYY-MM-DD */
  date: string;
  /** 24h HH:MM */
  start: string;
  end: string;
  marks: number;
  durationMinutes: number;
};

export type ExamSession = {
  id: string;
  programme: string;
  semester: number;
  label: string;
  /** IANA zone used for the countdown and the ICS export */
  timeZone: string;
  papers: ExamPaper[];
};

export type ExamDocument = {
  id: string;
  title: string;
  href: string;
  sha256: string;
  bytes: number;
  pages: number;
  source: string;
};

export const examDocuments: ExamDocument[] = [
  {
    id: "bca-iii-dec-2026",
    title: "BCA III Semester end-semester examinations, December 2026",
    href: "/exams/bca-iii-dec-2026.pdf",
    sha256: "9be6ff89a7dd5ca0daaf45639026bdea14fbdeb00250308fb93dd9da44243f0a",
    bytes: 861347,
    pages: 9,
    source: "Official university date sheet",
  },
];

export const examSessions: ExamSession[] = [
  {
    id: "bca-iii-dec-2026",
    programme: "BCA",
    semester: 3,
    label: "BCA III Semester, December 2026",
    timeZone: "Asia/Kolkata",
    papers: [
      { code: "0322301", subject: "Probability & Statistics", subjectSlug: "probability-statistics", date: "2026-12-05", start: "09:30", end: "12:30", marks: 70, durationMinutes: 180 },
      { code: "0322302", subject: "Database Management Systems", subjectSlug: "dbms", date: "2026-12-08", start: "09:30", end: "12:30", marks: 70, durationMinutes: 180 },
      { code: "0322303", subject: "Python Programming", subjectSlug: "python-programming", date: "2026-12-10", start: "09:30", end: "12:30", marks: 70, durationMinutes: 180 },
      { code: "0322304", subject: "Software Engineering", subjectSlug: "software-engineering", date: "2026-12-12", start: "09:30", end: "12:30", marks: 70, durationMinutes: 180 },
      { code: "0322305", subject: "Basics of Data Analytics Using Spreadsheet", subjectSlug: "data-analytics-using-spreadsheet", date: "2026-12-15", start: "09:30", end: "12:30", marks: 70, durationMinutes: 180 },
    ],
  },
];

export type PaperPhase = "upcoming" | "live" | "done";

export function paperDateTime(paper: ExamPaper, time: "start" | "end"): number {
  const suffix = time === "start" ? paper.start : paper.end;
  // "2026-12-05" + "09:30" parsed as IST explicitly; Date.parse would assume
  // the visitor's own zone and shift the countdown.
  return Date.parse(`${paper.date}T${suffix}:00+05:30`);
}

export function paperPhase(paper: ExamPaper, now: number): PaperPhase {
  if (now < paperDateTime(paper, "start")) return "upcoming";
  if (now < paperDateTime(paper, "end")) return "live";
  return "done";
}

/** Index of the paper the schedule should focus on: the first live one,
 *  otherwise the first upcoming one, otherwise the last paper (all done). */
export function focusIndex(papers: ExamPaper[], now: number): number {
  const live = papers.findIndex((paper) => paperPhase(paper, now) === "live");
  if (live >= 0) return live;
  const upcoming = papers.findIndex((paper) => paperPhase(paper, now) === "upcoming");
  if (upcoming >= 0) return upcoming;
  return papers.length - 1;
}

export function daysUntil(paper: ExamPaper, now: number): number {
  const ms = paperDateTime(paper, "start") - now;
  return Math.ceil(ms / 86_400_000);
}

/** Compact human label: "Today", "Tomorrow", "in 3 days", "5 Dec", "done". */
export function countdownLabel(paper: ExamPaper, now: number): string {
  const phase = paperPhase(paper, now);
  if (phase === "done") return "Finished";
  if (phase === "live") return "In progress";
  const days = daysUntil(paper, now);
  if (days <= 0) return "Today";
  if (days === 1) return "Tomorrow";
  return `in ${days} days`;
}

export function formatClock(msRemaining: number): string {
  const total = Math.max(0, Math.floor(msRemaining / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function formatExamDate(paper: ExamPaper): string {
  // en-GB gives "5 Dec 2026" without ordinal fluff.
  const date = new Date(`${paper.date}T00:00:00+05:30`);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function formatWeekday(paper: ExamPaper): string {
  const date = new Date(`${paper.date}T00:00:00+05:30`);
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function icsEscape(value: string): string {
  return value.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
}

function icsDate(isoDate: string, time: string): string {
  return `${isoDate.replace(/-/g, "")}T${time.replace(":", "")}00`;
}

/**
 * A VTIMEZONE block is required whenever a DTSTART/DTEND carries a TZID.
 * Asia/Kolkata has no daylight-saving transitions, so one STANDARD component
 * with a fixed +05:30 offset is complete and stable.
 */
function icsTimeZone(timeZone: string): string[] {
  return [
    "BEGIN:VTIMEZONE",
    `TZID:${timeZone}`,
    `X-LIC-LOCATION:${timeZone}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0530",
    "TZOFFSETTO:+0530",
    "TZNAME:IST",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
}

/** Full ICS export of a session. Generated server-side in /exams/calendar. */
export function buildIcs(session: ExamSession, origin: string): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BlackStudy//Exam schedule//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape(session.label)}`,
    `X-WR-TIMEZONE:${session.timeZone}`,
    ...icsTimeZone(session.timeZone),
  ];

  for (const paper of session.papers) {
    lines.push(
      "BEGIN:VEVENT",
      // Deterministic UID so re-importing updates instead of duplicating.
      `UID:${paper.code}-${paper.date}@blackstudy`,
      `DTSTAMP:${stamp}`,
      // TZID (plus the VTIMEZONE above) keeps the exam wall-clock time in IST
      // instead of exporting a floating time that shifts in other zones.
      `DTSTART;TZID=${session.timeZone}:${icsDate(paper.date, paper.start)}`,
      `DTEND;TZID=${session.timeZone}:${icsDate(paper.date, paper.end)}`,
      `SUMMARY:${icsEscape(`${paper.subject} (${paper.code})`)}`,
      `DESCRIPTION:${icsEscape(`${session.label}. ${paper.durationMinutes} minutes, ${paper.marks} marks. Schedule: ${origin}/exams`)}`,
      `URL:${origin}/exams`,
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  // ICS requires CRLF line endings per RFC 5545.
  return `${lines.join("\r\n")}\r\n`;
}
