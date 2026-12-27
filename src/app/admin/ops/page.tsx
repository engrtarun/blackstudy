import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  ChartNoAxesColumn,
  Cloud,
  Database,
  HardDrive,
  KeyRound,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Zap,
} from "lucide-react";
import { getAdminPlatformCounts, listRecentAdminUsers } from "@/db/admin-ops-queries";
import { getDailyPipelineStatus } from "@/db/daily-pipeline-queries";
import { getEnv } from "@/db";
import { formatIstDateTime } from "@/lib/article-schedule";
import { getSiteSettings } from "@/db/site-queries";
import { getCloudflareSnapshot } from "@/lib/cloudflare-api";
import { analyticsSourceStatuses, readSiteAnalytics, type AnalyticsRow } from "@/lib/site-analytics";
import {
  pruneExpiredChallengesAction,
  pruneExpiredSessionsAction,
  pruneRateLimitsAction,
  pruneSearchQueriesAction,
  purgeCloudflareCacheAction,
  retryCloudflareDeploymentAction,
  revalidateKeyPagesAction,
  rollbackCloudflareDeploymentAction,
  setAnalyticsSourceAction,
  testCloudflareTokenAction,
} from "@/lib/actions/admin-ops";
import { getAdminSession } from "@/lib/security";
import {
  AdminFactGrid,
  AdminNotice,
  AdminPageHeader,
  AdminPanel,
} from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn, formatDate, formatRelativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Ops console",
  robots: { index: false, follow: false },
};

const DONE_MESSAGES: Record<string, string> = {
  "cf-token-ok": "Cloudflare token is active.",
  "cf-token-failed": "Cloudflare rejected that token. Check its scopes and value.",
  "cf-cache-purged": "Cloudflare cache purged for the whole zone.",
  "cf-retry-queued": "Pages accepted the deployment retry.",
  "cf-rollback-queued": "Pages accepted the rollback request.",
  "cf-failed": "Cloudflare refused the request. See the errors below.",
  "sessions-pruned": "Expired sign-in rows removed.",
  "challenges-pruned": "Expired signup and password-reset challenges removed.",
  "rate-limits-pruned": "Old rate-limit windows removed.",
  "search-pruned": "Search telemetry older than 90 days removed.",
  revalidated: "Public pages revalidated.",
  "analytics-source": "Traffic source switched. Both sources keep collecting.",
};

const ERROR_MESSAGES: Record<string, string> = {
  origin: "That request could not be verified. Reload and try again.",
  invalid: "That action was rejected because the form data was invalid.",
};

function bytes(value: number): string {
  if (!value) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const exponent = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const amount = value / 1024 ** exponent;
  return `${amount >= 10 ? amount.toFixed(0) : amount.toFixed(1)} ${units[exponent]}`;
}

function pct(value: number | null): string {
  if (value === null || Number.isNaN(value)) return "n/a";
  return `${(value * 100).toFixed(value < 0.1 ? 1 : 0)}%`;
}

function compact(value: number): string {
  return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(
    value,
  );
}

/**
 * A ranked list where the number is the point. The bar is one hairline, not a
 * chart: it exists so 40 rows of paths can be compared at a glance on a phone.
 */
