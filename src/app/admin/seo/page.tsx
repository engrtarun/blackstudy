import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { getSeoHealth } from "@/db/seo-queries";
import {
  checkResourceLinksAction,
  flushIndexNowAction,
  pruneTelemetryAction,
  runCrawlerSelfAuditAction,
} from "@/lib/actions/admin-seo";
import { OFFICIAL_CRAWLER_FEEDS } from "@/lib/crawler-verification";
import { indexNowKey } from "@/lib/indexnow";
import { getAdminSession } from "@/lib/security";
import { CRAWLER_REGISTRY } from "@/lib/seo/site";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search health",
  robots: { index: false, follow: false },
};

const errorMessages: Record<string, string> = {
  origin: "That request could not be verified. Reload and try again.",
  key: "Set INDEXNOW_KEY (8-128 hex characters) before flushing.",
  flush: "The flush did not complete. The queue is unchanged; try again.",
};

export default async function AdminSeoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const done = typeof sp.done === "string" ? sp.done : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  const message = typeof sp.message === "string" ? sp.message : null;

  const health = await getSeoHealth();
  const keyConfigured = Boolean(indexNowKey());

  const cards: { label: string; value: number; tone?: "warn" }[] = [
    { label: "Published resources", value: health.resources.published },
    { label: "No source publisher", value: health.resources.missingPublisher, tone: "warn" },
    { label: "Needs review / broken", value: health.resources.needsReview, tone: "warn" },
    { label: "Review date passed", value: health.resources.dueForReview, tone: "warn" },
    { label: "Subjects without syllabus URL", value: health.subjects.missingSyllabus, tone: "warn" },
    { label: "Due link checks", value: health.resources.dueLinkCheck, tone: "warn" },
    { label: "IndexNow queued", value: health.indexNow.queued },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="label text-muted/60">Discovery</p>
        <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">Search health</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          What search engines can see, what still needs a source, and what is waiting in
          the IndexNow outbox. The link check only records link health; it never edits
          content copy.
        </p>
      </div>

      {done === "sent" || done === "links" || done === "audit" || done === "pruned" ? (
        <div className="flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          {message ??
            (done === "links" ? "Link check finished." : "Operation completed.")}
        </div>
      ) : null}
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {message ?? errorMessages[error] ?? "That action could not be completed."}
        </div>
      ) : null}

      <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="bg-ink p-4">
            <p className="label text-muted">{card.label}</p>
            <p
              className={
                card.tone === "warn" && card.value > 0
                  ? "mt-2 font-mono text-2xl text-[#e6b36a]"
                  : "mt-2 font-mono text-2xl text-paper"
              }
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <section className="rounded-lg border border-line bg-forest/40 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl text-paper">Link health</h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">
              Checks up to six external links that are due, one per host, following at
              most four redirects. Only a 404 or 410 marks a link unavailable; auth
              walls, rate limits, 5xx responses and timeouts stay inconclusive and are
              retried next week.
            </p>
          </div>
          <form action={checkResourceLinksAction}>
            <Button type="submit" size="sm" disabled={health.resources.dueLinkCheck === 0}>
              <RefreshCw className="size-3.5" aria-hidden />
              Check due links
            </Button>
          </form>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-4 text-sm text-muted">
          {["unknown", "working", "redirected", "unavailable"].map((status) => {
            const count =
              health.resources.byLinkStatus.find((row) => row.status === status)?.count ?? 0;
            return (
              <span
                key={status}
                className={status === "unavailable" && count > 0 ? "text-[#e6b36a]" : ""}
              >
                {count} {status}
              </span>
            );
          })}
        </div>
      </section>

      <section className="rounded-lg border border-line bg-forest/40 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl text-paper">IndexNow</h2>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted">
              Publish and update actions queue their URL. The flush sends one batch to
              api.indexnow.org and records 200/202 as sent. 429 stays queued; other 4xx
              responses are marked failed with the server message.
            </p>
            <p className="mt-2 text-sm text-muted">
              Key:{" "}
              <span className={keyConfigured ? "text-lime" : "text-[#e6b36a]"}>
                {keyConfigured ? "configured" : "not configured"}
              </span>
              {" · "}
              <Link href="/indexnow-key.txt" className="text-paper underline underline-offset-4">
                key file
              </Link>
            </p>
          </div>
          <form action={flushIndexNowAction}>
            <Button type="submit" size="sm" disabled={!keyConfigured || health.indexNow.queued === 0}>
              <RefreshCw className="size-3.5" aria-hidden />
              Flush queue
            </Button>
          </form>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-4 text-sm text-muted">
          <span>{plural(health.indexNow.queued, "queued URL")}</span>
          <span>{plural(health.indexNow.sent, "sent URL")}</span>
          <span className={health.indexNow.failed > 0 ? "text-[#e6b36a]" : ""}>
            {plural(health.indexNow.failed, "failed URL")}
          </span>
        </div>

        {health.indexNow.recent.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2 pr-4 font-medium">URL</th>
                  <th className="py-2 pr-4 font-medium">Event</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Attempts</th>
                  <th className="py-2 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody>
                {health.indexNow.recent.map((row) => (
                  <tr key={`${row.url}-${row.updatedAt}`} className="border-b border-line/60 align-top">
                    <td className="max-w-[320px] truncate py-2 pr-4 text-paper">{row.url}</td>
                    <td className="py-2 pr-4 text-muted">{row.event}</td>
                    <td className="py-2 pr-4 text-muted">{row.status}</td>
                    <td className="py-2 pr-4 font-mono text-muted">{row.attempts}</td>
                    <td className="py-2 text-muted">{row.updatedAt.slice(0, 16).replace("T", " ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {health.indexNow.recent.some((row) => row.lastError) ? (
          <ul className="mt-3 space-y-1 text-xs leading-relaxed text-[#e6b36a]">
            {health.indexNow.recent
              .filter((row) => row.lastError)
              .slice(0, 3)
              .map((row) => (
                <li key={`${row.url}-error`}>
                  <span className="font-mono">{row.url}</span>: {row.lastError}
                </li>
              ))}
          </ul>
        ) : null}
      </section>

      <section className="rounded-lg border border-line bg-forest/40 p-5">
        <h2 className="font-serif text-xl text-paper">Provenance and review queue</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
          A working link is not the same as a checked source. These rows are published but
          have no last-verified date, a passed review date, or a review flag.
        </p>

        {health.queue.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Nothing in the review queue.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line/60 border-y border-line/60">
            {health.queue.map((row) => (
              <li key={row.slug} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <Link
                    href={`/library/${row.slug}`}
                    className="inline-flex items-center gap-1.5 text-sm text-paper hover:text-lime"
                  >
                    {row.title}
                    <ExternalLink className="size-3 text-muted" aria-hidden />
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    {row.verificationStatus}
                    {row.sourcePublisher ? ` · ${row.sourcePublisher}` : " · no publisher"}
                    {row.nextReviewAt ? ` · review ${row.nextReviewAt}` : " · never verified"}
                  </p>
                </div>
                <Link
                  href={`/admin/resources/${row.id}`}
                  className="label text-muted hover:text-lime"
                >
                  Edit
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-lg border border-line bg-forest/40 p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl text-paper">Crawler access &amp; AI policy (#1, #2)</h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
              Search crawlers and user-triggered fetchers stay separated from model-training bots.
              Run a live self-audit to verify HTTP 200 status and content-type across public routes.
            </p>
          </div>
          <form action={runCrawlerSelfAuditAction}>
            <Button type="submit" size="sm">
              <RefreshCw className="size-3.5" aria-hidden />
              Run self-audit
            </Button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-2 pr-4 font-medium">Crawler</th>
                <th className="py-2 pr-4 font-medium">Owner</th>
                <th className="py-2 pr-4 font-medium">Purpose</th>
                <th className="py-2 pr-4 font-medium">Robots policy</th>
                <th className="py-2 font-medium">Official IP feed</th>
              </tr>
            </thead>
            <tbody>
              {CRAWLER_REGISTRY.map((c) => {
                const feed = OFFICIAL_CRAWLER_FEEDS.find((f) => f.crawlerName === c.userAgent);
                return (
                  <tr key={c.userAgent} className="border-b border-line/60">
                    <td className="py-2 pr-4 font-mono text-paper">{c.userAgent}</td>
                    <td className="py-2 pr-4 text-muted">{c.owner}</td>
                    <td className="py-2 pr-4 text-muted">{c.purpose}</td>
                    <td className="py-2 pr-4">
                      <span className={c.policy === "allow" ? "text-lime" : "text-[#e6b36a]"}>
                        {c.policy === "env" ? "disallow (opt-in env)" : "allow"}
                      </span>
                    </td>
                    <td className="py-2 text-muted">
                      {feed ? (
                        <a
                          href={feed.ipFeedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline hover:text-paper"
                        >
                          CIDR JSON ↗
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {health.crawlerStats.length > 0 ? (
          <div className="border-t border-line pt-4">
            <p className="label text-muted mb-2">Recent self-audit checks</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {health.crawlerStats.slice(0, 9).map((st) => (
                <div key={`${st.day}-${st.crawlerName}-${st.route}`} className="flex items-center justify-between rounded border border-line bg-ink/50 px-3 py-2">
                  <span className="truncate font-mono text-paper">{st.route}</span>
                  <span className={st.statusCode === 200 ? "text-lime" : "text-[#e6b36a]"}>
                    HTTP {st.statusCode}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className="rounded-lg border border-line bg-forest/40 p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl text-paper">Search analytics &amp; content gaps (#29)</h2>
            <p className="mt-1 text-sm text-muted">
              Privacy-safe anonymous query counts (last 30 days):{" "}
              <strong className="text-paper">{health.searchAnalytics.totalLogged}</strong> searches ·{" "}
              <strong className="text-[#e6b36a]">{health.searchAnalytics.zeroResultCount}</strong> zero-result queries.
            </p>
          </div>
          <form action={pruneTelemetryAction}>
            <Button type="submit" variant="outline" size="sm">
              Prune &gt;90d logs
            </Button>
          </form>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <p className="label text-muted mb-2">Top queries</p>
            {health.searchAnalytics.topQueries.length > 0 ? (
              <ul className="divide-y divide-line/60 border-y border-line/60 text-xs">
                {health.searchAnalytics.topQueries.map((item) => (
                  <li key={item.query} className="flex items-center justify-between py-2">
                    <span className="font-mono text-paper">{item.query}</span>
                    <span className="text-muted">
                      {item.searches}× · avg {item.avgResults} results
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">No logged searches in the last 30 days.</p>
            )}
          </div>
          <div>
            <p className="label text-muted mb-2">Zero-result gaps (content to add)</p>
            {health.searchAnalytics.zeroResultGaps.length > 0 ? (
              <ul className="divide-y divide-line/60 border-y border-line/60 text-xs">
                {health.searchAnalytics.zeroResultGaps.map((item) => (
                  <li key={item.query} className="flex items-center justify-between py-2">
                    <span className="font-mono text-[#e6b36a]">{item.query}</span>
                    <span className="text-muted">{item.searches}× missed</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">No zero-result gaps logged.</p>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-forest/40 p-5 space-y-4">
        <h2 className="font-serif text-xl text-paper">Freshness &amp; expiry alerts (#16)</h2>
        <div className="grid gap-6 md:grid-cols-2 text-xs">
          <div>
            <p className="label text-muted mb-2">Expired syllabus windows</p>
            {health.freshnessAlerts.expiredSyllabusUnits.length > 0 ? (
              <ul className="space-y-1.5 text-[#e6b36a]">
                {health.freshnessAlerts.expiredSyllabusUnits.map((u) => (
                  <li key={`${u.subjectSlug}-${u.academicYear}`}>
                    <Link href={`/subjects/${u.subjectSlug}`} className="underline">
                      {u.subjectName}
                    </Link>{" "}
                    ({u.academicYear}, ended {u.effectiveUntil})
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">All syllabus effective windows are current.</p>
            )}
          </div>
          <div>
            <p className="label text-muted mb-2">Completed exam sessions to archive or update</p>
            {health.freshnessAlerts.pastExamSessions.length > 0 ? (
              <ul className="space-y-1.5 text-[#e6b36a]">
                {health.freshnessAlerts.pastExamSessions.map((s) => (
                  <li key={s.id}>
                    <Link href="/admin/exams" className="underline">
                      {s.programme} · {s.label}
                    </Link>{" "}
                    (last paper {s.lastDate})
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">No past exam sessions pending update.</p>
            )}
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-forest/40 p-5">
        <h2 className="font-serif text-xl text-paper">Machine-readable endpoints</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {[
            { href: "/sitemap.xml", label: "Sitemap" },
            { href: "/robots.txt", label: "Robots policy" },
            { href: "/llms.txt", label: "llms.txt" },
            { href: "/openapi.json", label: "OpenAPI 3.1" },
            { href: "/api-docs", label: "API docs" },
            { href: "/feed.xml", label: "RSS feed" },
            { href: "/atom.xml", label: "Atom feed" },
            { href: "/mcp", label: "MCP endpoint" },
          ].map((endpoint) => (
            <Link
              key={endpoint.href}
              href={endpoint.href}
              className="inline-flex min-h-10 items-center justify-between gap-2 rounded-sm border border-line px-3 text-sm text-muted hover:border-paper/40 hover:text-paper"
            >
              {endpoint.label}
              <span className="font-mono text-xs">{endpoint.href}</span>
            </Link>
          ))}
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <p className="label text-muted">Verification status</p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
            {health.resources.byVerification.map((row) => (
              <span key={row.status}>
                {row.status}: <span className="font-mono text-paper">{row.count}</span>
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
