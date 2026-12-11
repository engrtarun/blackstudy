import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  CacheHttpError,
  cachedFetchJson,
  getCacheStats,
  invalidateCache,
  resetCacheStats,
} from "../../src/lib/cache/cached-fetch";
import { cacheGet, cacheSet, MAX_ENTRIES, resetCacheStoreForTests } from "../../src/lib/cache/cache-store";
import { authGeneration } from "../../src/lib/cache/auth-gen";

const originalFetch = globalThis.fetch;

/** Per-test fetch stub; tests assign it to control network behaviour. */
let fetchStub: (url: string) => Promise<Response>;

function ok(payload: unknown) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function fail(status: number, payload: unknown) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

beforeEach(() => {
  resetCacheStoreForTests();
  resetCacheStats();
  fetchStub = () => Promise.reject(new Error("fetch stub not configured"));
  globalThis.fetch = (async (input: RequestInfo | URL) =>
    fetchStub(String(input))) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("cachedFetchJson", () => {
  test("miss goes to network, fresh hit skips it", async () => {
    let calls = 0;
    fetchStub = () => {
      calls += 1;
      return Promise.resolve(ok({ n: calls }));
    };

    const first = await cachedFetchJson<{ n: number }>("/api/t/1", { ttlMs: 60_000 });
    const second = await cachedFetchJson<{ n: number }>("/api/t/1", { ttlMs: 60_000 });

    expect(first.n).toBe(1);
    expect(second.n).toBe(1); // served from cache, not call 2
    expect(calls).toBe(1);
    const stats = getCacheStats();
    expect(stats.misses).toBe(1);
    expect(stats.hits).toBe(1);
  });

  test("stale entry serves instantly and revalidates in the background", async () => {
    let calls = 0;
    fetchStub = () => {
      calls += 1;
      return Promise.resolve(ok({ n: calls }));
    };

    await cachedFetchJson<{ n: number }>("/api/t/2", { ttlMs: 10, staleMs: 60_000 });
    await sleep(25); // past fresh, inside stale window

    const stale = await cachedFetchJson<{ n: number }>("/api/t/2", {
      ttlMs: 60_000,
      staleMs: 60_000,
    });
    expect(stale.n).toBe(1); // old copy, served without waiting on the network
    expect(calls).toBe(2); // background revalidate already kicked off

    await sleep(20); // background revalidate lands
    expect(calls).toBe(2); // exactly one refresh, not one per caller
    const fresh = await cachedFetchJson<{ n: number }>("/api/t/2", {
      ttlMs: 60_000,
      staleMs: 60_000,
    });
    expect(fresh.n).toBe(2); // refreshed copy is now the fresh one
    expect(getCacheStats().staleHits).toBe(1);
    expect(getCacheStats().hits).toBe(1);
  });

  test("HTTP errors throw CacheHttpError and are never cached", async () => {
    let calls = 0;
    fetchStub = () => {
      calls += 1;
      return Promise.resolve(fail(500, { error: "boom" }));
    };

    const err = await cachedFetchJson("/api/t/3").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(CacheHttpError);
    expect((err as CacheHttpError).message).toBe("boom");
    expect((err as CacheHttpError).status).toBe(500);

    // Second attempt must hit the network again (nothing was cached).
    await cachedFetchJson("/api/t/3").catch(() => undefined);
    expect(calls).toBe(2);
    expect(getCacheStats().errors).toBe(2);
  });

  test("HTTP error without a message uses fallbackError", async () => {
    fetchStub = () => Promise.resolve(fail(503, {}));
    const err = await cachedFetchJson("/api/t/4", {
      fallbackError: "Image search failed. Try again.",
    }).catch((e: unknown) => e);
    expect((err as CacheHttpError).message).toBe("Image search failed. Try again.");
  });

  test("network failure past the stale window serves the expired copy", async () => {
    let calls = 0;
    fetchStub = () => {
      calls += 1;
      if (calls === 1) return Promise.resolve(ok({ n: 1 }));
      return Promise.reject(new TypeError("offline"));
    };

    await cachedFetchJson<{ n: number }>("/api/t/5", { ttlMs: 10, staleMs: 15 });
    await sleep(40); // fully expired

    const served = await cachedFetchJson<{ n: number }>("/api/t/5", {
      ttlMs: 10,
      staleMs: 15,
    });
    expect(served.n).toBe(1);
    expect(getCacheStats().offlineServes).toBe(1);
  });

  test("network failure with no cache rethrows", async () => {
    fetchStub = () => Promise.reject(new TypeError("offline"));
    const err = await cachedFetchJson("/api/t/6").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TypeError);
  });

  test("concurrent identical calls share one network request", async () => {
    let calls = 0;
    fetchStub = async () => {
      calls += 1;
      await sleep(20);
      return ok({ n: calls });
    };

    const [a, b] = await Promise.all([
      cachedFetchJson<{ n: number }>("/api/t/7", { ttlMs: 60_000 }),
      cachedFetchJson<{ n: number }>("/api/t/7", { ttlMs: 60_000 }),
    ]);
    expect(calls).toBe(1);
    expect(a).toEqual(b);
  });

  test("varyKey isolates entries per session generation", async () => {
    let calls = 0;
    fetchStub = () => {
      calls += 1;
      return Promise.resolve(ok({ n: calls }));
    };

    await cachedFetchJson<{ n: number }>("/api/t/8", { varyKey: "gen1" });
    await cachedFetchJson<{ n: number }>("/api/t/8", { varyKey: "gen2" });
    expect(calls).toBe(2);

    // Each generation then hits its own cached copy.
    await cachedFetchJson<{ n: number }>("/api/t/8", { varyKey: "gen1" });
    await cachedFetchJson<{ n: number }>("/api/t/8", { varyKey: "gen2" });
    expect(calls).toBe(2);
  });

  test("invalidateCache drops only the matching prefix", async () => {
    let calls = 0;
    fetchStub = () => {
      calls += 1;
      return Promise.resolve(ok({ n: calls }));
    };

    await cachedFetchJson<{ n: number }>("/api/search?q=a", { ttlMs: 60_000 });
    await cachedFetchJson<{ n: number }>("/api/other", { ttlMs: 60_000 });
    expect(calls).toBe(2);

    await invalidateCache("/api/search");
    await cachedFetchJson<{ n: number }>("/api/search?q=a", { ttlMs: 60_000 });
    await cachedFetchJson<{ n: number }>("/api/other", { ttlMs: 60_000 });
    expect(calls).toBe(3); // search re-fetched, other still cached
  });

  test("fresh:true bypasses the read and rewrites the entry", async () => {
    let calls = 0;
    fetchStub = () => {
      calls += 1;
      return Promise.resolve(ok({ n: calls }));
    };

    await cachedFetchJson<{ n: number }>("/api/t/9", { ttlMs: 60_000 });
    const refreshed = await cachedFetchJson<{ n: number }>("/api/t/9", {
      ttlMs: 60_000,
      fresh: true,
    });
    expect(refreshed.n).toBe(2);
    expect(calls).toBe(2);

    const after = await cachedFetchJson<{ n: number }>("/api/t/9", { ttlMs: 60_000 });
    expect(after.n).toBe(2); // rewritten copy is what a normal read sees
    expect(calls).toBe(2);
  });

  test("foreground abort propagates and does not poison the cache", async () => {
    const controller = new AbortController();
    let markStarted: () => void = () => undefined;
    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });
    fetchStub = () => {
      markStarted();
      return new Promise<Response>((_resolve, reject) => {
        if (controller.signal.aborted) {
          reject(new DOMException("aborted", "AbortError"));
          return;
        }
        controller.signal.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        );
      });
    };

    const pending = cachedFetchJson("/api/t/10", {
      ttlMs: 60_000,
      signal: controller.signal,
    });
    await started; // abort only once the request is truly in flight
    controller.abort();
    const err = await pending.catch((e: unknown) => e);
    expect((err as DOMException).name).toBe("AbortError");

    // The aborted attempt must not leave a cache entry behind.
    expect(await cacheGet("fetch:/api/t/10")).toBeNull();
  });
});

describe("cache store", () => {
  test("evicts the oldest entries beyond the cap", async () => {
    const now = Date.now();
    for (let i = 0; i < MAX_ENTRIES + 1; i += 1) {
      await cacheSet({
        key: `k${i}`,
        value: i,
        storedAt: now + i,
        expiresAt: now + 60_000,
        staleUntil: now + 60_000,
      });
    }
    expect(await cacheGet("k0")).toBeNull(); // oldest evicted
    expect(await cacheGet(`k${MAX_ENTRIES}`)).not.toBeNull();
    expect(await cacheGet(`k${MAX_ENTRIES - 1}`)).not.toBeNull();
  });
});

describe("authGeneration", () => {
  test("is empty outside the browser (SSR-safe)", () => {
    expect(authGeneration()).toBe("");
  });
});
