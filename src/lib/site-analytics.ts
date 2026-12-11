import "server-only";
import { getEnv } from "@/db";
import type { AnalyticsSource } from "@/db/site-queries";

/**
 * Two real traffic sources, one shape. Both are read-only: the console never
 * writes to Cloudflare from here.
 *
 * - web-analytics: the Cloudflare RUM dataset, fed by the browser beacon.
 * - analytics-engine: first-party datapoints written by this Worker for every
 *   HTML page view, so it works on a pages.dev hostname with no zone.
 */

export type AnalyticsRow = { label: string; count: number };

export type SiteAnalytics =
  | {
      ok: true;
      source: AnalyticsSource;
      views: number;
      /** Hourly buckets, oldest first. Labels are `HH:00`. */
      series: AnalyticsRow[];
      paths: AnalyticsRow[];
      countries: AnalyticsRow[];
      devices: AnalyticsRow[];
      referrers: AnalyticsRow[];
      campaigns: AnalyticsRow[];
      channels: AnalyticsRow[];
      fetchedAt: string;
      note: string | null;
    }
  | { ok: false; source: AnalyticsSource; reason: string; detail: string | null };

export type AnalyticsSourceStatus = {
  source: AnalyticsSource;
  label: string;
  hint: string;
  ready: boolean;
  missing: string[];
};

/** Analytics Engine dataset name. Keep in sync with wrangler.jsonc. */
export const ANALYTICS_ENGINE_DATASET = "BlackStudy";

const API = "https://api.cloudflare.com/client/v4";
const WINDOW_HOURS = 24;

type Credentials = {
  token: string;
  accountId: string;
  siteTag: string;
  engine: AnalyticsEngineDataset | null;
};

async function credentials(): Promise<Credentials> {
  const env = await getEnv();
  const engine = (env as { ANALYTICS_ENGINE?: AnalyticsEngineDataset }).ANALYTICS_ENGINE;
  return {
    token: env.CLOUDFLARE_API_TOKEN?.trim() || "",
    accountId: env.CLOUDFLARE_ACCOUNT_ID?.trim() || "",
    siteTag: env.CLOUDFLARE_WEB_ANALYTICS_TAG?.trim() || "",
    engine: engine ?? null,
  };
}

export async function analyticsSourceStatuses(): Promise<AnalyticsSourceStatus[]> {
  const { token, accountId, siteTag, engine } = await credentials();
  const readReady = Boolean(token && accountId);

  return [
    {
      source: "analytics-engine",
      label: "Analytics Engine",
      hint: "First-party page views written by this Worker. Works on pages.dev without a zone.",
      ready: readReady && Boolean(engine),
      missing: [
        ...(engine ? [] : ["ANALYTICS_ENGINE binding"]),
        ...(token ? [] : ["CLOUDFLARE_API_TOKEN"]),
        ...(accountId ? [] : ["CLOUDFLARE_ACCOUNT_ID"]),
      ],
    },
    {
      source: "web-analytics",
      label: "Cloudflare Web Analytics",
      hint: "Cloudflare's RUM beacon. Needs a registered site tag and the beacon on public pages.",
      ready: readReady && Boolean(siteTag),
      missing: [
        ...(siteTag ? [] : ["CLOUDFLARE_WEB_ANALYTICS_TAG"]),
        ...(token ? [] : ["CLOUDFLARE_API_TOKEN"]),
        ...(accountId ? [] : ["CLOUDFLARE_ACCOUNT_ID"]),
      ],
    },
  ];
}

function number(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function rank(rows: AnalyticsRow[]): AnalyticsRow[] {
  return rows.filter((row) => row.label.length > 0).sort((a, b) => b.count - a.count);
}

/** "2026-12-09T10:00:00Z" or "2026-12-09 10:00:00" → "10:00". */
function hourLabel(value: unknown): string {
  const text = typeof value === "string" ? value : "";
  return text.length >= 16 ? text.slice(11, 16) : "";
}

/**
 * A 24-bar axis with the quiet hours kept as zeros. Without this, six busy
 * hours would render as a full-width chart and hide the shape of the day.
 */
function fillHours(rows: AnalyticsRow[]): AnalyticsRow[] {
  const counts = new Map(rows.map((row) => [row.label, row.count]));
  const now = Date.now();
  const out: AnalyticsRow[] = [];
  for (let offset = WINDOW_HOURS - 1; offset >= 0; offset -= 1) {
    const hour = new Date(now - offset * 60 * 60 * 1000).getUTCHours();
    const label = `${String(hour).padStart(2, "0")}:00`;
    out.push({ label, count: counts.get(label) ?? 0 });
  }
  return out;
}

async function engineSql(token: string, accountId: string, sql: string) {
  const response = await fetch(
    `${API}/accounts/${encodeURIComponent(accountId)}/analytics_engine/sql`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "text/plain" },
      body: sql,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    },
  );
  const payload = (await response.json().catch(() => null)) as
    | { data?: Record<string, unknown>[]; errors?: { message?: string }[] }
    | null;
  if (!response.ok || !payload || payload.errors?.length) {
    throw new Error(
      payload?.errors?.[0]?.message ?? `Analytics Engine returned HTTP ${response.status}.`,
    );
  }
  return payload.data ?? [];
}

