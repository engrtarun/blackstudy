// Exam schedule lives in code, not D1: the page must render even before the
// database is seeded, and the timetable changes once a semester.
// All times are IST (+05:30) — the exam centre's zone.

export type ExamPaper = {
  code: string;
  subject: string;
  /** Slug of the catalog subject this paper belongs to, when the subject
   *  exists in the catalog (used by homepage subject cards). */
  subjectSlug?: string;
  /** Study-material page for this paper, when one exists. BCA subjects live
   *  under /subjects, CBSE Class 12 subjects under /cbse/class-12. */
  subjectHref?: string;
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

export type ExamDocumentKind = "date-sheet" | "question-paper" | "answer-key";

export type ExamDocument = {
  id: string;
  /** What the file is. Missing on older entries, which are date sheets. */
  kind?: ExamDocumentKind;
  title: string;
  href: string;
  /**
   * Path inside the blackstudy-pdfs repo — the single copy of these bytes.
   * The site serves `/exams/<file>` through a gateway that fetches this path
   * from jsDelivr and verifies it against `sha256` before a reader sees it.
   * Without this field the file would live in `public/`, i.e. two copies.
   */
  archivePath: string;
  sha256: string;
  bytes: number;
  pages: number;
  source: string;
  /** Where the PDF came from. The site serves the local copy through the
   *  same-origin gateway (see lib/exam-documents.ts) so the viewer works
   *  without third-party CORS; this link credits the publisher. */
  sourceHref?: string;
  /** Paper code this document belongs to, e.g. "0322302" for DBMS. */
  paperCode?: string;
  /** Subject page that carries the notes and inline viewer for this paper. */
  subjectHref?: string;
  /** Page previews exist under /exams/previews/<id>/page-NN.png|jpg. */
  previews?: boolean;
};

export const examDocuments: ExamDocument[] = [
  {
    id: "bca-iii-dec-2026",
    kind: "date-sheet",
    title: "BCA III Semester end-semester examinations, December 2026",
    href: "/exams/bca-iii-dec-2026.pdf",
    archivePath: "exams/bca-iii-dec-2026.pdf",
    sha256: "9be6ff89a7dd5ca0daaf45639026bdea14fbdeb00250308fb93dd9da44243f0a",
    bytes: 861347,
    pages: 9,
    source: "Official Maa Shakumbhari University date sheet",
    sourceHref: "https://msuniversity.ac.in/",
  },
  {
    id: "bca-iii-dbms-2026",
    kind: "question-paper",
    paperCode: "0322302",
    title: "BCA III Semester DBMS question paper (0322302), 2026–27",
    href: "/exams/bca-iii-dbms-2026.pdf",
    archivePath: "subjects/dbms/bca-iii-dbms-2026.pdf",
    sha256: "adf38e96a7ad238799c892075b6e63e60511e6240a41be3ee5df69917f820a89",
    bytes: 104569,
    pages: 2,
    source: "Shri Ram College (Autonomous), semester final examination",
    subjectHref: "/subjects/dbms#exam-papers",
    previews: true,
  },
  {
    id: "bca-iii-dbms-2026-answer-key",
    kind: "answer-key",
    paperCode: "0322302",
    title: "BCA III Semester DBMS model answer key (0322302), 2026–27",
    href: "/exams/bca-iii-dbms-2026-answer-key.pdf",
    archivePath: "subjects/dbms/bca-iii-dbms-2026-answer-key.pdf",
    sha256: "a239362ea2feccc022ccb91d5cf33294eafd560fc606858c138d2a8b6d9d7443",
    bytes: 325388,
    pages: 6,
    source: "Shri Ram College (Autonomous), model answer key",
    subjectHref: "/subjects/dbms#exam-papers",
    previews: true,
  },
];

/** Human label for a document tab; the date sheet is the default. */
export function examDocumentLabel(document: ExamDocument): string {
  if (document.kind === "question-paper") return "Question paper";
  if (document.kind === "answer-key") return "Answer key";
  return "Date sheet";
}

/** Dates read page by page from the scanned 2027 date sheet on 5 December
 *  2026. Keep this in step with `examDate` in `src/data/cbse-class-12.ts` and
 *  with the local PDF above. */
export const cbseExamSession: ExamSession = {
  id: "cbse-xii-2027",
  programme: "CBSE",
  semester: 12,
  label: "Class 12 CBSE, 2027",
  timeZone: "Asia/Kolkata",
  papers: [
    { code: "042", subject: "Physics", subjectHref: "/cbse/class-12/physics", date: "2027-02-16", start: "10:30", end: "13:30", marks: 70, durationMinutes: 180 },
    { code: "049–052", subject: "Fine Arts", subjectHref: "/cbse/class-12/fine-arts", date: "2027-02-24", start: "10:30", end: "12:30", marks: 30, durationMinutes: 120 },
    { code: "043", subject: "Chemistry", subjectHref: "/cbse/class-12/chemistry", date: "2027-02-27", start: "10:30", end: "13:30", marks: 70, durationMinutes: 180 },
    { code: "301", subject: "English Core", subjectHref: "/cbse/class-12/english", date: "2027-03-05", start: "10:30", end: "13:30", marks: 80, durationMinutes: 180 },
    { code: "041", subject: "Mathematics", subjectHref: "/cbse/class-12/maths", date: "2027-03-09", start: "10:30", end: "13:30", marks: 80, durationMinutes: 180 },
    { code: "044", subject: "Biology", subjectHref: "/cbse/class-12/biology", date: "2027-03-25", start: "10:30", end: "13:30", marks: 70, durationMinutes: 180 },
    { code: "083", subject: "Computer Science", subjectHref: "/cbse/class-12/computer-science", date: "2027-03-31", start: "10:30", end: "13:30", marks: 70, durationMinutes: 180 },
  ],
};

export const examSessions: ExamSession[] = [
  {
    id: "bca-iii-dec-2026",
    programme: "BCA",
    semester: 3,
    label: "BCA Semester 3, December 2026",
    timeZone: "Asia/Kolkata",
    papers: [
      { code: "0322301", subject: "Probability & Statistics", subjectSlug: "probability-statistics", subjectHref: "/subjects/probability-statistics", date: "2026-12-05", start: "09:30", end: "12:30", marks: 70, durationMinutes: 180 },
      { code: "0322302", subject: "Database Management Systems", subjectSlug: "dbms", subjectHref: "/subjects/dbms", date: "2026-12-08", start: "09:30", end: "12:30", marks: 50, durationMinutes: 180 },
      { code: "0322303", subject: "Python Programming", subjectSlug: "python-programming", subjectHref: "/subjects/python-programming", date: "2026-12-10", start: "09:30", end: "12:30", marks: 70, durationMinutes: 180 },
      { code: "0322304", subject: "Software Engineering", subjectSlug: "software-engineering", subjectHref: "/subjects/software-engineering", date: "2026-12-12", start: "09:30", end: "12:30", marks: 70, durationMinutes: 180 },
      { code: "0322305", subject: "Basics of Data Analytics Using Spreadsheet", subjectSlug: "data-analytics-using-spreadsheet", subjectHref: "/subjects/data-analytics-using-spreadsheet", date: "2026-12-15", start: "09:30", end: "12:30", marks: 70, durationMinutes: 180 },
    ],
  },
];

/**
 * The BCA session is the default view. Sessions are ordered by semester in SQL
 * and a new programme can reuse a low semester number, so never rely on
 * `sessions[0]` for the default; pick the programme explicitly.
 */
export function defaultExamSession(sessions: ExamSession[]): ExamSession | undefined {
  return sessions.find((session) => session.programme === "BCA") ?? sessions[0];
}

/** The CBSE date sheet, downloaded from cbse.gov.in and served from our own
 *  origin so the PDF viewer works without third-party CORS. */
export const cbseExamDocument: ExamDocument = {
  id: "cbse-xii-2027",
  title: "CBSE Class X and XII date sheet, 2027",
  href: "/exams/cbse-xii-2027.pdf",
  archivePath: "exams/cbse-xii-2027.pdf",
  sha256: "ab43ed8514d9b9c75f028de1e41dd6b7f7c4fd6b4682fc84eede53203c6b56cf",
  bytes: 4700499,
  pages: 12,
  source: "Official CBSE date sheet",
  sourceHref:
    "https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf",
};

/** DB-backed BCA papers only carry `subjectSlug`; the code copy carries both.
 *  This keeps the study-material link working in either case. */
export function examPaperHref(paper: ExamPaper): string | undefined {
  return paper.subjectHref ?? (paper.subjectSlug ? `/subjects/${paper.subjectSlug}` : undefined);
}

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
  // Calendar days in IST, not 24-hour blocks: a paper at 09:30 tomorrow is
  // "Tomorrow" even when it is 24.5 hours away.
  const IST_OFFSET = 5.5 * 3_600_000;
  const dayStart = (ms: number) =>
    Math.floor((ms + IST_OFFSET) / 86_400_000);
  return dayStart(paperDateTime(paper, "start")) - dayStart(now);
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
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  const clock = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  // A board exam can be months away; 1,742 hours is technically right but
  // unreadable, so anything past a day gets a day prefix.
  return days > 0 ? `${days}d ${clock}` : clock;
}

/** "09:30" -> "9:30 am". Used in summaries; the date sheet keeps 24-hour time. */
export function formatTime12(time: string): string {
  const [hourValue, minuteValue] = time.split(":").map(Number);
  const suffix = hourValue >= 12 ? "pm" : "am";
  const hour = hourValue % 12 || 12;
  return `${hour}:${String(minuteValue).padStart(2, "0")} ${suffix}`;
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

/** "5 Dec" — used where the year is obvious from context. */
export function formatShortDate(paper: ExamPaper): string {
  return formatExamDate(paper).replace(/ \d{4}$/, "");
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
