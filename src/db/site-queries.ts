import "server-only";
import { asc, eq } from "drizzle-orm";
import { getDb } from "./index";
import { examPapers, examSessions, siteSettings, subjects } from "./schema";
import {
  examDocuments as codeDocuments,
  examSessions as codeSessions,
  type ExamDocument,
  type ExamPaper,
  type ExamSession,
} from "@/data/exams";
import {
  DEFAULT_FEED_ROW_ORDER,
  resolveFeedRowOrder,
  type FeedRowKey,
} from "@/lib/feed-rows";

export type { ExamDocument, ExamPaper, ExamSession };

export type SiteSettings = {
  /** Homepage campaign target the users counter counts up to. */
  counterTarget: number;
  /** Real count recorded by the admin; the projection starts here. */
  counterBase: number;
  /** When the real count was saved (ms since epoch). Null = no manual count. */
  counterBaseAt: number | null;
  /** First day of the counter campaign, YYYY-MM-DD (IST midnight). */
  counterStart: string;
  /** Day the counter reaches the target, YYYY-MM-DD (IST midnight). */
  counterEnd: string;
  /** Homepage subject cards, in display order. Empty = follow the exam papers. */
  subjectCards: string[];
  /** Which source /admin/ops reads for URL, country and device numbers. */
  analyticsSource: AnalyticsSource;
};

export type AnalyticsSource = "web-analytics" | "analytics-engine";

export const siteSettingsDefaults: SiteSettings = {
  counterTarget: 890,
  counterBase: 0,
  counterBaseAt: null,
  counterStart: "2026-12-01",
  counterEnd: "2026-12-25",
  subjectCards: [],
  analyticsSource: "analytics-engine",
};

function toExamPaper(row: typeof examPapers.$inferSelect): ExamPaper {
  return {
    code: row.code,
    subject: row.subject,
    subjectSlug: row.subjectSlug ?? undefined,
    date: row.date,
    start: row.start,
    end: row.end,
    marks: row.marks,
    durationMinutes: row.durationMinutes,
  };
}

/**
 * The exam schedule from D1, with the code copy as the fallback. Pages must
 * render even before the database is seeded (see the note in data/exams.ts),
 * so an empty table — or sessions with no papers — serves the code arrays.
 */
export async function getExamData(): Promise<{
  sessions: ExamSession[];
  documents: ExamDocument[];
}> {
  const db = await getDb();
  const sessionRows = await db
    .select()
    .from(examSessions)
    .orderBy(asc(examSessions.semester), asc(examSessions.createdAt));

  if (sessionRows.length > 0) {
    const paperRows = await db
      .select()
      .from(examPapers)
      .orderBy(asc(examPapers.sortOrder), asc(examPapers.date), asc(examPapers.code));

    const papersBySession = new Map<string, ExamPaper[]>();
    for (const row of paperRows) {
      const list = papersBySession.get(row.sessionId) ?? [];
      list.push(toExamPaper(row));
      papersBySession.set(row.sessionId, list);
    }

    const sessions = sessionRows
      .map((row) => ({
        id: row.id,
        programme: row.programme,
        semester: row.semester,
        label: row.label,
        timeZone: row.timeZone,
        papers: papersBySession.get(row.id) ?? [],
      }))
      .filter((session) => session.papers.length > 0);

    if (sessions.length > 0) return { sessions, documents: codeDocuments };
  }

  return { sessions: codeSessions, documents: codeDocuments };
}

/** All sessions with their papers, unfiltered — for the admin list. */
export async function listExamSessions() {
  const db = await getDb();
  const [sessionRows, paperRows] = await Promise.all([
    db.select().from(examSessions).orderBy(asc(examSessions.semester), asc(examSessions.createdAt)),
    db
      .select()
      .from(examPapers)
      .orderBy(asc(examPapers.sortOrder), asc(examPapers.date), asc(examPapers.code)),
  ]);
  const papersBySession = new Map<string, (typeof paperRows)[number][]>();
  for (const row of paperRows) {
    const list = papersBySession.get(row.sessionId) ?? [];
    list.push(row);
    papersBySession.set(row.sessionId, list);
  }
  return sessionRows.map((session) => ({
    ...session,
    papers: papersBySession.get(session.id) ?? [],
  }));
}