function toRows(rows: Record<string, unknown>[]): AnalyticsRow[] {
  return rows.map((row) => ({ label: String(row.label ?? ""), count: number(row.count) }));
}

async function readEngine(): Promise<SiteAnalytics> {
  const { token, accountId, engine } = await credentials();
  if (!engine) {
    return {
      ok: false,
      source: "analytics-engine",
      reason: "The ANALYTICS_ENGINE binding is not deployed yet.",
      detail: "Add analytics_engine_datasets to wrangler.jsonc, then deploy the Worker.",
    };
  }
  if (!token || !accountId) {
    return {
      ok: false,
      source: "analytics-engine",
      reason: "Reading the dataset needs a Cloudflare API token.",
      detail: "Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID as Worker secrets.",
    };
  }

  const where = `WHERE timestamp > NOW() - INTERVAL '${WINDOW_HOURS}' HOUR`;
  const group = (blob: string) =>
    `SELECT ${blob} AS label, SUM(_sample_interval) AS count FROM ${ANALYTICS_ENGINE_DATASET} ${where} GROUP BY label ORDER BY count DESC LIMIT 8`;

  try {
    const [totals, hours, paths, countries, devices, referrers, campaigns, channels] =
      await Promise.all([
        engineSql(
          token,
          accountId,
          `SELECT SUM(_sample_interval) AS views FROM ${ANALYTICS_ENGINE_DATASET} ${where}`,
        ),
        engineSql(
          token,
          accountId,
          `SELECT toStartOfHour(timestamp) AS label, SUM(_sample_interval) AS count FROM ${ANALYTICS_ENGINE_DATASET} ${where} GROUP BY label ORDER BY label ASC`,
        ),
        engineSql(token, accountId, group("blob1")),
        engineSql(token, accountId, group("blob2")),
        engineSql(token, accountId, group("blob3")),
        engineSql(
          token,
          accountId,
          `SELECT blob4 AS label, SUM(_sample_interval) AS count FROM ${ANALYTICS_ENGINE_DATASET} ${where} AND blob4 != '' GROUP BY label ORDER BY count DESC LIMIT 8`,
        ),
        engineSql(
          token,
          accountId,
          `SELECT blob5 AS label, SUM(_sample_interval) AS count FROM ${ANALYTICS_ENGINE_DATASET} ${where} AND blob5 != '' GROUP BY label ORDER BY count DESC LIMIT 8`,
        ),
        engineSql(
          token,
          accountId,
          `SELECT blob6 AS label, SUM(_sample_interval) AS count FROM ${ANALYTICS_ENGINE_DATASET} ${where} GROUP BY label ORDER BY count DESC LIMIT 8`,
        ),
      ]);

    return {
      ok: true,
      source: "analytics-engine",
      views: number(totals[0]?.views),
      series: fillHours(
        hours
          .map((row) => ({ label: hourLabel(row.label), count: number(row.count) }))
          .filter((row) => row.label.length > 0),
      ),
      paths: rank(toRows(paths)),
      countries: rank(toRows(countries)),
      devices: rank(toRows(devices)),
      referrers: rank(toRows(referrers)),
      campaigns: rank(toRows(campaigns)),
      channels: rank(toRows(channels)),
      fetchedAt: new Date().toISOString(),
      note: "Bots are skipped and only HTML navigations are counted. Refreshing the same page counts again. Datapoints expire after 90 days.",
    };
  } catch (error) {
    return {
      ok: false,
      source: "analytics-engine",
      reason: "The dataset could not be queried.",
      detail: error instanceof Error ? error.message.slice(0, 200) : null,
    };
  }
}

type RumNode = {
  count?: number;
  dimensions?: {
    requestPath?: string;
    countryName?: string;
    deviceType?: string;
    referrerHost?: string;
    datetimeHour?: string;
  };
};

type RumData = {
  viewer?: {
    accounts?: {
      totals?: RumNode[];
      paths?: RumNode[];
      countries?: RumNode[];
      devices?: RumNode[];
    }[];
  };
};

type RumExtrasData = {
  viewer?: {
    accounts?: {
      hours?: RumNode[];
      referrers?: RumNode[];
    }[];
  };
};

