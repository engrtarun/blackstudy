import "server-only";
import { getEnv } from "@/db";

/**
 * Read-only Cloudflare control-plane client for /admin/ops.
 *
 * The admin page must stay useful without a token, so every call degrades to a
 * typed error instead of throwing. The token is read from the Worker secret at
 * request time and never leaves this module.
 */

export type CloudflareError = { service: string; message: string };

export type CloudflareDeployment = {
  id: string;
  shortId: string;
  environment: string;
  url: string;
  createdOn: string;
  status: string;
  branch: string | null;
};

export type CloudflarePagesProject = {
  name: string;
  subdomain: string;
  domains: string[];
  latestDeployment: CloudflareDeployment | null;
};

export type CloudflareWorker = {
  id: string;
  modifiedOn: string;
  usageModel: string | null;
  handlers: string[];
};

export type CloudflareD1Database = {
  uuid: string;
  name: string;
  version: string | null;
  numTables: number;
  fileSize: number;
  createdAt: string;
};

export type CloudflareR2Bucket = {
  name: string;
  creationDate: string | null;
  location: string | null;
  storageClass: string | null;
};

export type CloudflareKvNamespace = {
  id: string;
  title: string;
};

export type CloudflareWorkerStats = {
  scriptName: string;
  requests: number;
  errors: number;
  cpuP50: number | null;
  cpuP99: number | null;
};

export type CloudflareTraffic = {
  source: "zone";
  requests: number;
  visits: number;
  bytes: number;
  errorRate: number;
  cacheHitRatio: number | null;
  topPaths: { label: string; count: number }[];
  countries: { label: string; count: number }[];
  devices: { label: string; count: number }[];
  statuses: { label: string; count: number }[];
};

export type CloudflareSnapshot = {
  configured: boolean;
  accountConfigured: boolean;
  zoneConfigured: boolean;
  pagesProject: string;
  account: { id: string; name: string } | null;
  zone: { id: string; name: string; status: string } | null;
  pages: CloudflarePagesProject[];
  deployments: CloudflareDeployment[];
  workers: CloudflareWorker[];
  d1: CloudflareD1Database[];
  r2: CloudflareR2Bucket[];
  kv: CloudflareKvNamespace[];
  workerStats: CloudflareWorkerStats[];
  traffic: CloudflareTraffic | null;
  errors: CloudflareError[];
  fetchedAt: string;
};

type CfEnvelope<T> = {
  success?: boolean;
  result?: T;
  errors?: { message?: string }[];
};

const API = "https://api.cloudflare.com/client/v4";

export type CloudflareActionResult = { ok: boolean; message: string };

type CloudflareCredentials = {
  token: string;
  accountId: string;
  zoneId: string;
  pagesProject: string;
};

async function credentials(): Promise<CloudflareCredentials> {
  const env = await getEnv();
  return {
    token: env.CLOUDFLARE_API_TOKEN?.trim() || "",
    accountId: env.CLOUDFLARE_ACCOUNT_ID?.trim() || "",
    zoneId: env.CLOUDFLARE_ZONE_ID?.trim() || "",
    pagesProject: env.CLOUDFLARE_PAGES_PROJECT?.trim() || "blackstudy",
  };
}

