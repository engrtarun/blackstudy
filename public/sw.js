/**
 * BlackStudy service worker — the browser half of the hybrid cache
 * architecture (docs/design.md, "Hybrid cache architecture").
 *
 * Why it exists: every document navigation and every App Router RSC fetch
 * that reaches Cloudflare costs one Pages-proxy Worker request plus one
 * main-Worker request against the Workers Free quota (100,000/day), and
 * both responses are `no-store`, so the browser HTTP cache never helps.
 * Hashed `/_next/static` assets are immutable (the browser already keeps
 * them) but each *first* fetch per build still crosses the Pages proxy,
 * which bills a Worker request. This worker serves repeat navigations,
 * RSC payloads and hashed assets from the browser so those requests are
 * never sent.
 *
 * Storage split (deliberate, see design doc):
 *  - IndexedDB (`blackstudy-cache` -> `pages` store, shared with the
 *    page's API cache in src/lib/cache/): everything that can go stale or
 *    belongs to a session — documents and RSC payloads. One database, one
 *    TTL model, one invalidation spine (`bs_auth_gen` + the
 *    `blackstudy:auth-changed` message + successful mutations), the same
 *    fail-soft discipline as the API layer.
 *  - Cache API (`bs-assets-v1`): byte-identical repeat views —
 *    `/_next/static/*` content-hashed assets (cache-first, they can never
 *    change under their URL) and non-hashed public files such as avatars
 *    and subject covers (stale-while-revalidate: the origin serves them
 *    `max-age=0, must-revalidate`, so without this layer every view pays a
 *    conditional GET that still executes a billed Pages Function).
 *
 * Contract:
 *  - Fail-open everywhere: a broken cache degrades to the network, never
 *    to an error the page can see.
 *  - Same-origin GET only. `/api/`, `/admin`, Range requests,
 *    `cache: "no-store" | "reload"` requests and URLs with credential-ish
 *    query params pass straight through (the app's IndexedDB layer owns
 *    `/api` JSON; the browser owns explicit reloads).
 *  - Entries are keyed by URL (cache-busters `_rsc`/`dpl` stripped, params
 *    sorted) + a hash of the Next router request headers + the current
 *    `bs_auth_gen` value, so one session can never be served to another
 *    even if the `auth-changed` message is missed. Reads use the Cookie
 *    Store API when available (always current) and fall back to the gen
 *    the page posts on load.
 *  - Fresh within 60 s (zero network), stale up to 5 min (served
 *    instantly + background revalidate, deduped per key), expired serves
 *    only as an offline fallback. Cached entries die after 7 days.
 *  - Any successful same-origin mutation drops documents and RSC so the
 *    next navigation re-renders on the server. `auth-changed` drops them
 *    too (and the page re-posts the auth generation).
 *
 * Not cached on purpose: server HTML says `no-store`, but this worker
 * overrides that for documents/RSC only under the identity + TTL +
 * invalidation contract above. Responses whose `Vary` includes `*` or
 * `cookie`, non-200s, and redirects are never stored.
 */

const VERSION = "v1";
const ASSET_CACHE = `bs-assets-${VERSION}`;

/** IDB schema — must stay in sync with src/lib/cache/cache-store.ts. */
const DB_NAME = "blackstudy-cache";
const DB_VERSION = 2;
const PAGES_STORE = "pages";

/** Cap on stored documents/RSC; prune trims to PRUNE_TO when hit. */
const PAGE_CAP = 240;
const PAGE_PRUNE_TO = 180;
/** Hard life for any stored entry (offline fallback window). */
const PAGE_LIFE_MS = 7 * 24 * 60 * 60 * 1000;
/** Fresh window: zero network. Stale window: instant serve + revalidate. */
const DOC_FRESH_MS = 60 * 1000;
const DOC_STALE_MS = 5 * 60 * 1000;
/**
 * Fresh window for non-hashed public files (avatars, subject covers, exam
 * previews). The origin serves them `max-age=0, must-revalidate`, so the
 * browser revalidates on every view and each conditional GET still executes
 * the billed Pages Function. Ten minutes bounds both the request burn and
 * how long a replaced file can look stale; changes appear on the first view
 * after the window via a background revalidate.
 */
