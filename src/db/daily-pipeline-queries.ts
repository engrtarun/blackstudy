import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { articles, siteSettings, users } from "@/db/schema";

/** Must match D1_STATE_KEY in scripts/daily-article.mjs. */
export const DAILY_STATE_KEY = "daily_article_state";
export const DAILY_AUTHORS = ["tanyagupta", "EngrTarunDilwal"] as const;

export type DailyArticleRow = {
  id: string;
  slug: string;
  title: string;
  scheduledFor: string | null;
  publishedAt: string | null;
  coverImageUrl: string | null;
  coverColor: string | null;
};

export type DailyAuthorStatus = {
  username: string;
  name: string | null;
  cursor: number;
  usedCount: number;
  coveredSlots: string[];
  lastSlot: string | null;
  lastSuccess: {
    at: string | null;
    slot: string | null;
    mode: string | null;
    provider: string | null;
    slug: string | null;
    title: string | null;
    coverColor: string | null;
    coverImageUrl: string | null;
  } | null;
  scheduled: DailyArticleRow[];
  recent: DailyArticleRow[];
};

export type DailyPipelineStatus = {
  stateUpdatedAt: string | null;
  authors: DailyAuthorStatus[];
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Read-only view of the GitHub Actions daily pipeline for the admin ops page:
 * the state row it persists in D1 plus scheduled and recently published slots.
 */
export async function getDailyPipelineStatus(): Promise<DailyPipelineStatus> {
  const db = await getDb();
  const [stateRows, userRows, scheduledRows, recentRows] = await Promise.all([
    db
      .select({ value: siteSettings.value, updatedAt: siteSettings.updatedAt })
      .from(siteSettings)
      .where(eq(siteSettings.key, DAILY_STATE_KEY))
      .limit(1),
    db
      .select({ id: users.id, username: users.username, name: users.name })
      .from(users)
      .where(inArray(users.username, [...DAILY_AUTHORS])),
    db
      .select({
        id: articles.id,
        slug: articles.slug,
        title: articles.title,
        scheduledFor: articles.scheduledFor,
        publishedAt: articles.publishedAt,
        coverImageUrl: articles.coverImageUrl,
        coverColor: articles.coverColor,
        authorId: articles.authorId,
      })
      .from(articles)
      .where(eq(articles.status, "scheduled"))
      .orderBy(articles.scheduledFor)
      .limit(12),
    db
      .select({
        id: articles.id,
        slug: articles.slug,
        title: articles.title,
        scheduledFor: articles.scheduledFor,
        publishedAt: articles.publishedAt,
        coverImageUrl: articles.coverImageUrl,
        coverColor: articles.coverColor,
        authorId: articles.authorId,
      })
      .from(articles)
      .where(eq(articles.status, "published"))
      .orderBy(desc(articles.publishedAt))
      .limit(16),
  ]);

  let state: Record<string, unknown> = {};
  const raw = stateRows[0]?.value;
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      state = asRecord(parsed) ?? {};
    } catch {
      state = {};
    }
  }

  const stripAuthor = ({ authorId, ...row }: DailyArticleRow & { authorId: string }) => ({
    row,
    authorId,
  });
  const scheduled = scheduledRows.map(stripAuthor);
  const recent = recentRows.map(stripAuthor);

  return {
    stateUpdatedAt: stateRows[0]?.updatedAt ?? null,
    authors: DAILY_AUTHORS.map((username) => {
      const user = userRows.find((row) => row.username === username);
      const entry = asRecord(state[username]) ?? {};
      const success = asRecord(entry.lastSuccess);
      const mine = (rows: typeof scheduled) =>
        user ? rows.filter((item) => item.authorId === user.id).map((item) => item.row) : [];
      return {
        username,
        name: user?.name ?? null,
        cursor: Number.isFinite(Number(entry.cursor)) ? Number(entry.cursor) : 0,
        usedCount: Array.isArray(entry.used) ? entry.used.length : 0,
        coveredSlots: Array.isArray(entry.coveredSlots)
          ? entry.coveredSlots.filter((slot): slot is string => typeof slot === "string")
          : [],
        lastSlot: asString(entry.lastSlot),
        lastSuccess: success
          ? {
              at: asString(success.at),
              slot: asString(success.slot),
              mode: asString(success.mode),
              provider: asString(success.provider),
              slug: asString(success.slug),
              title: asString(success.title),
              coverColor: asString(success.coverColor),
              coverImageUrl: asString(success.coverImageUrl),
            }
          : null,
        scheduled: mine(scheduled),
        recent: mine(recent).slice(0, 3),
      };
    }),
  };
}
