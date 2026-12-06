import "server-only";
import { and, asc, desc, eq, isNotNull, isNull, lte, ne, or, sql } from "drizzle-orm";
import { getDb } from "./index";
import {
  articles,
  examPapers,
  examSessions,
  indexnowQueue,
  resources,
  subjects,
  syllabusUnits,
} from "./schema";
import { getSearchAnalytics, type SearchAnalyticsSummary } from "@/lib/search-telemetry";
import { getCrawlerHealthSummary } from "@/lib/crawler-verification";
import type { CrawlerDailyStatRow } from "./schema";

/**
 * Operational numbers for /admin/seo, plus the two link-audit writes. Nothing
 * here publishes or edits content copy: the page exists so a broken or
 * unverified row is visible before a search engine finds it.
 */

export type SeoHealth = {
  resources: {
    published: number;
    missingPublisher: number;
    missingLicence: number;
    unknownLink: number;
    dueLinkCheck: number;
    needsReview: number;
    dueForReview: number;
    byVerification: { status: string; count: number }[];
    byLinkStatus: { status: string; count: number }[];
  };
  subjects: {
    total: number;
    missingSyllabus: number;
    missingUniversity: number;
    notIndexable: number;
  };
  articles: {
    published: number;
    withoutMetaDescription: number;
    withoutSubject: number;
  };
  indexNow: {
    queued: number;
    sent: number;
    failed: number;
    recent: {
      url: string;
      status: string;
      event: string;
      attempts: number;
      lastError: string | null;
      updatedAt: string;
    }[];
  };
  queue: {
    id: string;
    slug: string;
    title: string;
    verificationStatus: string;
    nextReviewAt: string | null;
    sourcePublisher: string | null;
  }[];
  searchAnalytics: SearchAnalyticsSummary;
  crawlerStats: CrawlerDailyStatRow[];
  freshnessAlerts: {
    expiredSyllabusUnits: { subjectSlug: string; subjectName: string; academicYear: string; effectiveUntil: string }[];
    pastExamSessions: { id: string; label: string; programme: string; lastDate: string }[];
  };
};

