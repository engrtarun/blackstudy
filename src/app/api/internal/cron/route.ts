import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { timingSafeEqual } from "node:crypto";
import { listDueLinkChecks, recordLinkCheck } from "@/db/seo-queries";
import { runCrawlerAccessSelfAudit } from "@/lib/crawler-verification";
import { flushIndexNow, indexNowKey } from "@/lib/indexnow";
import { checkExternalLink, safeLinkHost } from "@/lib/link-audit";
import { publishDueArticles } from "@/lib/publish-scheduled";
import { pruneSearchTelemetry } from "@/lib/search-telemetry";

export const dynamic = "force-dynamic";

function constantTimeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Scheduled weekly maintenance webhook (#32).
 * Protected by `CRON_SECRET` Bearer token. Intended for Cloudflare Cron Triggers
 * or authenticated maintenance operators—never exposed publicly.
 */
export async function POST(request: Request) {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  if (!configuredSecret) {
    return NextResponse.json(
      { ok: false, error: "CRON_SECRET is not configured in environment." },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }

  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || !constantTimeMatch(token, configuredSecret)) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  const task = new URL(request.url).searchParams.get("task") ?? "maintenance";

  // Runs on both schedules so a missed 5-minute ping cannot strand a queue.
  const publishedNow = await publishDueArticles();
  if (publishedNow.length > 0) {
    revalidatePath("/articles");
    revalidatePath("/sitemap.xml");
    for (const item of publishedNow) revalidatePath(`/articles/${item.slug}`);
  }

  if (task === "publish") {
    return NextResponse.json(
      {
        ok: true,
        ranAt: new Date().toISOString(),
        published: publishedNow.map((item) => item.slug),
      },
      { headers: { "cache-control": "no-store" } },
    );
  }

  // 1. Check up to 8 due external links (one per unique host to respect rate limits).
  const due = await listDueLinkChecks(40);
  const seenHosts = new Set<string>();
  const batch: typeof due = [];
  for (const row of due) {
    const host = safeLinkHost(row.externalUrl);
    if (!host || seenHosts.has(host)) continue;
    seenHosts.add(host);
    batch.push(row);
    if (batch.length >= 8) break;
  }

  const checkedAt = new Date().toISOString().slice(0, 10);
  let linksChecked = 0;
  for (const row of batch) {
    const outcome = await checkExternalLink(row.externalUrl);
    await recordLinkCheck(
      row.id,
      outcome.conclusive ? { status: outcome.status, checkedAt } : { checkedAt },
    );
    linksChecked += 1;
  }

  // 2. Retry queued IndexNow submissions if configured.
  const indexNowResult = indexNowKey()
    ? await flushIndexNow(500).catch((err: unknown) => ({
        ok: false,
        sent: 0,
        message: err instanceof Error ? err.message : "flush failed",
      }))
    : { ok: false, sent: 0, message: "INDEXNOW_KEY unset" };

  // 3. Self-audit core discovery routes and record aggregate crawler stats.
  const audit = await runCrawlerAccessSelfAudit(new URL(request.url).origin).catch(() => null);

  // 4. Prune search telemetry older than 90 days.
  const prunedQueries = await pruneSearchTelemetry(90).catch(() => 0);

  return NextResponse.json(
    {
      ok: true,
      ranAt: new Date().toISOString(),
      published: publishedNow.map((item) => item.slug),
      linksChecked,
      indexNow: indexNowResult,
      selfAuditOk: audit ? audit.results.every((r) => r.ok) : null,
      prunedSearchQueries: prunedQueries,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