async function readWebAnalytics(): Promise<SiteAnalytics> {
  const { token, accountId, siteTag } = await credentials();
  if (!siteTag) {
    return {
      ok: false,
      source: "web-analytics",
      reason: "No Web Analytics site tag is set.",
      detail:
        "Register the hostname under Web Analytics, then set CLOUDFLARE_WEB_ANALYTICS_TAG. The beacon on public pages reads the same variable.",
    };
  }
  if (!token || !accountId) {
    return {
      ok: false,
      source: "web-analytics",
      reason: "Reading RUM data needs a Cloudflare API token.",
      detail: "Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID as Worker secrets.",
    };
  }

  const end = new Date();
  const start = new Date(end.getTime() - WINDOW_HOURS * 60 * 60 * 1000);
  const variables = {
    accountTag: accountId,
    siteTag,
    start: start.toISOString(),
    end: end.toISOString(),
  };
  const filter = `{ siteTag: $siteTag, datetime_geq: $start, datetime_leq: $end }`;

  async function graphql<T>(query: string): Promise<{ data: T | null; error: string | null }> {
    try {
      const response = await fetch(`${API}/graphql`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables }),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      const payload = (await response.json().catch(() => null)) as
        | { data?: T; errors?: { message?: string }[] }
        | null;
      if (!response.ok || !payload || payload.errors?.length) {
        return {
          data: null,
          error:
            payload?.errors?.[0]?.message ?? `GraphQL returned HTTP ${response.status}.`,
        };
      }
      return { data: payload.data ?? null, error: null };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message.slice(0, 200) : "Request failed.",
      };
    }
  }

  // The core query stays on fields the RUM dataset has always exposed. The
  // extras run separately so a schema change cannot blank the whole panel.
  const [core, extras] = await Promise.all([
    graphql<RumData>(
      `query WebAnalytics($accountTag: String!, $siteTag: String!, $start: Time!, $end: Time!) {
        viewer {
          accounts(filter: { accountTag: $accountTag }) {
            totals: rumPageloadEventsAdaptiveGroups(limit: 1, filter: ${filter}) { count }
            paths: rumPageloadEventsAdaptiveGroups(limit: 8, orderBy: [count_DESC], filter: ${filter}) {
              count
              dimensions { requestPath }
            }
            countries: rumPageloadEventsAdaptiveGroups(limit: 8, orderBy: [count_DESC], filter: ${filter}) {
              count
              dimensions { countryName }
            }
            devices: rumPageloadEventsAdaptiveGroups(limit: 4, orderBy: [count_DESC], filter: ${filter}) {
              count
              dimensions { deviceType }
            }
          }
        }
      }`,
    ),
    graphql<RumExtrasData>(
      `query WebAnalyticsExtras($accountTag: String!, $siteTag: String!, $start: Time!, $end: Time!) {
        viewer {
          accounts(filter: { accountTag: $accountTag }) {
            hours: rumPageloadEventsAdaptiveGroups(limit: 24, orderBy: [datetimeHour_ASC], filter: ${filter}) {
              count
              dimensions { datetimeHour }
            }
            referrers: rumPageloadEventsAdaptiveGroups(limit: 8, orderBy: [count_DESC], filter: ${filter}) {
              count
              dimensions { referrerHost }
            }
          }
        }
      }`,
    ),
  ]);

  if (!core.data?.viewer?.accounts?.[0]) {
    return {
      ok: false,
      source: "web-analytics",
      reason: "The RUM dataset could not be read.",
      detail: core.error ?? "Check that the site tag belongs to this account.",
    };
  }

  const nodes = core.data.viewer.accounts[0];
  const extra = extras.data?.viewer?.accounts?.[0];

  return {
    ok: true,
    source: "web-analytics",
    views: number(nodes.totals?.[0]?.count),
    series: fillHours(
      (extra?.hours ?? [])
        .map((row) => ({
          label: hourLabel(row.dimensions?.datetimeHour),
          count: number(row.count),
        }))
        .filter((row) => row.label.length > 0),
    ),
    paths: rank(
      (nodes.paths ?? []).map((row) => ({
        label: row.dimensions?.requestPath || "/",
        count: number(row.count),
      })),
    ),
    countries: rank(
      (nodes.countries ?? []).map((row) => ({
        label: row.dimensions?.countryName || "Unknown",
        count: number(row.count),
      })),
    ),
    devices: rank(
      (nodes.devices ?? []).map((row) => ({
        label: row.dimensions?.deviceType || "unknown",
        count: number(row.count),
      })),
    ),
    referrers: rank(
      (extra?.referrers ?? []).map((row) => ({
        label: row.dimensions?.referrerHost || "direct",
        count: number(row.count),
      })),
    ),
    // RUM does not record query strings or UTM tags, so campaign attribution is
    // only available on the first-party source.
    campaigns: [],
    channels: [],
    fetchedAt: new Date().toISOString(),
    note: "Beacon data. Ad blockers hide some visits, and RUM does not record UTM tags, so the campaign and channel lists are empty on this source.",
  };
}

export async function readSiteAnalytics(source: AnalyticsSource): Promise<SiteAnalytics> {
  return source === "web-analytics" ? readWebAnalytics() : readEngine();
}