function RankRows({
  rows,
  emptyLabel,
}: {
  rows: { label: string; count: number }[];
  emptyLabel: string;
}) {
  const max = rows.reduce((highest, row) => Math.max(highest, row.count), 0);
  if (rows.length === 0) return <p className="py-3 text-sm text-muted">{emptyLabel}</p>;
  return (
    <ul className="divide-y divide-line/60">
      {rows.map((row) => (
        <li key={row.label} className="py-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="truncate font-mono text-xs text-paper" title={row.label}>
              {row.label}
            </span>
            <span className="shrink-0 font-mono text-[0.7rem] tabular-nums text-muted">
              {compact(row.count)}
            </span>
          </div>
          <div className="mt-1.5 h-px w-full bg-line">
            <div
              className="h-px bg-lime/70"
              style={{ width: `${max > 0 ? Math.max(3, (row.count / max) * 100) : 0}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * 24 hourly bars. One hue, no gridlines: the shape of the day is the message,
 * and the peak is repeated in words for screen readers.
 */
function HourBars({ series }: { series: AnalyticsRow[] }) {
  const max = series.reduce((highest, point) => Math.max(highest, point.count), 0);
  const peak = series.reduce(
    (best, point) => (point.count > best.count ? point : best),
    { label: "—", count: 0 },
  );

  return (
    <div className="mt-3">
      <div
        className="flex h-24 items-end gap-px"
        role="img"
        aria-label={
          max > 0
            ? `Hourly page views, peak ${peak.count} at ${peak.label} UTC`
            : "Hourly page views: no visits recorded yet"
        }
      >
        {series.map((point, index) => (
          <div key={`${point.label}-${index}`} className="group relative h-full flex-1">
            <div
              className={cn(
                "absolute bottom-0 w-full transition-colors",
                point.count > 0 ? "bg-lime/55 group-hover:bg-lime" : "bg-line",
              )}
              style={{
                height: max > 0 ? `${Math.max(1, (point.count / max) * 96)}px` : "1px",
              }}
              title={`${point.label} UTC · ${point.count}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[0.65rem] text-muted">
        <span>{series[0]?.label} UTC</span>
        <span>{series[12]?.label}</span>
        <span>{series[series.length - 1]?.label}</span>
      </div>
    </div>
  );
}

function StatusBadge({ live }: { live: boolean }) {
  return live ? <Badge tone="lime">Live</Badge> : <Badge tone="neutral">Not connected</Badge>;
}

export default async function AdminOpsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const done = typeof sp.done === "string" ? sp.done : "";
  const error = typeof sp.error === "string" ? sp.error : "";
  const count = typeof sp.count === "string" ? Number(sp.count) : null;

  const [snapshot, counts, recentUsers, settings, sourceStatuses, dailyPipeline] = await Promise.all([
    getCloudflareSnapshot(),
    getAdminPlatformCounts(),
    listRecentAdminUsers(),
    getSiteSettings(),
    analyticsSourceStatuses(),
    getDailyPipelineStatus(),
  ]);
  const [env, analytics] = await Promise.all([
    getEnv(),
    readSiteAnalytics(settings.analyticsSource),
  ]);
  const adminPasswordReady = (env.ADMIN_PASSWORD?.length ?? 0) >= 12;
  const adminSecretReady = (env.ADMIN_SESSION_SECRET?.length ?? 0) >= 24;

  const traffic = snapshot.traffic;
  const deployment = snapshot.deployments[0] ?? null;
  const failing = snapshot.errors.length;
  const activeStatus =
    sourceStatuses.find((item) => item.source === settings.analyticsSource) ?? sourceStatuses[0];

  return (
    <div className="space-y-10">
      <AdminPageHeader
        eyebrow="Platform"
        title="Ops console"
        description="What is deployed, what it serves and how much data it holds. Cloudflare reads are live when a token is set; D1 counts always come from the database."
        meta={
          <p className="font-mono text-xs text-muted">
            {counts.users} accounts · {counts.diaryEntries} diary pages ·{" "}
            {counts.activeSessions} active sign-ins
          </p>
        }
        actions={
          <Link
            href="/admin/ops"
            className="inline-flex items-center gap-2 text-xs text-muted hover:text-lime"
          >
            <RefreshCw className="size-3.5" aria-hidden />
            Refresh snapshot
          </Link>
        }
      />

      {DONE_MESSAGES[done] ? (
        <AdminNotice tone="success">
          {DONE_MESSAGES[done]}
          {count !== null && Number.isFinite(count) ? ` (${count})` : ""}
        </AdminNotice>
      ) : null}
      {ERROR_MESSAGES[error] ? <AdminNotice tone="danger">{ERROR_MESSAGES[error]}</AdminNotice> : null}

      <AdminFactGrid
        items={[
          {
            label: "Cloudflare",
            value: <StatusBadge live={snapshot.configured} />,
            hint: snapshot.configured ? "Read token accepted" : "Set a read token below",
          },
          {
            label: "Pages project",
            value: <span className="font-mono text-xs">{snapshot.pagesProject}</span>,
            hint: deployment ? `Latest build: ${deployment.status}` : "No build read",
          },
          {
            label: "Zone",
            value: snapshot.zone?.name ?? (snapshot.zoneConfigured ? "Unreadable" : "Not set"),
            hint: snapshot.zone?.status ? `Status: ${snapshot.zone.status}` : "Optional for traffic",
          },
          {
            label: "Last read",
            value: formatRelativeTime(snapshot.fetchedAt),
            hint: failing > 0 ? `${failing} read${failing === 1 ? "" : "s"} failed` : "All reads clean",
          },
        ]}
      />

      {!snapshot.configured ? (
        <AdminPanel
          title="Connect Cloudflare"
          description="The console is running from D1 alone. Add these Worker secrets to light up account, Pages, Workers, storage and traffic reads."
        >
          <dl className="grid gap-2 sm:grid-cols-2">
            {[
              [
                "CLOUDFLARE_API_TOKEN",
                "Secret. Read-only token. Add Cache Purge only if you want the purge button.",
              ],
              ["CLOUDFLARE_ACCOUNT_ID", "The account that owns the blackstudy Worker."],
              ["CLOUDFLARE_ZONE_ID", "Optional. Needed for traffic analytics and cache purge."],
              ["CLOUDFLARE_PAGES_PROJECT", "Optional. Defaults to blackstudy."],
            ].map(([key, hint]) => (
              <div key={key} className="rounded-sm border border-line bg-ink/60 px-3 py-2.5">
                <dt className="font-mono text-xs text-lime">{key}</dt>
                <dd className="mt-1 text-xs leading-5 text-muted">{hint}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs leading-5 text-muted">
            Scopes: Account Settings Read, Pages Read, Workers Scripts Read, D1 Read, R2 Read, KV
            Read, Analytics Read, Zone Read. Set the token with{" "}
            <code className="text-paper">wrangler secret put CLOUDFLARE_API_TOKEN</code>.
          </p>
        </AdminPanel>
      ) : null}

      {failing > 0 ? (
        <AdminNotice
          tone="warning"
          title={`${failing} Cloudflare read${failing === 1 ? "" : "s"} failed`}
        >
          <ul className="space-y-1">
            {snapshot.errors.map((item) => (
              <li key={`${item.service}:${item.message}`}>
                <span className="font-mono text-paper">{item.service}</span>: {item.message}
              </li>
            ))}
          </ul>
          <p className="mt-2">Missing scopes usually show up here. The rest of the console keeps working.</p>
        </AdminNotice>
      ) : null}

      {snapshot.configured ? (
        <div className="flex flex-wrap items-center gap-2">
          <form action={testCloudflareTokenAction}>
            <Button type="submit" size="sm" variant="outline">
              <ShieldCheck className="size-3.5" aria-hidden />
              Test token
            </Button>
          </form>
          <form action={purgeCloudflareCacheAction}>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={!snapshot.zoneConfigured}
              title={snapshot.zoneConfigured ? undefined : "Set CLOUDFLARE_ZONE_ID first"}
            >
              <Zap className="size-3.5" aria-hidden />
              Purge zone cache
            </Button>
          </form>
          {deployment ? (
            <form action={retryCloudflareDeploymentAction}>
              <input type="hidden" name="deploymentId" value={deployment.id} />
              <Button type="submit" size="sm" variant="outline">
                <RefreshCw className="size-3.5" aria-hidden />
                Retry latest build
              </Button>
            </form>
          ) : null}
          <span className="ml-auto text-[0.7rem] text-muted">
            Cache purge is zone-wide. It does not delete data.
          </span>
        </div>
      ) : null}

      {/* Site analytics ------------------------------------------------------ */}
      <section id="analytics" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
          <div>
            <h2 className="flex items-center gap-2 font-serif text-2xl text-paper">
              <ChartNoAxesColumn className="size-4 text-muted" aria-hidden />
              Site analytics
            </h2>
            <p className="mt-1 max-w-xl text-sm leading-6 text-muted">
              Page views by URL, country and device for the last 24 hours. Pick the source here; both
              keep recording in the background.
            </p>
          </div>
          <div
            role="group"
            aria-label="Analytics source"
            className="inline-flex gap-1 rounded-full border border-line bg-forest/50 p-1"
          >
            {sourceStatuses.map((item) => {
              const active = item.source === settings.analyticsSource;
              return (
                <form key={item.source} action={setAnalyticsSourceAction}>
                  <input type="hidden" name="source" value={item.source} />
                  <button
                    type="submit"
                    aria-pressed={active}
                    title={item.hint}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime",
                      active ? "bg-paper text-ink" : "text-muted hover:text-paper",
                    )}
                  >
                    {item.label}
                  </button>
                </form>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-1 text-[0.7rem] leading-5 text-muted">
          {sourceStatuses.map((item) => (
            <span key={item.source}>
              <span className="font-mono">{item.label}</span>:{" "}
              <span className={item.ready ? "text-lime" : "text-[#e7b37a]"}>
                {item.ready ? "ready" : item.missing.join(", ") || "not configured"}
              </span>
            </span>
          ))}
        </div>

        {analytics.ok ? (
          <>
            <AdminFactGrid
              items={[
                {
                  label: "Page views",
                  value: compact(analytics.views),
                  hint: "HTML navigations, bots skipped",
                },
                {
                  label: "Countries",
                  value: String(analytics.countries.length),
                  hint: analytics.countries[0]
                    ? `Top: ${analytics.countries[0].label}`
                    : "No country rows yet",
                },
                {
                  label: "Devices",
                  value: String(analytics.devices.length),
                  hint: analytics.devices[0]
                    ? `Mostly ${analytics.devices[0].label}`
                    : "No device rows yet",
                },
                {
                  label: "Source",
                  value: activeStatus?.label ?? analytics.source,
                  hint: `Read ${formatRelativeTime(analytics.fetchedAt)}`,
                },
              ]}
            />

            <div className="border border-line px-4 py-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="label text-muted">Last 24 hours</h3>
                <p className="font-mono text-[0.7rem] text-muted">
                  {compact(analytics.views)} views · {analytics.series.length} hourly buckets
                </p>
              </div>
              <HourBars series={analytics.series} />
            </div>

            <div className="grid gap-x-10 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
              <div>
                <h3 className="label mb-2 text-muted">Top pages</h3>
                <RankRows rows={analytics.paths} emptyLabel="No path data yet." />
              </div>
              <div>
                <h3 className="label mb-2 text-muted">Countries</h3>
                <RankRows rows={analytics.countries} emptyLabel="No country data yet." />
              </div>
              <div>
                <h3 className="label mb-2 text-muted">Devices</h3>
                <RankRows rows={analytics.devices} emptyLabel="No device data yet." />
              </div>
              <div>
                <h3 className="label mb-2 text-muted">Channels</h3>
                <RankRows rows={analytics.channels} emptyLabel="No channel data yet." />
              </div>
              <div>
                <h3 className="label mb-2 text-muted">Referrers · competitors</h3>
                <RankRows
                  rows={analytics.referrers}
                  emptyLabel="No referring host yet. Direct visits are not listed."
                />
              </div>
              <div>
                <h3 className="label mb-2 text-muted">Campaigns · outdoors</h3>
                <RankRows
                  rows={analytics.campaigns}
                  emptyLabel="Tag a QR link with utm_medium=outdoor to see it here."
                />
              </div>
            </div>

            {analytics.note ? (
              <p className="max-w-3xl text-xs leading-5 text-muted">{analytics.note}</p>
            ) : null}
          </>
        ) : (
          <AdminNotice tone="warning" title={analytics.reason}>
            {analytics.detail ?? "This source is selected but not configured yet."}
            {activeStatus && !activeStatus.ready && activeStatus.missing.length > 0 ? (
              <p className="mt-2">
                Missing:{" "}
                <span className="font-mono text-paper">{activeStatus.missing.join(", ")}</span>
              </p>
            ) : null}
          </AdminNotice>
        )}
      </section>

      {/* Traffic ------------------------------------------------------------- */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
          <div>
            <h2 className="flex items-center gap-2 font-serif text-2xl text-paper">
              <Cloud className="size-4 text-muted" aria-hidden />
              Edge traffic
            </h2>
            <p className="mt-1 text-sm text-muted">
              Last 24 hours at the Cloudflare edge. Needs a zone; a pages.dev hostname has none.
            </p>
          </div>
          <p className="label text-muted">
            {traffic ? "Zone analytics" : "Needs CLOUDFLARE_ZONE_ID"}
          </p>
        </div>

        {traffic ? (
          <>
            <AdminFactGrid
              items={[
                {
                  label: "Visits",
                  value: compact(traffic.visits),
                  hint: "Closest count to real people",
                },
                {
                  label: "Requests",
                  value: compact(traffic.requests),
                  hint: "Pages, scripts and images",
                },
                {
                  label: "Bandwidth",
                  value: bytes(traffic.bytes),
                  hint: "Response bytes from the edge",
                },
                {
                  label: "5xx rate",
                  value: pct(traffic.errorRate),
                  hint:
                    traffic.cacheHitRatio !== null
                      ? `Cache hit ${pct(traffic.cacheHitRatio)}`
                      : "Cache ratio unavailable",
                },
              ]}
            />

            <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
              <div>
                <h3 className="label mb-2 text-muted">Top pages</h3>
                <RankRows rows={traffic.topPaths} emptyLabel="No path data." />
              </div>
              <div>
                <h3 className="label mb-2 text-muted">Countries</h3>
                <RankRows rows={traffic.countries} emptyLabel="No country data." />
              </div>
              <div>
                <h3 className="label mb-2 text-muted">Devices</h3>
                <RankRows rows={traffic.devices} emptyLabel="No device data." />
              </div>
              <div>
                <h3 className="label mb-2 text-muted">Response codes</h3>
                <RankRows rows={traffic.statuses} emptyLabel="No status data." />
              </div>
            </div>
          </>
        ) : (
          <p className="border-l border-line pl-4 text-sm leading-6 text-muted">
            Traffic needs a zone id plus Analytics Read. Until then, the D1 counts below still show
            what the app knows: accounts, articles and diary pages.
          </p>
        )}
      </section>

      {/* Deployments --------------------------------------------------------- */}
      <section className="space-y-4">
        <div className="border-b border-line pb-3">
          <h2 className="font-serif text-2xl text-paper">Deployments</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Pages is the proxy in front of the{" "}
            <span className="font-mono text-xs text-paper">blackstudy</span> Worker. A rollback only
            moves the proxy, never the Worker code.
          </p>
        </div>

        {snapshot.pages.length === 0 ? (
          <p className="text-sm text-muted">
            No Pages project read. {snapshot.configured ? "Check the Pages scope." : "Connect Cloudflare first."}
          </p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {snapshot.pages.map((project) => (
              <li key={project.name} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="font-mono text-sm text-paper">{project.name}</span>
                {project.subdomain ? (
                  <a
                    href={`https://${project.subdomain}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-lime hover:underline"
                  >
                    {project.subdomain}
                    <ArrowUpRight className="size-3" aria-hidden />
                  </a>
                ) : null}
                {project.domains.length > 0 ? (
                  <span className="text-xs text-muted">{project.domains.join(", ")}</span>
                ) : null}
                <span className="ml-auto text-xs text-muted">
                  {project.latestDeployment?.status ?? "No build"}
                  {project.latestDeployment?.branch
                    ? ` · ${project.latestDeployment.branch}`
                    : ""}
                  {project.latestDeployment
                    ? ` · ${formatRelativeTime(project.latestDeployment.createdOn)}`
                    : ""}
                </span>
              </li>
            ))}
          </ul>
        )}

        {snapshot.deployments.length > 0 ? (
          <div className="overflow-x-auto border-y border-line">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[0.7rem] uppercase tracking-wide text-muted">
                  <th className="py-2 pr-3 font-medium">Environment</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">Branch</th>
                  <th className="py-2 pr-3 font-medium">Created</th>
                  <th className="py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {snapshot.deployments.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3 text-xs text-paper">
                      {row.environment}
                      <span className="ml-2 font-mono text-muted">{row.shortId}</span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-paper">{row.status}</td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-muted">
                      {row.branch ?? "none"}
                    </td>
                    <td className="py-2.5 pr-3 text-xs text-muted">{formatDate(row.createdOn)}</td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <form action={retryCloudflareDeploymentAction}>
                          <input type="hidden" name="deploymentId" value={row.id} />
                          <Button type="submit" size="sm" variant="ghost">
                            Retry
                          </Button>
                        </form>
                        {row.environment === "production" && row !== deployment ? (
                          <form action={rollbackCloudflareDeploymentAction}>
                            <input type="hidden" name="deploymentId" value={row.id} />
                            <Button type="submit" size="sm" variant="ghost">
                              <RotateCcw className="size-3.5" aria-hidden />
                              Roll back
                            </Button>
                          </form>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      {/* Daily articles ------------------------------------------------------ */}
      <section id="daily-articles" className="scroll-mt-24 space-y-4">
        <div className="border-b border-line pb-3">
          <h2 className="font-serif text-2xl text-paper">Daily articles</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">
            GitHub Actions runs the Tanya (08:00 IST) and Tarun (20:00 IST) slots against remote D1.
            Missed slots are caught up and every article carries a cover so cards stay distinct.
            State lives in <code className="text-paper">site_settings.daily_article_state</code>.
          </p>
        </div>
        {dailyPipeline.stateUpdatedAt ? (
          <p className="text-xs text-muted">
            Pipeline state updated {formatRelativeTime(dailyPipeline.stateUpdatedAt)}. Scheduled rows
            are flipped to published by the Cloudflare cron every 5 minutes.
          </p>
        ) : (
          <AdminNotice tone="warning" title="No pipeline state in D1 yet">
            The first successful GitHub Actions run writes{" "}
            <code className="text-paper">daily_article_state</code> after inserting an article.
          </AdminNotice>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          {dailyPipeline.authors.map((author) => {
            const success = author.lastSuccess;
            const next = author.scheduled[0] ?? null;
            return (
              <AdminPanel
                key={author.username}
                title={
                  <span className="flex flex-wrap items-baseline gap-2">
                    {author.name ?? author.username}
                    <span className="font-mono text-[0.7rem] font-normal text-muted">
                      @{author.username}
                    </span>
                  </span>
                }
                description={
                  author.lastSlot
                    ? `Last covered slot ${formatIstDateTime(author.lastSlot) ?? author.lastSlot} · seed cursor ${author.cursor} · ${author.usedCount} topics used`
                    : "No slot recorded yet."
                }
              >
                <dl className="space-y-3 text-xs leading-5">
                  <div>
                    <dt className="label text-muted">Last success</dt>
                    <dd className="mt-1 text-paper">
                      {success?.slug ? (
                        <Link href={`/articles/${success.slug}`} className="hover:text-lime">
                          {success.title ?? success.slug}
                        </Link>
                      ) : (
                        <span className="text-muted">No successful run recorded in D1 state.</span>
                      )}
                      {success?.at ? (
                        <span className="ml-2 text-muted">
                          {formatRelativeTime(success.at)}
                          {success.provider ? ` · ${success.provider}` : ""}
                          {success.mode ? ` · ${success.mode}` : ""}
                          {success.coverColor ? ` · ${success.coverColor}` : ""}
                        </span>
                      ) : null}
                    </dd>
                  </div>
                  <div>
                    <dt className="label text-muted">Next scheduled</dt>
                    <dd className="mt-1 text-paper">
                      {next ? (
                        <>
                          <span className="font-mono text-[0.7rem] text-lime">
                            {formatIstDateTime(next.scheduledFor) ?? next.scheduledFor}
                          </span>{" "}
                          <span>{next.title}</span>
                        </>
                      ) : (
                        <span className="text-muted">
                          Nothing queued; the next run pre-generates the slot within 90 minutes of
                          publish time.
                        </span>
                      )}
                    </dd>
                  </div>
                  {author.recent.length > 0 ? (
                    <div>
                      <dt className="label text-muted">Recently published</dt>
                      <dd className="mt-1">
                        <ul className="space-y-1">
                          {author.recent.map((row) => (
                            <li key={row.id} className="flex items-baseline gap-2">
                              <span
                                aria-hidden
                                className="inline-block size-2 shrink-0 rounded-full border border-line"
                                style={{ backgroundColor: row.coverColor ?? undefined }}
                              />
                              <Link
                                href={`/articles/${row.slug}`}
                                className="truncate text-paper hover:text-lime"
                              >
                                {row.title}
                              </Link>
                              <span className="ml-auto shrink-0 text-[0.7rem] text-muted">
                                {row.publishedAt ? formatRelativeTime(row.publishedAt) : ""}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </AdminPanel>
            );
          })}
        </div>
      </section>

      {/* Storage + data ------------------------------------------------------ */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
          <div>
            <h2 className="flex items-center gap-2 font-serif text-2xl text-paper">
              <HardDrive className="size-4 text-muted" aria-hidden />
              Storage and data
            </h2>
            <p className="mt-1 text-sm text-muted">
              Cloudflare storage on the left, live row counts from D1 on the right.
            </p>
          </div>
          <Link href="/admin/audit" className="text-xs text-muted hover:text-lime">
            Audit ledger →
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="space-y-4">
            <div>
              <h3 className="mb-2 inline-flex items-center gap-2 text-sm font-medium text-paper">
                <Database className="size-3.5 text-lime" aria-hidden />
                D1
              </h3>
              {snapshot.d1.length === 0 ? (
                <p className="text-xs leading-5 text-muted">
                  No D1 read. The app counters on the right are still live.
                </p>
              ) : (
                <ul className="divide-y divide-line border-y border-line">
                  {snapshot.d1.map((database) => (
                    <li key={database.uuid} className="flex items-baseline justify-between gap-3 py-2">
                      <span className="truncate font-mono text-xs text-paper">{database.name}</span>
                      <span className="shrink-0 text-xs text-muted">
                        {database.numTables} tables · {bytes(database.fileSize)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-2 inline-flex items-center gap-2 text-sm font-medium text-paper">
                <HardDrive className="size-3.5 text-lime" aria-hidden />
                R2
              </h3>
              {snapshot.r2.length === 0 ? (
                <p className="text-xs leading-5 text-muted">
                  No bucket returned. Media lives in D1 unless a provider is set.
                </p>
              ) : (
                <ul className="divide-y divide-line border-y border-line">
                  {snapshot.r2.map((bucket) => (
                    <li key={bucket.name} className="flex items-baseline justify-between gap-3 py-2">
                      <span className="truncate font-mono text-xs text-paper">{bucket.name}</span>
                      <span className="shrink-0 text-xs text-muted">
                        {bucket.location ?? "location unknown"}
                        {bucket.creationDate ? ` · ${formatDate(bucket.creationDate)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="mb-2 inline-flex items-center gap-2 text-sm font-medium text-paper">
                <KeyRound className="size-3.5 text-lime" aria-hidden />
                KV and Workers
              </h3>
              <p className="text-xs text-muted">
                {snapshot.kv.length} KV namespace{snapshot.kv.length === 1 ? "" : "s"} ·{" "}
                {snapshot.workers.length} Worker script{snapshot.workers.length === 1 ? "" : "s"}
              </p>
              {snapshot.workerStats.length > 0 ? (
                <ul className="mt-1 divide-y divide-line border-y border-line">
                  {snapshot.workerStats.slice(0, 5).map((worker) => (
                    <li key={worker.scriptName} className="py-2">
                      <p className="truncate font-mono text-xs text-paper">{worker.scriptName}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {compact(worker.requests)} requests · {compact(worker.errors)} errors
                        {worker.cpuP99 !== null ? ` · p99 ${worker.cpuP99.toFixed(1)} ms` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>

          <div>
            <AdminFactGrid
              className="sm:grid-cols-2"
              items={[
                {
                  label: "Accounts",
                  value: compact(counts.users),
                  hint: `${counts.activeSessions} active sign-ins`,
                },
                {
                  label: "Articles",
                  value: compact(counts.articles),
                  hint: `${counts.publishedArticles} published · ${counts.pendingArticles} pending`,
                },
                {
                  label: "Resources",
                  value: compact(counts.resources),
                  hint: `${counts.subjects} subjects`,
                },
                {
                  label: "Reviews",
                  value: compact(counts.reviews),
                  hint: `${counts.contributions} contributions`,
                },
                {
                  label: "Diary pages",
                  value: compact(counts.diaryEntries),
                  hint: `${counts.sharedDiaries} shared books`,
                },
                {
                  label: "Creator tokens",
                  value: compact(counts.creatorTokens),
                  hint: "MCP access tokens",
                },
                {
                  label: "Search log",
                  value: compact(counts.searchQueries),
                  hint: "Privacy-safe queries",
                },
                {
                  label: "Audit rows",
                  value: compact(counts.auditRows),
                  hint: "Privileged actions",
                },
              ]}
            />
            <p className="mt-2 text-xs leading-5 text-muted">
              {counts.rateLimitRows} rate-limit windows · {counts.signupChallenges} pending signups ·{" "}
              {counts.passwordResetChallenges} pending password resets
            </p>
          </div>
        </div>
      </section>

      {/* Recent users + maintenance ------------------------------------------ */}
      <section className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
        <div>
          <div className="flex items-baseline justify-between gap-3 border-b border-line pb-3">
            <h2 className="font-serif text-2xl text-paper">Newest accounts</h2>
            <Link href="/admin/users" className="text-xs text-muted hover:text-lime">
              All accounts →
            </Link>
          </div>
          <ul className="divide-y divide-line border-b border-line">
            {recentUsers.length === 0 ? (
              <li className="py-4 text-sm text-muted">No accounts yet.</li>
            ) : (
              recentUsers.map((user) => (
                <li key={user.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Link
                    href={`/admin/users/${user.id}`}
                    className="min-w-0 truncate text-sm text-paper hover:text-lime"
                  >
                    {user.name}
                    <span className="ml-2 font-mono text-xs text-muted">@{user.username}</span>
                  </Link>
                  <span className="shrink-0 text-xs text-muted">
                    {formatRelativeTime(user.createdAt)}
                  </span>
                </li>
              ))
            )}
          </ul>
        </div>

        <div>
          <div className="border-b border-line pb-3">
            <h2 className="font-serif text-2xl text-paper">Maintenance</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Safe deletions only: expired rows and old windows. Nothing live is touched.
            </p>
          </div>
          <div className="mt-3 grid gap-1.5">
            {[
              { action: pruneExpiredSessionsAction, label: "Prune expired sessions" },
              { action: pruneExpiredChallengesAction, label: "Prune expired challenges" },
              { action: pruneRateLimitsAction, label: "Prune old rate-limit windows" },
              { action: pruneSearchQueriesAction, label: "Prune search log older than 90 days" },
              { action: revalidateKeyPagesAction, label: "Revalidate public pages" },
            ].map((item) => (
              <form key={item.label} action={item.action}>
                <Button type="submit" size="sm" variant="ghost" className="w-full justify-start">
                  {item.label === "Revalidate public pages" ? (
                    <RefreshCw className="size-3.5 text-muted" aria-hidden />
                  ) : (
                    <Trash2 className="size-3.5 text-muted" aria-hidden />
                  )}
                  {item.label}
                </Button>
              </form>
            ))}
          </div>
        </div>
      </section>

      {/* Admin access -------------------------------------------------------- */}
      <section className="border-t border-line pt-6">
        <details className="group">
          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 text-sm text-paper [&::-webkit-details-marker]:hidden">
            <KeyRound className="size-4 text-muted" aria-hidden />
            Admin access and secret rotation
            <span className="ml-auto text-xs text-muted group-open:hidden">Show</span>
            <span className="ml-auto hidden text-xs text-muted group-open:inline">Hide</span>
          </summary>
          <div className="mt-4 max-w-3xl space-y-3">
            <p className="text-xs leading-5 text-muted">
              There is no admin user row to read a password from. The operator credential is the{" "}
              <code className="text-paper">ADMIN_PASSWORD</code> Worker secret, checked on login and
              never rendered into HTML or stored in D1. A signed HMAC cookie keeps the session for
              eight hours. Rotate both secrets to invalidate every existing admin session.
            </p>
            <AdminFactGrid
              className="sm:grid-cols-3"
              items={[
                {
                  label: "Operator password",
                  value: adminPasswordReady ? "Configured" : "Missing or short",
                  hint: adminPasswordReady ? "12 characters or more" : "Set 12+ characters",
                },
                {
                  label: "Session secret",
                  value: adminSecretReady ? "Configured" : "Missing or short",
                  hint: adminSecretReady ? "24 characters or more" : "Set 24+ characters",
                },
                {
                  label: "Session lifetime",
                  value: "8 hours",
                  hint: "HttpOnly · SameSite=Lax",
                },
              ]}
            />
            <p className="text-[0.7rem] leading-5 text-muted">
              Rotate with{" "}
              <code className="text-paper">wrangler secret put ADMIN_PASSWORD</code> and{" "}
              <code className="text-paper">wrangler secret put ADMIN_SESSION_SECRET</code>. Member
              passwords are PBKDF2 hashes and cannot be shown; use the reset action on a user page.
            </p>
          </div>
        </details>
      </section>
    </div>
  );
}
