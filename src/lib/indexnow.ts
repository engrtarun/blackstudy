import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { indexnowQueue } from "@/db/schema";
import { absoluteUrl, siteBase } from "@/lib/seo/site";

/**
 * IndexNow outbox.
 *
 * Publishing writes URLs here instead of calling the API inline: the reader
 * never waits for a search engine, and a failed submission can be retried from
 * /admin/seo. The protocol accepts one POST with up to 10,000 URLs for a single
 * host; each URL must belong to the host that owns the key.
 */

const ENDPOINT = "https://api.indexnow.org/indexnow";

export type IndexNowEvent = "published" | "updated" | "deleted";

/** IndexNow keys are 8-128 hexadecimal characters. */
export function indexNowKey(): string | null {
  const key = process.env.INDEXNOW_KEY?.trim() ?? "";
  return /^[a-f0-9]{8,128}$/i.test(key) ? key : null;
}

export function indexNowKeyLocation(): string {
  return absoluteUrl("/indexnow-key.txt");
}

export async function queueIndexNow(
  urls: string[],
  event: IndexNowEvent,
): Promise<{ queued: number; skipped: number }> {
  if (!indexNowKey()) return { queued: 0, skipped: urls.length };

  const host = safeHost(siteBase());
  if (!host) return { queued: 0, skipped: urls.length };

  const candidates = [...new Set(urls.map((url) => absoluteUrl(url)))]
    .filter((url) => safeHost(url) === host)
    .slice(0, 500);

  if (candidates.length === 0) return { queued: 0, skipped: urls.length };

  const db = await getDb();
  const pending = new Set<string>();
  // D1 caps bound parameters per statement, so a large batch is queried in
  // slices instead of one `IN (?, …, ?)` list.
  for (const group of chunk(candidates)) {
    const existing = await db
      .select({ url: indexnowQueue.url })
      .from(indexnowQueue)
      .where(and(eq(indexnowQueue.status, "queued"), inArray(indexnowQueue.url, group)));
    for (const row of existing) pending.add(row.url);
  }
  const now = new Date().toISOString();
  const rows = candidates
    .filter((url) => !pending.has(url))
    .map((url) => ({
      id: crypto.randomUUID(),
      url,
      event,
      status: "queued" as const,
      attempts: 0,
      createdAt: now,
      updatedAt: now,
    }));

  if (rows.length === 0) return { queued: 0, skipped: urls.length };

  await db.insert(indexnowQueue).values(rows);
  return { queued: rows.length, skipped: urls.length - rows.length };
}

export type IndexNowFlushResult = {
  ok: boolean;
  sent: number;
  failed: number;
  status: number | null;
  message: string;
};

export async function flushIndexNow(limit = 1000): Promise<IndexNowFlushResult> {
  const key = indexNowKey();
  if (!key) {
    return {
      ok: false,
      sent: 0,
      failed: 0,
      status: null,
      message: "INDEXNOW_KEY is not configured (8-128 hex characters).",
    };
  }

  const db = await getDb();
  const rows = await db
    .select({ id: indexnowQueue.id, url: indexnowQueue.url })
    .from(indexnowQueue)
    .where(eq(indexnowQueue.status, "queued"))
    .orderBy(asc(indexnowQueue.createdAt))
    .limit(Math.min(Math.max(limit, 1), 10_000));

  if (rows.length === 0) {
    return { ok: true, sent: 0, failed: 0, status: null, message: "Queue is empty." };
  }

  const host = safeHost(siteBase());
  // A previous deploy may have queued URLs for another host (staging vs
  // production). Submit only this host's URLs and fail the rest with a reason
  // instead of silently marking them sent.
  const eligible = host ? rows.filter((row) => safeHost(row.url) === host) : [];
  const mismatched = rows.filter((row) => !eligible.includes(row));
  if (mismatched.length > 0) {
    for (const group of chunk(mismatched.map((row) => row.id))) {
      await db
        .update(indexnowQueue)
        .set({
          status: "failed",
          attempts: sql`${indexnowQueue.attempts} + 1`,
          lastError: "URL host does not match NEXT_PUBLIC_SITE_URL.",
          updatedAt: new Date().toISOString(),
        })
        .where(inArray(indexnowQueue.id, group));
    }
  }
  if (eligible.length === 0) {
    return {
      ok: false,
      sent: 0,
      failed: rows.length,
      status: null,
      message: "Queued URLs do not match the configured site host.",
    };
  }
  const urlList = eligible.map((row) => row.url);

  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host,
        key,
        keyLocation: indexNowKeyLocation(),
        urlList,
      }),
    });
  } catch (error) {
    for (const group of chunk(eligible.map((row) => row.id))) {
      await db
        .update(indexnowQueue)
        .set({
          attempts: sql`${indexnowQueue.attempts} + 1`,
          lastError: `Network error: ${String(error).slice(0, 300)}`,
          updatedAt: new Date().toISOString(),
        })
        .where(inArray(indexnowQueue.id, group));
    }
    return {
      ok: false,
      sent: 0,
      failed: rows.length,
      status: null,
      message: "IndexNow could not be reached. The queue is unchanged.",
    };
  }

  const now = new Date().toISOString();
  const bodyText = (await response.text().catch(() => "")).slice(0, 300);
  const succeeded = response.status === 200 || response.status === 202;

  if (succeeded) {
    for (const group of chunk(eligible.map((row) => row.id))) {
      await db
        .update(indexnowQueue)
        .set({
          status: "sent",
          attempts: sql`${indexnowQueue.attempts} + 1`,
          lastError: null,
          updatedAt: now,
        })
        .where(inArray(indexnowQueue.id, group));
    }
    return {
      ok: true,
      sent: eligible.length,
      failed: mismatched.length,
      status: response.status,
      message: `Submitted ${eligible.length} URL${eligible.length === 1 ? "" : "s"}.`,
    };
  }

  // 429 means "try later", so the rows stay queued. Other 4xx responses are a
  // configuration or payload problem: mark them failed and show the reason.
  const retryable = response.status === 429 || response.status >= 500;
  for (const group of chunk(eligible.map((row) => row.id))) {
    await db
      .update(indexnowQueue)
      .set({
        status: retryable ? "queued" : "failed",
        attempts: sql`${indexnowQueue.attempts} + 1`,
        lastError: `HTTP ${response.status}${bodyText ? `: ${bodyText}` : ""}`,
        updatedAt: now,
      })
      .where(inArray(indexnowQueue.id, group));
  }

  return {
    ok: false,
    sent: 0,
    failed: rows.length,
    status: response.status,
    message: `IndexNow returned HTTP ${response.status}.`,
  };
}

/** Keep every `IN (…)` list well under D1's bound-parameter limit. */
const PARAM_CHUNK = 90;

function chunk<T>(items: T[], size = PARAM_CHUNK): T[][] {
  const groups: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    groups.push(items.slice(index, index + size));
  }
  return groups;
}

function safeHost(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}