const STATIC_FRESH_MS = 10 * 60 * 1000;
/** Non-hashed static files outside /_next/static, by extension. */
const STATIC_FILE_RE =
  /\.(?:jpg|jpeg|png|gif|webp|avif|svg|ico|woff2?|ttf|otf|mp4|webm|mp3|wav|txt|xml)$/i;

const AUTH_GEN_COOKIE = "bs_auth_gen";
const ROUTER_HEADERS = [
  "rsc",
  "next-router-state-tree",
  "next-router-prefetch",
  "next-router-segment-prefetch",
];
/** Query params that are pure cache busters, never content. */
const BUSTER_PARAMS = ["_rsc", "dpl"];
/** URLs that must never be stored even briefly (credential-ish). */
const SENSITIVE_PARAMS = ["token", "code", "otp", "secret", "password", "reset", "session", "auth"];
const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Auth generation posted by the page; null = unknown (do not key yet). */
let postedGen = null;
/** Dedupe background revalidations per cache key. */
const revalidating = new Set();
/** Shared promise so asset pruning runs once per service worker session. */
let assetPrunePromise = null;
/** Shared promise for the IndexedDB connection (page and SW share it). */
let dbPromise = null;

/* --------------------------------------------------------------------- *
 * IndexedDB (`pages` store)
 *
 * Mirror of the semantics in src/lib/cache/cache-store.ts: fail-soft on
 * every operation, oldest-first eviction, explicit TTL fields. The page
 * never reads or writes this store; it only creates the schema so a fresh
 * browser gets it no matter which context opens the database first.
 * --------------------------------------------------------------------- */

function pagesDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      let request;
      try {
        request = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        reject(err);
        return;
      }
      request.onupgradeneeded = () => {
        const db = request.result;
        const tx = request.transaction;
        if (!db.objectStoreNames.contains("entries")) {
          db.createObjectStore("entries", { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains(PAGES_STORE)) {
          db.createObjectStore(PAGES_STORE, { keyPath: "key" });
        }
        const pages = tx.objectStore(PAGES_STORE);
        if (!pages.indexNames.contains("storedAt")) {
          pages.createIndex("storedAt", "storedAt");
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error ?? new Error("indexeddb open failed"));
      request.onblocked = () => reject(new Error("indexeddb open blocked"));
    });
    dbPromise.catch(() => undefined);
  }
  return dbPromise;
}