async function cfWrite(
  token: string,
  path: string,
  body?: Record<string, unknown>,
  method: "POST" | "DELETE" = "POST",
): Promise<CloudflareActionResult> {
  try {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const payload = (await response.json()) as CfEnvelope<unknown>;
    if (!response.ok || payload.success === false) {
      return {
        ok: false,
        message: payload.errors?.[0]?.message ?? `Cloudflare returned HTTP ${response.status}.`,
      };
    }
    return { ok: true, message: "Cloudflare accepted the request." };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

/** Confirm the configured token is live before showing write buttons. */
export async function verifyCloudflareToken(): Promise<CloudflareActionResult> {
  const { token } = await credentials();
  if (!token) return { ok: false, message: "Set CLOUDFLARE_API_TOKEN first." };
  try {
    const response = await fetch(`${API}/user/tokens/verify`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    const payload = (await response.json()) as CfEnvelope<{ status?: string }>;
    if (!response.ok || payload.success === false) {
      return {
        ok: false,
        message: payload.errors?.[0]?.message ?? `Token check failed (HTTP ${response.status}).`,
      };
    }
    return {
      ok: payload.result?.status === "active",
      message:
        payload.result?.status === "active"
          ? "Token is active."
          : `Token status: ${payload.result?.status ?? "unknown"}.`,
    };
  } catch (error) {
    return { ok: false, message: messageOf(error) };
  }
}

/** Purge the whole zone cache. Scope: Cache Purge:Purge on the zone. */
export async function purgeCloudflareCache(): Promise<CloudflareActionResult> {
  const { token, zoneId } = await credentials();
  if (!token || !zoneId) {
    return { ok: false, message: "Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ZONE_ID first." };
  }
  const result = await cfWrite(
    token,
    `/zones/${encodeURIComponent(zoneId)}/purge_cache`,
    { purge_everything: true },
  );
  return result.ok ? { ok: true, message: "Zone cache purged." } : result;
}

/** Retry Cloudflare Pages' latest build without pushing a new commit. */
export async function retryPagesDeployment(
  deploymentId: string,
): Promise<CloudflareActionResult> {
  const { token, accountId, pagesProject } = await credentials();
  if (!token || !accountId) {
    return { ok: false, message: "Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID first." };
  }
  if (!/^[a-z0-9-]{8,64}$/i.test(deploymentId)) {
    return { ok: false, message: "That deployment id is not valid." };
  }
  return cfWrite(
    token,
    `/accounts/${encodeURIComponent(accountId)}/pages/projects/${encodeURIComponent(
      pagesProject,
    )}/deployments/${encodeURIComponent(deploymentId)}/retries`,
  );
}

/** Roll production back to a previous Pages deployment. */
export async function rollbackPagesDeployment(
  deploymentId: string,
): Promise<CloudflareActionResult> {
  const { token, accountId, pagesProject } = await credentials();
  if (!token || !accountId) {
    return { ok: false, message: "Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID first." };
  }
  if (!/^[a-z0-9-]{8,64}$/i.test(deploymentId)) {
    return { ok: false, message: "That deployment id is not valid." };
  }
  return cfWrite(
    token,
    `/accounts/${encodeURIComponent(accountId)}/pages/projects/${encodeURIComponent(
      pagesProject,
    )}/deployments/${encodeURIComponent(deploymentId)}/rollback`,
  );
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Cloudflare request failed.";
}

async function cfGet<T>(
  token: string,
  path: string,
  service: string,
  errors: CloudflareError[],
): Promise<T | null> {
  try {
    const response = await fetch(`${API}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    const body = (await response.json()) as CfEnvelope<T>;
    if (!response.ok || body.success === false) {
      errors.push({
        service,
        message: body.errors?.[0]?.message ?? `HTTP ${response.status}`,
      });
      return null;
    }
    return (body.result ?? null) as T | null;
  } catch (error) {
    errors.push({ service, message: messageOf(error) });
    return null;
  }
}

type GraphqlResponse<T> = {
  data?: T;
  errors?: { message?: string }[];
};

async function cfGraphql<T>(
  token: string,
  query: string,
  variables: Record<string, unknown>,
  service: string,
  errors: CloudflareError[],
): Promise<T | null> {
  try {
    const response = await fetch(`${API}/graphql`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await response.json()) as GraphqlResponse<T>;
    if (!response.ok || body.errors?.length) {
      errors.push({
        service,
        message: body.errors?.[0]?.message ?? `HTTP ${response.status}`,
      });
      return null;
    }
    return body.data ?? null;
  } catch (error) {
    errors.push({ service, message: messageOf(error) });
    return null;
  }
}

function number(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function nullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function string(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function normalizeDeployment(raw: Record<string, unknown>): CloudflareDeployment {
  const stage = (raw.latest_stage ?? {}) as Record<string, unknown>;
  const trigger = (raw.deployment_trigger ?? {}) as Record<string, unknown>;
  const metadata = (trigger.metadata ?? {}) as Record<string, unknown>;
  return {
    id: string(raw.id),
    shortId: string(raw.short_id),
    environment: string(raw.environment) || "production",
    url: string(raw.url),
    createdOn: string(raw.created_on),
    status: string(stage.status) || "unknown",
    branch: typeof metadata.branch === "string" ? metadata.branch : null,
  };
}

function top(
  rows: { label: string; count: number }[],
  limit = 8,
): { label: string; count: number }[] {
  return rows
    .filter((row) => row.label.length > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

type ZoneAnalyticsNode = {
  count?: number;
  sum?: { visits?: number; edgeResponseBytes?: number };
  dimensions?: {
    clientCountryName?: string;
    clientDeviceType?: string;
    edgeResponseStatus?: number;
    requestPath?: string;
    cacheStatus?: string;
  };
};

type ZoneAnalyticsData = {
  viewer?: {
    zones?: {
      totals?: ZoneAnalyticsNode[];
      paths?: ZoneAnalyticsNode[];
      countries?: ZoneAnalyticsNode[];
      devices?: ZoneAnalyticsNode[];
      statuses?: ZoneAnalyticsNode[];
      cache?: ZoneAnalyticsNode[];
    }[];
  };
};

type WorkerAnalyticsData = {
  viewer?: {
    accounts?: {
      workersInvocationsAdaptive?: {
        sum?: { requests?: number; errors?: number; subrequests?: number };
        dimensions?: { scriptName?: string; status?: string };
        quantiles?: { cpuTimeP50?: number; cpuTimeP99?: number };
      }[];
    }[];
  };
};

export async function getCloudflareSnapshot(): Promise<CloudflareSnapshot> {
  const env = await getEnv();
  const token = env.CLOUDFLARE_API_TOKEN?.trim() || "";
  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim() || "";
  const zoneId = env.CLOUDFLARE_ZONE_ID?.trim() || "";
  const pagesProject = env.CLOUDFLARE_PAGES_PROJECT?.trim() || "blackstudy";
  const errors: CloudflareError[] = [];

  const base: CloudflareSnapshot = {
    configured: Boolean(token && accountId),
    accountConfigured: Boolean(accountId),
    zoneConfigured: Boolean(zoneId),
    pagesProject,
    account: null,
    zone: null,
    pages: [],
    deployments: [],
    workers: [],
    d1: [],
    r2: [],
    kv: [],
    workerStats: [],
    traffic: null,
    errors,
    fetchedAt: new Date().toISOString(),
  };

  if (!token || !accountId) {
    return base;
  }

  const end = new Date();
  const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);

  const [account, pages, deployments, workers, d1, r2, kv, workerStats, zone] =
    await Promise.all([
      cfGet<{ id: string; name: string }>(
        token,
        `/accounts/${encodeURIComponent(accountId)}`,
        "account",
        errors,
      ),
      cfGet<
        {
          name?: string;
          subdomain?: string;
          domains?: string[];
          latest_deployment?: Record<string, unknown>;
        }[]
      >(
        token,
        `/accounts/${encodeURIComponent(accountId)}/pages/projects?per_page=50`,
        "pages",
        errors,
      ),
      cfGet<Record<string, unknown>[]>(
        token,
        `/accounts/${encodeURIComponent(accountId)}/pages/projects/${encodeURIComponent(
          pagesProject,
        )}/deployments?per_page=10`,
        "pages.deployments",
        errors,
      ),
      cfGet<
        {
          id?: string;
          modified_on?: string;
          usage_model?: string;
          handlers?: string[];
        }[]
      >(
        token,
        `/accounts/${encodeURIComponent(accountId)}/workers/scripts`,
        "workers",
        errors,
      ),
      cfGet<
        {
          uuid?: string;
          name?: string;
          version?: string;
          num_tables?: number;
          file_size?: number;
          created_at?: string;
        }[]
      >(
        token,
        `/accounts/${encodeURIComponent(accountId)}/d1/database`,
        "d1",
        errors,
      ),
      cfGet<{
        buckets?: {
          name?: string;
          creation_date?: string;
          location?: string;
          storage_class?: string;
        }[];
      }>(
        token,
        `/accounts/${encodeURIComponent(accountId)}/r2/buckets`,
        "r2",
        errors,
      ),
      cfGet<{ id?: string; title?: string }[]>(
        token,
        `/accounts/${encodeURIComponent(accountId)}/storage/kv/namespaces?per_page=100`,
        "kv",
        errors,
      ),
      cfGraphql<WorkerAnalyticsData>(
        token,
        `query WorkerUsage($accountTag: String!, $start: Time!, $end: Time!) {
          viewer {
            accounts(filter: { accountTag: $accountTag }) {
              workersInvocationsAdaptive(
                limit: 10000
                filter: { datetime_geq: $start, datetime_leq: $end }
              ) {
                sum { requests errors subrequests }
                dimensions { scriptName status }
                quantiles { cpuTimeP50 cpuTimeP99 }
              }
            }
          }
        }`,
        {
          accountTag: accountId,
          start: start.toISOString(),
          end: end.toISOString(),
        },
        "workers.analytics",
        errors,
      ),
      zoneId
        ? cfGet<{ id: string; name: string; status: string }>(
            token,
            `/zones/${encodeURIComponent(zoneId)}`,
            "zone",
            errors,
          )
        : Promise.resolve(null),
    ]);

  if (account) base.account = { id: account.id, name: account.name };
  if (zone) base.zone = { id: zone.id, name: zone.name, status: zone.status };

  base.pages = (pages ?? []).map((project) => {
    const latest = project.latest_deployment
      ? normalizeDeployment(project.latest_deployment)
      : null;
    return {
      name: string(project.name),
      subdomain: string(project.subdomain),
      domains: Array.isArray(project.domains) ? project.domains.filter(Boolean) : [],
      latestDeployment: latest,
    };
  });

  base.deployments = (deployments ?? []).map((row) =>
    normalizeDeployment(row as Record<string, unknown>),
  );

  base.workers = (workers ?? []).map((worker) => ({
    id: string(worker.id),
    modifiedOn: string(worker.modified_on),
    usageModel: worker.usage_model ?? null,
    handlers: Array.isArray(worker.handlers) ? worker.handlers : [],
  }));

  base.d1 = (d1 ?? []).map((database) => ({
    uuid: string(database.uuid),
    name: string(database.name),
    version: database.version ?? null,
    numTables: number(database.num_tables),
    fileSize: number(database.file_size),
    createdAt: string(database.created_at),
  }));

  base.r2 = (r2?.buckets ?? []).map((bucket) => ({
    name: string(bucket.name),
    creationDate: bucket.creation_date ?? null,
    location: bucket.location ?? null,
    storageClass: bucket.storage_class ?? null,
  }));

  base.kv = (kv ?? []).map((namespace) => ({
    id: string(namespace.id),
    title: string(namespace.title),
  }));

  const workerRows = workerStats?.viewer?.accounts?.[0]?.workersInvocationsAdaptive ?? [];
  const byScript = new Map<string, CloudflareWorkerStats>();
  for (const row of workerRows) {
    const scriptName = row.dimensions?.scriptName ?? "unknown";
    const current = byScript.get(scriptName) ?? {
      scriptName,
      requests: 0,
      errors: 0,
      cpuP50: null,
      cpuP99: null,
    };
    current.requests += number(row.sum?.requests);
    current.errors += number(row.sum?.errors);
    current.cpuP50 = current.cpuP50 ?? nullableNumber(row.quantiles?.cpuTimeP50);
    current.cpuP99 = current.cpuP99 ?? nullableNumber(row.quantiles?.cpuTimeP99);
    byScript.set(scriptName, current);
  }
  base.workerStats = [...byScript.values()].sort((a, b) => b.requests - a.requests);

  if (token && zoneId) {
    const zoneData = await cfGraphql<ZoneAnalyticsData>(
      token,
      `query ZoneTraffic($zoneTag: String!, $start: Time!, $end: Time!) {
        viewer {
          zones(filter: { zoneTag: $zoneTag }) {
            totals: httpRequestsAdaptiveGroups(
              limit: 1
              filter: { datetime_geq: $start, datetime_leq: $end, requestSource: "eyeball" }
            ) {
              count
              sum { visits edgeResponseBytes }
            }
            paths: httpRequestsAdaptiveGroups(
              limit: 100
              filter: { datetime_geq: $start, datetime_leq: $end, requestSource: "eyeball" }
            ) {
              count
              dimensions { requestPath }
            }
            countries: httpRequestsAdaptiveGroups(
              limit: 100
              filter: { datetime_geq: $start, datetime_leq: $end, requestSource: "eyeball" }
            ) {
              count
              dimensions { clientCountryName }
            }
            devices: httpRequestsAdaptiveGroups(
              limit: 20
              filter: { datetime_geq: $start, datetime_leq: $end, requestSource: "eyeball" }
            ) {
              count
              dimensions { clientDeviceType }
            }
            statuses: httpRequestsAdaptiveGroups(
              limit: 50
              filter: { datetime_geq: $start, datetime_leq: $end, requestSource: "eyeball" }
            ) {
              count
              dimensions { edgeResponseStatus }
            }
            cache: httpRequestsAdaptiveGroups(
              limit: 20
              filter: { datetime_geq: $start, datetime_leq: $end, requestSource: "eyeball" }
            ) {
              count
              dimensions { cacheStatus }
            }
          }
        }
      }`,
      {
        zoneTag: zoneId,
        start: start.toISOString(),
        end: end.toISOString(),
      },
      "zone.analytics",
      errors,
    );

    const nodes = zoneData?.viewer?.zones?.[0];
    if (nodes) {
      const totals = nodes.totals ?? [];
      const requests = totals.reduce((sum, row) => sum + number(row.count), 0);
      const visits = totals.reduce((sum, row) => sum + number(row.sum?.visits), 0);
      const bytes = totals.reduce((sum, row) => sum + number(row.sum?.edgeResponseBytes), 0);
      const statuses = (nodes.statuses ?? []).map((row) => ({
        label: String(row.dimensions?.edgeResponseStatus ?? "unknown"),
        count: number(row.count),
      }));
      const serverErrors = statuses
        .filter((row) => Number(row.label) >= 500)
        .reduce((sum, row) => sum + row.count, 0);
      const cache = nodes.cache ?? [];
      const cacheTotal = cache.reduce((sum, row) => sum + number(row.count), 0);
      const cacheHits = cache
        .filter((row) => /hit/i.test(row.dimensions?.cacheStatus ?? ""))
        .reduce((sum, row) => sum + number(row.count), 0);

      base.traffic = {
        source: "zone",
        requests,
        visits,
        bytes,
        errorRate: requests > 0 ? serverErrors / requests : 0,
        cacheHitRatio: cacheTotal > 0 ? cacheHits / cacheTotal : null,
        topPaths: top(
          (nodes.paths ?? []).map((row) => ({
            label: string(row.dimensions?.requestPath) || "/",
            count: number(row.count),
          })),
        ),
        countries: top(
          (nodes.countries ?? []).map((row) => ({
            label: string(row.dimensions?.clientCountryName) || "Unknown",
            count: number(row.count),
          })),
        ),
        devices: top(
          (nodes.devices ?? []).map((row) => ({
            label: string(row.dimensions?.clientDeviceType) || "unknown",
            count: number(row.count),
          })),
          4,
        ),
        statuses: top(statuses, 6),
      };
    }
  }

  return base;
}
