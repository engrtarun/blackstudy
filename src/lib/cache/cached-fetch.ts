/**
 * Stale-while-revalidate JSON fetch cache backed by IndexedDB.
 *
 * Why this exists: every client `fetch("/api/...")` is a Cloudflare Worker
 * invocation plus D1 reads. Repeat traffic (re-typed search terms, the pill
 * and the dialog asking for the same query, `/api/auth/me` on every
 * navigation) is served from the browser instead, which is where the
 * request/token savings come from.
 *
 * Semantics per read:
 *  - fresh  (now < expiresAt): served from cache, zero network.
 *  - stale  (expiresAt <= now < staleUntil): served instantly, a background
 *    revalidate refreshes the entry (deduped across concurrent callers).
 *  - miss / expired: network. HTTP errors are never cached. A network
 *    failure falls back to any cached copy, so a flaky connection still
 *    shows results.
 *
 * Only same-origin GET JSON endpoints belong here. Never cache responses
 * that carry secrets or that must be live (payments, CSRF-bearing calls).
 */

import { cacheDeletePrefix, cacheGet, cacheSet, type CacheEntry } from "./cache-store";

/** HTTP response error with the status preserved for call-site branching. */
export class CacheHttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "CacheHttpError";
    this.status = status;
  }
}

export type CachedFetchOptions = {
  /** Fresh window in ms (default 60 s). */
  ttlMs?: number;
  /** Total usable window in ms (default 10x ttl). Clamped to >= ttl. */
  staleMs?: number;
  /** Extra key segment for responses that vary by browser state, e.g.
   * `authGeneration()` so login/logout can never serve another session. */
  varyKey?: string;
  /** Skip the cache read and rewrite the entry on success (post-mutation
   * refreshes). */
  fresh?: boolean;
  /** Aborts the foreground network call only; background revalidations are
   * never aborted so the cache still converges after a component unmounts. */
  signal?: AbortSignal;
  /** Message used when a non-2xx response carries no `error` field. */
  fallbackError?: string;
};

export type CacheStats = {
  /** Served fully from cache (fresh). */
  hits: number;
  /** Served from cache while revalidating in the background. */
  staleHits: number;
  /** Foreground network calls attempted. */
  misses: number;
  /** Network calls completed (including background revalidations). */
  network: number;
  /** Network failures served from an expired cache copy. */
  offlineServes: number;
  /** HTTP or network errors surfaced to the caller. */
  errors: number;
};

const stats: CacheStats = {
  hits: 0,
  staleHits: 0,
  misses: 0,
  network: 0,
  offlineServes: 0,
  errors: 0,
};

export function getCacheStats(): CacheStats {
  return { ...stats };
}

export function resetCacheStats() {
  (Object.keys(stats) as (keyof CacheStats)[]).forEach((k) => {
    stats[k] = 0;
  });
}

/** Cache key -> shared in-flight request, so N callers cause 1 network call. */
const inflight = new Map<string, Promise<unknown>>();

function cacheKey(url: string, varyKey?: string) {
  return `fetch:${url}${varyKey ? `|${varyKey}` : ""}`;
}

async function networkJson<T>(url: string, options: CachedFetchOptions): Promise<T> {
  stats.network += 1;
  const res = await fetch(url, {
    cache: "no-store",
    signal: options.signal,
    headers: { accept: "application/json" },
  });
  const payload: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    stats.errors += 1;
    const message =
      payload !== null &&
      typeof payload === "object" &&
      "error" in payload &&
      typeof (payload as { error: unknown }).error === "string"
        ? (payload as { error: string }).error
        : (options.fallbackError ?? `Request failed (${res.status})`);
    throw new CacheHttpError(message, res.status);
  }
  return payload as T;
}

function writeCache(key: string, value: unknown, ttlMs: number, staleMs: number) {
  const now = Date.now();
  const entry: CacheEntry = {
    key,
    value,
    storedAt: now,
    expiresAt: now + ttlMs,
    staleUntil: now + staleMs,
  };
  void cacheSet(entry);
}

/**
 * Network + cache write, shared per key. The shared promise keeps a
 * rejection handler attached (so an abandoned request never becomes an
 * unhandled rejection) while still rejecting for every sharer awaiting it.
 */
function startNetwork<T>(
  key: string,
  url: string,
  options: CachedFetchOptions,
  ttlMs: number,
  staleMs: number,
): Promise<T> {
  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;
  const promise = (async () => {
    const data = await networkJson<T>(url, options);
    writeCache(key, data, ttlMs, staleMs);
    return data;
  })();
  inflight.set(key, promise);
  void promise
    .catch(() => undefined)
    .finally(() => {
      if (inflight.get(key) === promise) inflight.delete(key);
    });
  return promise;
}

/**
 * `fetch` + JSON parse with IndexedDB caching. Drop-in for
 * `fetch(url).then(r => r.json())` on cacheable GET endpoints; throws
 * `CacheHttpError` on non-2xx responses (nothing is cached then).
 */
export async function cachedFetchJson<T>(
  url: string,
  options: CachedFetchOptions = {},
): Promise<T> {
  const ttlMs = options.ttlMs ?? 60_000;
  const staleMs = Math.max(options.staleMs ?? ttlMs * 10, ttlMs);
  const key = cacheKey(url, options.varyKey);
  const effective = { ...options, ttlMs, staleMs };

  if (!options.fresh) {
    const entry = await cacheGet(key);
    const now = Date.now();
    if (entry && now < entry.expiresAt) {
      stats.hits += 1;
      return entry.value as T;
    }
    if (entry && now < entry.staleUntil) {
      stats.staleHits += 1;
      // Background refresh: no signal, errors are swallowed inside.
      void startNetwork<T>(key, url, { ...effective, signal: undefined }, ttlMs, staleMs);
      return entry.value as T;
    }

    // Miss (or expired past the stale window): foreground network with the
    // expired copy retained as an offline fallback.
    stats.misses += 1;
    try {
      return await startNetwork<T>(key, url, effective, ttlMs, staleMs);
    } catch (err) {
      if (
        entry &&
        !(err instanceof CacheHttpError) &&
        !(err instanceof DOMException && err.name === "AbortError")
      ) {
        // Network-level failure (offline, DNS): serve the stale copy rather
        // than showing nothing.
        stats.offlineServes += 1;
        return entry.value as T;
      }
      throw err;
    }
  }

  // Forced refresh: bypass the read, share an in-flight request if one is
  // already running for this key, and rewrite the entry on success.
  stats.misses += 1;
  return startNetwork<T>(key, url, effective, ttlMs, staleMs);
}

/**
 * Drop every cached response whose key starts with `prefix` (after the
 * `fetch:` namespace). Call after a mutation that changes what an endpoint
 * would return, e.g. `invalidateCache("/api/search")`.
 */
export async function invalidateCache(prefix: string) {
  await cacheDeletePrefix(`fetch:${prefix}`);
}