async function pagesRead(key) {
  try {
    const db = await pagesDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(PAGES_STORE, "readonly");
      const req = tx.objectStore(PAGES_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

/** Delete stored entries whose key starts with `prefix` (keys only). */
async function pagesDeletePrefix(prefix) {
  try {
    const db = await pagesDb();
    const keys = await new Promise((resolve, reject) => {
      const tx = db.transaction(PAGES_STORE, "readonly");
      const req = tx.objectStore(PAGES_STORE).getAllKeys();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const doomed = keys.filter((k) => typeof k === "string" && k.startsWith(prefix));
    if (doomed.length === 0) return;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(PAGES_STORE, "readwrite");
      const store = tx.objectStore(PAGES_STORE);
      for (const key of doomed) store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    // Fail-soft: an unreachable cache only means the next read goes to the
    // network, which is the correct default anyway.
  }
}

/**
 * Drop entries past their hard life, then the oldest ones until the store
 * is back under PAGE_PRUNE_TO. Uses a key-only cursor over the storedAt
 * index so entry bodies are never loaded into memory.
 */
async function pagesPrune(db, count) {
  const now = Date.now();
  let trim = Math.max(0, count - PAGE_PRUNE_TO);
  const doomed = await new Promise((resolve, reject) => {
    const tx = db.transaction(PAGES_STORE, "readonly");
    const cursorReq = tx.objectStore(PAGES_STORE).index("storedAt").openKeyCursor();
    const keys = [];
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (!cursor) {
        resolve(keys);
        return;
      }
      if (now - cursor.key > PAGE_LIFE_MS) {
        keys.push(cursor.primaryKey);
      } else if (trim > 0) {
        keys.push(cursor.primaryKey);
        trim -= 1;
      } else {
        resolve(keys);
        return;
      }
      cursor.continue();
    };
    cursorReq.onerror = () => reject(cursorReq.error);
  });
  if (doomed.length === 0) return;
  await new Promise((resolve, reject) => {
    const tx = db.transaction(PAGES_STORE, "readwrite");
    const store = tx.objectStore(PAGES_STORE);
    for (const key of doomed) store.delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function pagesWrite(entry) {
  try {
    const db = await pagesDb();
    const count = await new Promise((resolve, reject) => {
      const tx = db.transaction(PAGES_STORE, "readonly");
      const req = tx.objectStore(PAGES_STORE).count();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    // Hysteresis: prune once when the cap is crossed instead of scanning on
    // every write (bodies are only read by the age cursor, never getAll).
    if (count >= PAGE_CAP) await pagesPrune(db, count);
    await new Promise((resolve, reject) => {
      const tx = db.transaction(PAGES_STORE, "readwrite");
      tx.objectStore(PAGES_STORE).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    // Fail-soft: skipping a write costs one future network request.
  }
}

/* --------------------------------------------------------------------- *
 * Identity (`bs_auth_gen`)
 * --------------------------------------------------------------------- */

/**
 * Current auth generation: the Cookie Store API inside the worker is
 * always current; the value posted by the page (which reads document.cookie)
 * covers browsers without Cookie Store. null = unknown, which disables
 * document/RSC caching for this request rather than risking a cross-session
 * serve.
 */
async function currentGen() {
  if (typeof self.cookieStore !== "undefined") {
    try {
      const cookie = await self.cookieStore.get(AUTH_GEN_COOKIE);
      return cookie ? cookie.value || "" : "";
    } catch {
      // Fall through to the posted value.
    }
  }
  return postedGen;
}

/* --------------------------------------------------------------------- *
 * Keys
 * --------------------------------------------------------------------- */

/**
 * FNV-1a over the Next router request headers (they vary the payload).
 * Both bytes of every char code are folded in and a separator byte is mixed
 * between name and value, so ("ab", "c") and ("a", "bc") cannot collide —
 * a collision here would serve one route's RSC payload for another's.
 */
function routerHash(req) {
  let hash = 0x811c9dc5;
  const mix = (code) => {
    hash ^= code & 0xff;
    hash = Math.imul(hash, 0x01000193);
    hash ^= (code >> 8) & 0xff;
    hash = Math.imul(hash, 0x01000193);
  };
  for (const name of ROUTER_HEADERS) {
    mix(0x1f); // field separator
    for (let i = 0; i < name.length; i += 1) mix(name.charCodeAt(i));
    mix(0x3d); // "="
    const value = req.headers.get(name) || "";
    for (let i = 0; i < value.length; i += 1) mix(value.charCodeAt(i));
  }
  return (hash >>> 0).toString(36);
}

/** Stable cache key: busters stripped, params sorted, gen folded in. */
function pageKey(kind, req, gen) {
  const url = new URL(req.url);
  for (const name of BUSTER_PARAMS) url.searchParams.delete(name);
  const params = [...url.searchParams.entries()].sort((a, b) =>
    a[0] === b[0] ? (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0) : a[0] < b[0] ? -1 : 1,
  );
  const query = params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&");
  return `${kind}:${url.origin}${url.pathname}${query ? `?${query}` : ""}|${routerHash(req)}|${gen}`;
}

/* --------------------------------------------------------------------- *
 * Response <-> entry conversion
 * --------------------------------------------------------------------- */

/** Headers that must not survive a store/replay cycle. */
function storedHeaders(res) {
  const headers = new Headers(res.headers);
  // The stored body is already decoded and re-wrapped by us.
  headers.delete("content-encoding");
  headers.delete("content-length");
  headers.delete("transfer-encoding");
  headers.delete("set-cookie");
  return headers;
}

function toResponse(value) {
  return new Response(value.body, {
    status: value.status,
    statusText: value.statusText,
    headers: value.headers,
  });
}

/**
 * Snapshot a 200 response into a cache entry, or null when it must not be
 * stored (identity varies beyond our key, or the body cannot be read).
 */
async function snapshot(res, now) {
  if (res.status !== 200) return null;
  // A followed redirect's final body belongs to another URL; storing it
  // under this key would replay the target's content for the source path.
  if (res.redirected) return null;
  const vary = (res.headers.get("vary") || "").toLowerCase();
  const parts = vary.split(",").map((part) => part.trim());
  if (parts.includes("*") || parts.includes("cookie")) return null;
  let body;
  try {
    body = await res.text();
  } catch {
    return null;
  }
  const headers = [];
  storedHeaders(res).forEach((value, name) => {
    headers.push([name, value]);
  });
  return {
    storedAt: now,
    expiresAt: now + DOC_FRESH_MS,
    staleUntil: now + DOC_STALE_MS,
    value: { status: res.status, statusText: res.statusText, headers, body },
  };
}

/** Store a cloned response without blocking the response we return. */
function storeInBackground(event, key, clone, now) {
  event.waitUntil(
    (async () => {
      const entry = await snapshot(clone, now);
      if (entry) await pagesWrite({ key, ...entry });
    })(),
  );
}

/* --------------------------------------------------------------------- *
 * Cache API helpers (shared by hashed assets and public files)
 * --------------------------------------------------------------------- */

/** Force a full 200 on a network fetch: our own copy is what gets stored,
 * so a validator the browser attached for *its* copy must not short-circuit
 * us into a 304 with nothing to write. */
function unconditional(req) {
  const headers = new Headers(req.headers);
  headers.delete("if-none-match");
  headers.delete("if-modified-since");
  return new Request(req, { headers });
}

/** Write a 200 response into the asset cache with its fetch timestamp. */
async function putAsset(cache, req, res) {
  if (res.status !== 200 || res.redirected) return;
  try {
    const headers = storedHeaders(res);
    headers.set("x-bs-at", String(Date.now()));
    await cache.put(
      req,
      new Response(res.body, { status: res.status, statusText: res.statusText, headers }),
    );
  } catch {
    // Storage pressure or Vary: * — skip the write, the next view retries.
  }
}

/**
 * Refresh a stale public-file entry in the background, deduped per URL.
 * The conditional request is built from *our* stored ETag, not the one the
 * browser may have attached: a 304 then certifies our copy is current
 * (timestamp bumped, body kept) and a 200 replaces it. Any other outcome
 * keeps the old copy — the next view tries again.
 */
function revalidateAsset(event, cache, req) {
  const dedupeKey = `asset:${req.url}`;
  if (revalidating.has(dedupeKey)) return;
  revalidating.add(dedupeKey);
  event.waitUntil(
    (async () => {
      try {
        const stored = await cache.match(req);
        const etag = stored ? stored.headers.get("etag") : null;
        const headers = new Headers(req.headers);
        if (etag) {
          headers.set("if-none-match", etag);
        } else {
          headers.delete("if-none-match");
          headers.delete("if-modified-since");
        }
        const res = await fetch(new Request(req, { headers }));
        if (res.status === 304 && stored) {
          const fresh = storedHeaders(stored);
          fresh.set("x-bs-at", String(Date.now()));
          await cache.put(
            req,
            new Response(stored.body, {
              status: stored.status,
              statusText: stored.statusText,
              headers: fresh,
            }),
          );
        } else if (res.status === 200) {
          await putAsset(cache, req, res);
        }
      } catch {
        // Background refresh failing is invisible by design.
      } finally {
        revalidating.delete(dedupeKey);
      }
    })(),
  );
}

/* --------------------------------------------------------------------- *
 * Fetch handlers
 * --------------------------------------------------------------------- */

/** Documents (hard navigations) and RSC payloads: IndexedDB stale-while-revalidate. */
async function handlePages(event, kind) {
  const req = event.request;
  const gen = await currentGen();
  if (gen === null) return fetch(req);

  const key = pageKey(kind, req, gen);
  const entry = await pagesRead(key);
  const now = Date.now();

  if (entry && now < entry.expiresAt) return toResponse(entry.value);
  if (entry && now < entry.staleUntil) {
    // Instant answer now, refresh for the next reader. Deduped per key so a
    // burst of navigations produces one network request.
    if (!revalidating.has(key)) {
      revalidating.add(key);
      event.waitUntil(
        (async () => {
          try {
            const res = await fetch(req);
            if (res.status === 200) {
              const fresh = await snapshot(res, Date.now());
              if (fresh) await pagesWrite({ key, ...fresh });
            }
          } catch {
            // Background refresh failing is invisible by design.
          } finally {
            revalidating.delete(key);
          }
        })(),
      );
    }
    return toResponse(entry.value);
  }

  try {
    const res = await fetch(req);
    if (res.status === 200) storeInBackground(event, key, res.clone(), Date.now());
    return res;
  } catch (err) {
    // Network-level failure: serve the expired copy instead of an error
    // page (same contract as cachedFetchJson in the API layer).
    if (entry) return toResponse(entry.value);
    throw err;
  }
}

/** Hashed assets: Cache API cache-first (content never changes per URL). */
async function handleAsset(event) {
  const req = event.request;
  let cache = null;
  try {
    if (!assetPrunePromise) assetPrunePromise = pruneAssets();
    event.waitUntil(assetPrunePromise);
    cache = await caches.open(ASSET_CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
  } catch {
    cache = null; // Fail-open: plain network path.
  }

  const res = await fetch(unconditional(req));
  if (cache) {
    const clone = res.clone();
    event.waitUntil(putAsset(cache, req, clone));
  }
  return res;
}

/**
 * Public files (avatars, subject covers, exam previews): stale-while-
 * revalidate over the same Cache API cache. These URLs are not content
 * hashed, so unlike /_next/static they are refreshed — but only once per
 * fresh window, because every revalidation is a billed Worker request while
 * the origin forces `max-age=0, must-revalidate` on them.
 */
async function handleStatic(event) {
  const req = event.request;
  let cache = null;
  try {
    if (!assetPrunePromise) assetPrunePromise = pruneAssets();
    event.waitUntil(assetPrunePromise);
    cache = await caches.open(ASSET_CACHE);
    const hit = await cache.match(req);
    if (hit) {
      const at = Number(hit.headers.get("x-bs-at"));
      if (Number.isFinite(at)) {
        const age = Date.now() - at;
        if (age < STATIC_FRESH_MS) return hit;
        if (age < PAGE_LIFE_MS) {
          revalidateAsset(event, cache, req);
          return hit;
        }
      }
      // Missing timestamp or past the hard life: refetch below (prune will
      // drop the old copy on the next sweep).
    }
  } catch {
    cache = null; // Fail-open: plain network path.
  }

  const res = await fetch(unconditional(req));
  if (cache) {
    const clone = res.clone();
    event.waitUntil(putAsset(cache, req, clone));
  }
  return res;
}

/**
 * Delete asset entries older than the hard life. MDN: Cache API entries
 * never expire on their own, and a new Next build adds a fresh set of
 * hashed chunks while old ones become unreachable — pruning keeps the
 * cache bounded without needing to know the current BUILD_ID.
 */
async function pruneAssets() {
  try {
    const cache = await caches.open(ASSET_CACHE);
    const keys = await cache.keys();
    const now = Date.now();
    await Promise.all(
      keys.map(async (request) => {
        try {
          const res = await cache.match(request);
          const at = res ? Number(res.headers.get("x-bs-at")) : NaN;
          if (!Number.isFinite(at) || now - at > PAGE_LIFE_MS) await cache.delete(request);
        } catch {
          // One bad entry must not stop the sweep.
        }
      }),
    );
  } catch {
    // Fail-open.
  }
}

/** Successful mutations drop documents/RSC so the next visit re-renders. */
async function handleMutation(event) {
  const res = await fetch(event.request);
  if (res.status < 400) {
    event.waitUntil(
      (async () => {
        await pagesDeletePrefix("doc:");
        await pagesDeletePrefix("rsc:");
      })(),
    );
  }
  return res;
}

/* --------------------------------------------------------------------- *
 * Router
 * --------------------------------------------------------------------- */

function isPrivatePath(pathname) {
  return pathname === "/admin" || pathname.startsWith("/admin/") || pathname.startsWith("/api/");
}

function hasSensitiveParam(url) {
  for (const name of SENSITIVE_PARAMS) {
    if (url.searchParams.has(name)) return true;
  }
  return false;
}

function isRscRequest(req, url) {
  return (
    req.headers.get("rsc") === "1" ||
    req.headers.has("next-router-state-tree") ||
    url.searchParams.has("_rsc")
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method === "HEAD") return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (req.method !== "GET") {
    if (MUTATION_METHODS.has(req.method)) event.respondWith(handleMutation(event));
    return;
  }

  // Opt-outs: explicit reloads/no-store fetches, byte ranges (media), and
  // anything the app's IndexedDB layer or the browser cache already owns.
  if (req.headers.has("range")) return;
  if (req.cache === "no-store" || req.cache === "reload") return;
  if (isPrivatePath(url.pathname)) return;
  if (hasSensitiveParam(url)) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(handleAsset(event));
    return;
  }
  if (req.mode === "navigate") {
    event.respondWith(handlePages(event, "doc"));
    return;
  }
  if (isRscRequest(req, url)) {
    event.respondWith(handlePages(event, "rsc"));
    return;
  }
  // Last branch: non-hashed same-origin files (avatars, covers, previews).
  // Navigations never reach it — a document with a file-ish URL is still
  // keyed by the auth generation in the doc branch above.
  if (STATIC_FILE_RE.test(url.pathname)) {
    event.respondWith(handleStatic(event));
  }
});

/* --------------------------------------------------------------------- *
 * Lifecycle + messages
 * --------------------------------------------------------------------- */

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const names = await caches.keys();
        await Promise.all(
          names
            .filter((name) => name.startsWith("bs-") && name !== ASSET_CACHE)
            .map((name) => caches.delete(name)),
        );
      } catch {
        // Fail-open.
      }
      if (!assetPrunePromise) assetPrunePromise = pruneAssets();
      await assetPrunePromise;
      try {
        const db = await pagesDb();
        const count = await new Promise((resolve, reject) => {
          const tx = db.transaction(PAGES_STORE, "readonly");
          const req = tx.objectStore(PAGES_STORE).count();
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
        await pagesPrune(db, count);
      } catch {
        // Fail-open.
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "auth-gen" && typeof data.gen === "string") {
    // The page re-posts this on load and whenever identity changes; it is
    // only a fallback for browsers without the Cookie Store API.
    postedGen = data.gen;
    return;
  }

  if (data.type === "auth-changed") {
    // Identity or profile changed: drop session-scoped entries. The page
    // posts `auth-gen` first (message order is preserved), so the new
    // generation is already in `postedGen`.
    event.waitUntil(
      (async () => {
        await pagesDeletePrefix("doc:");
        await pagesDeletePrefix("rsc:");
      })(),
    );
  }
});