export async function getSeoHealth(): Promise<SeoHealth> {
  const db = await getDb();
  const today = new Date().toISOString().slice(0, 10);
  const linkCutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const [
    resourceTotals,
    verificationRows,
    linkStatusRows,
    subjectTotals,
    articleTotals,
    queueStatusRows,
    queueRecent,
    reviewQueue,
    searchAnalytics,
    crawlerStats,
    expiredUnitRows,
    sessionMaxDateRows,
  ] = await Promise.all([
    db
      .select({
        published: sql<number>`count(*)`,
        missingPublisher: sql<number>`sum(case when ${resources.sourcePublisher} is null or trim(${resources.sourcePublisher}) = '' then 1 else 0 end)`,
        missingLicence: sql<number>`sum(case when ${resources.licence} is null or trim(${resources.licence}) = '' then 1 else 0 end)`,
        unknownLink: sql<number>`sum(case when ${resources.linkStatus} = 'unknown' then 1 else 0 end)`,
        dueLinkCheck: sql<number>`sum(case when ${resources.externalUrl} is not null and trim(${resources.externalUrl}) <> '' and (${resources.linkCheckedAt} is null or ${resources.linkCheckedAt} <= ${linkCutoff}) then 1 else 0 end)`,
        needsReview: sql<number>`sum(case when ${resources.verificationStatus} in ('needs_review','broken') then 1 else 0 end)`,
        dueForReview: sql<number>`sum(case when ${resources.nextReviewAt} is not null and ${resources.nextReviewAt} <= ${today} then 1 else 0 end)`,
      })
      .from(resources)
      .where(eq(resources.status, "published")),
    db
      .select({
        status: resources.verificationStatus,
        count: sql<number>`count(*)`,
      })
      .from(resources)
      .where(eq(resources.status, "published"))
      .groupBy(resources.verificationStatus),
    db
      .select({
        status: resources.linkStatus,
        count: sql<number>`count(*)`,
      })
      .from(resources)
      .where(eq(resources.status, "published"))
      .groupBy(resources.linkStatus),
    db
      .select({
        total: sql<number>`count(*)`,
        missingSyllabus: sql<number>`sum(case when ${subjects.syllabusUrl} is null or trim(${subjects.syllabusUrl}) = '' then 1 else 0 end)`,
        missingUniversity: sql<number>`sum(case when ${subjects.university} is null or trim(${subjects.university}) = '' then 1 else 0 end)`,
        notIndexable: sql<number>`sum(case when ${subjects.indexable} = 0 then 1 else 0 end)`,
      })
      .from(subjects),
    db
      .select({
        published: sql<number>`count(*)`,
        withoutMetaDescription: sql<number>`sum(case when ${articles.metaDescription} is null or trim(${articles.metaDescription}) = '' then 1 else 0 end)`,
        withoutSubject: sql<number>`sum(case when ${articles.subjectId} is null then 1 else 0 end)`,
      })
      .from(articles)
      .where(eq(articles.status, "published")),
    db
      .select({ status: indexnowQueue.status, count: sql<number>`count(*)` })
      .from(indexnowQueue)
      .groupBy(indexnowQueue.status),
    db
      .select({
        url: indexnowQueue.url,
        status: indexnowQueue.status,
        event: indexnowQueue.event,
        attempts: indexnowQueue.attempts,
        lastError: indexnowQueue.lastError,
        updatedAt: indexnowQueue.updatedAt,
      })
      .from(indexnowQueue)
      .orderBy(desc(indexnowQueue.updatedAt))
      .limit(12),
    db
      .select({
        id: resources.id,
        slug: resources.slug,
        title: resources.title,
        verificationStatus: resources.verificationStatus,
        nextReviewAt: resources.nextReviewAt,
        sourcePublisher: resources.sourcePublisher,
      })
      .from(resources)
      .where(
        and(
          eq(resources.status, "published"),
          or(
            eq(resources.verificationStatus, "needs_review"),
            eq(resources.verificationStatus, "broken"),
            isNull(resources.lastVerifiedAt),
            lte(resources.nextReviewAt, today),
          ),
        ),
      )
      .orderBy(asc(resources.nextReviewAt), asc(resources.createdAt))
      .limit(10),
    getSearchAnalytics(30),
    getCrawlerHealthSummary(14),
    db
      .select({
        subjectSlug: subjects.slug,
        subjectName: subjects.name,
        academicYear: syllabusUnits.academicYear,
        effectiveUntil: syllabusUnits.effectiveUntil,
      })
      .from(syllabusUnits)
      .innerJoin(subjects, eq(syllabusUnits.subjectId, subjects.id))
      .where(
        and(
          isNotNull(syllabusUnits.effectiveUntil),
          lte(syllabusUnits.effectiveUntil, today),
        ),
      )
      .limit(12),
    db
      .select({
        id: examSessions.id,
        label: examSessions.label,
        programme: examSessions.programme,
        lastDate: sql<string>`max(${examPapers.date})`,
      })
      .from(examSessions)
      .innerJoin(examPapers, eq(examSessions.id, examPapers.sessionId))
      .groupBy(examSessions.id),
  ]);

  const counts = new Map(queueStatusRows.map((row) => [row.status, Number(row.count ?? 0)]));
  const total = resourceTotals[0];
  const subjectTotal = subjectTotals[0];
  const articleTotal = articleTotals[0];

  return {
    resources: {
      published: num(total?.published),
      missingPublisher: num(total?.missingPublisher),
      missingLicence: num(total?.missingLicence),
      unknownLink: num(total?.unknownLink),
      dueLinkCheck: num(total?.dueLinkCheck),
      needsReview: num(total?.needsReview),
      dueForReview: num(total?.dueForReview),
      byVerification: verificationRows.map((row) => ({
        status: row.status,
        count: num(row.count),
      })),
      byLinkStatus: linkStatusRows.map((row) => ({
        status: row.status,
        count: num(row.count),
      })),
    },
    subjects: {
      total: num(subjectTotal?.total),
      missingSyllabus: num(subjectTotal?.missingSyllabus),
      missingUniversity: num(subjectTotal?.missingUniversity),
      notIndexable: num(subjectTotal?.notIndexable),
    },
    articles: {
      published: num(articleTotal?.published),
      withoutMetaDescription: num(articleTotal?.withoutMetaDescription),
      withoutSubject: num(articleTotal?.withoutSubject),
    },
    indexNow: {
      queued: counts.get("queued") ?? 0,
      sent: counts.get("sent") ?? 0,
      failed: counts.get("failed") ?? 0,
      recent: queueRecent,
    },
    queue: reviewQueue,
    searchAnalytics,
    crawlerStats,
    freshnessAlerts: {
      expiredSyllabusUnits: expiredUnitRows.map((u) => ({
        subjectSlug: u.subjectSlug,
        subjectName: u.subjectName,
        academicYear: u.academicYear,
        effectiveUntil: u.effectiveUntil ?? "",
      })),
      pastExamSessions: sessionMaxDateRows
        .filter((s) => Boolean(s.lastDate && s.lastDate < today))
        .map((s) => ({
          id: s.id,
          label: s.label,
          programme: s.programme,
          lastDate: s.lastDate,
        })),
    },
  };
}

function num(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Cheap status probe for the admin overview card. */
export async function getIndexNowQueueDepth() {
  const db = await getDb();
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(indexnowQueue)
    .where(eq(indexnowQueue.status, "queued"));
  return Number(row?.count ?? 0);
}

export type DueLinkCheck = {
  id: string;
  slug: string;
  title: string;
  externalUrl: string;
  linkCheckedAt: string | null;
};

/**
 * Published external links that have never been checked or were last checked
 * more than seven days ago. Newest rows are not prioritised: an old unchecked
 * link is more likely to be dead.
 */
export async function listDueLinkChecks(limit = 60): Promise<DueLinkCheck[]> {
  const db = await getDb();
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const rows = await db
    .select({
      id: resources.id,
      slug: resources.slug,
      title: resources.title,
      externalUrl: resources.externalUrl,
      linkCheckedAt: resources.linkCheckedAt,
    })
    .from(resources)
    .where(
      and(
        eq(resources.status, "published"),
        isNotNull(resources.externalUrl),
        ne(resources.externalUrl, ""),
        or(
          isNull(resources.linkCheckedAt),
          lte(resources.linkCheckedAt, cutoff),
        ),
      ),
    )
    .orderBy(asc(resources.linkCheckedAt), asc(resources.createdAt))
    .limit(Math.min(Math.max(Math.trunc(limit), 1), 100));

  return rows.map((row) => ({
    ...row,
    externalUrl: row.externalUrl ?? "",
  }));
}

/**
 * Record the check date even when the result was inconclusive, so a bot wall
 * is not re-fetched on every click. `status` is omitted for inconclusive
 * results: the previous status stays.
 */
export async function recordLinkCheck(
  id: string,
  input: {
    status?: "working" | "redirected" | "unavailable";
    checkedAt: string;
  },
): Promise<void> {
  const db = await getDb();
  await db
    .update(resources)
    .set({
      linkCheckedAt: input.checkedAt,
      ...(input.status ? { linkStatus: input.status } : {}),
    })
    .where(eq(resources.id, id));
}
