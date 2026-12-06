import "server-only";
import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { searchQueries } from "@/db/schema";

const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const LONG_DIGITS_PATTERN = /\b\d{8,}\b/g;

function sanitizeQueryForTelemetry(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(EMAIL_PATTERN, "[redacted]")
    .replace(LONG_DIGITS_PATTERN, "[redacted]")
    .replace(/\s+/g, " ")
    .slice(0, 80);
  if (cleaned.length < 2) return null;
  return cleaned.toLowerCase();
}

/**
 * Privacy-safe search telemetry (#29).
 * Stores ONLY normalized query text (<80 chars), result count, scope, and UTC timestamp.
 * Zero IPs, zero userIds, zero cookies/sessions. Never blocks or throws to callers.
 */
export async function logSearchQuery(input: {
  query: string;
  resultCount: number;
  scope?: "catalog" | "api" | "library" | "mcp";
}): Promise<void> {
  const sanitized = sanitizeQueryForTelemetry(input.query);
  if (!sanitized) return;

  try {
    const db = await getDb();
    await db.insert(searchQueries).values({
      query: sanitized,
      resultCount: Math.max(0, Math.trunc(input.resultCount)),
      scope: input.scope ?? "catalog",
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Non-critical telemetry must never break student search.
  }
}

export interface SearchAnalyticsSummary {
  totalLogged: number;
  zeroResultCount: number;
  topQueries: { query: string; searches: number; avgResults: number; lastSeen: string }[];
  zeroResultGaps: { query: string; searches: number; lastSeen: string }[];
}

export async function getSearchAnalytics(days = 30): Promise<SearchAnalyticsSummary> {
  const db = await getDb();
  const cutoff = new Date(Date.now() - Math.max(1, days) * 24 * 60 * 60 * 1000).toISOString();

  const [totalsRow, topRows, gapRows] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)`,
        zeroResults: sql<number>`coalesce(sum(case when ${searchQueries.resultCount} = 0 then 1 else 0 end), 0)`,
      })
      .from(searchQueries)
      .where(gte(searchQueries.createdAt, cutoff)),
    db
      .select({
        query: searchQueries.query,
        searches: sql<number>`count(*)`,
        avgResults: sql<number>`round(avg(${searchQueries.resultCount}), 1)`,
        lastSeen: sql<string>`max(${searchQueries.createdAt})`,
      })
      .from(searchQueries)
      .where(gte(searchQueries.createdAt, cutoff))
      .groupBy(searchQueries.query)
      .orderBy(desc(sql`count(*)`))
      .limit(12),
    db
      .select({
        query: searchQueries.query,
        searches: sql<number>`count(*)`,
        lastSeen: sql<string>`max(${searchQueries.createdAt})`,
      })
      .from(searchQueries)
      .where(and(gte(searchQueries.createdAt, cutoff), eq(searchQueries.resultCount, 0)))
      .groupBy(searchQueries.query)
      .orderBy(desc(sql`count(*)`))
      .limit(12),
  ]);

  return {
    totalLogged: Number(totalsRow[0]?.total ?? 0),
    zeroResultCount: Number(totalsRow[0]?.zeroResults ?? 0),
    topQueries: topRows.map((r) => ({
      query: r.query,
      searches: Number(r.searches ?? 0),
      avgResults: Number(r.avgResults ?? 0),
      lastSeen: r.lastSeen,
    })),
    zeroResultGaps: gapRows.map((r) => ({
      query: r.query,
      searches: Number(r.searches ?? 0),
      lastSeen: r.lastSeen,
    })),
  };
}

/** Retention cleanup invoked by scheduled weekly maintenance. */
export async function pruneSearchTelemetry(retentionDays = 90): Promise<number> {
  const db = await getDb();
  const cutoff = new Date(
    Date.now() - Math.max(7, retentionDays) * 24 * 60 * 60 * 1000,
  ).toISOString();
  const deleted = await db
    .delete(searchQueries)
    .where(lt(searchQueries.createdAt, cutoff))
    .returning({ id: searchQueries.id });
  return deleted.length;
}