export async function getExamSession(id: string) {
  const db = await getDb();
  const [session] = await db.select().from(examSessions).where(eq(examSessions.id, id)).limit(1);
  return session ?? null;
}

export async function getExamPaper(id: string) {
  const db = await getDb();
  const [paper] = await db.select().from(examPapers).where(eq(examPapers.id, id)).limit(1);
  return paper ?? null;
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

/**
 * Every setting with its default applied. A missing or malformed row falls
 * back to the code default, so a bad value can never blank the homepage.
 */
export async function getSiteSettings(): Promise<SiteSettings> {
  const db = await getDb();
  const rows = await db.select().from(siteSettings);
  const values = new Map(rows.map((row) => [row.key, row.value]));
  const updated = new Map(rows.map((row) => [row.key, row.updatedAt]));

  const settings: SiteSettings = { ...siteSettingsDefaults };

  const target = values.get("counter_target");
  if (target !== undefined) {
    const parsed = parseJson(target);
    if (typeof parsed === "number" && Number.isFinite(parsed) && parsed >= 0) {
      settings.counterTarget = Math.round(parsed);
    }
  }

  // The saved timestamp is the day the real count is true. A base of zero is
  // the default campaign, so it must not move the start date to "today".
  const base = values.get("counter_base");
  if (base !== undefined) {
    const parsed = parseJson(base);
    if (typeof parsed === "number" && Number.isFinite(parsed) && parsed >= 0) {
      settings.counterBase = Math.round(parsed);
      if (settings.counterBase > 0) {
        const savedAt = Date.parse(updated.get("counter_base") ?? "");
        if (Number.isFinite(savedAt)) settings.counterBaseAt = savedAt;
      }
    }
  }

  const isoDate = /^\d{4}-\d{2}-\d{2}$/;
  const start = values.get("counter_start");
  if (start !== undefined) {
    const parsed = parseJson(start);
    if (typeof parsed === "string" && isoDate.test(parsed)) settings.counterStart = parsed;
  }
  const end = values.get("counter_end");
  if (end !== undefined) {
    const parsed = parseJson(end);
    if (typeof parsed === "string" && isoDate.test(parsed)) settings.counterEnd = parsed;
  }
  // An inverted pair would divide by zero or freeze the count; keep the
  // shipped campaign instead of showing a broken homepage.
  if (settings.counterEnd <= settings.counterStart) {
    settings.counterStart = siteSettingsDefaults.counterStart;
    settings.counterEnd = siteSettingsDefaults.counterEnd;
  }

  const cards = values.get("subject_cards");
  if (cards !== undefined) {
    const parsed = parseJson(cards);
    if (Array.isArray(parsed)) {
      settings.subjectCards = parsed.filter((item): item is string => typeof item === "string");
    }
  }

  const source = values.get("analytics_source");
  if (source !== undefined) {
    const parsed = parseJson(source);
    if (parsed === "web-analytics" || parsed === "analytics-engine") {
      settings.analyticsSource = parsed;
    }
  }

  return settings;
}

/** Insert or update one settings row. Values are JSON-encoded. */
export async function putSiteSetting(key: string, value: unknown) {
  const db = await getDb();
  const serialized = JSON.stringify(value);
  const updatedAt = new Date().toISOString();
  await db
    .insert(siteSettings)
    .values({ key, value: serialized, updatedAt })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: { value: serialized, updatedAt },
    });
}

/**
 * /feed shelf order from site_settings. A missing, malformed or partial value
 * resolves to the shipped order (with any known keys kept in front), so the
 * wall always renders every row.
 */
export async function getFeedRowOrder(): Promise<FeedRowKey[]> {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, "feed_row_order"))
    .limit(1);
  if (!row) return [...DEFAULT_FEED_ROW_ORDER];
  try {
    return resolveFeedRowOrder(JSON.parse(row.value));
  } catch {
    return [...DEFAULT_FEED_ROW_ORDER];
  }
}

export async function putFeedRowOrder(order: FeedRowKey[]): Promise<void> {
  await putSiteSetting("feed_row_order", order);
}

/** Slug choices for the admin paper form. */
export async function listSubjectSlugOptions() {
  const db = await getDb();
  return db
    .select({ id: subjects.id, slug: subjects.slug, name: subjects.name })
    .from(subjects)
    .orderBy(asc(subjects.semester), asc(subjects.name));
}
