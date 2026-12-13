/**
 * IndexedDB cache for feed video bytes.
 *
 * The proxy in `/api/videos/asset/[name]` serves immutable, timestamped
 * files, so a cached blob can never go stale. On a repeat visit the hero's
 * `<video src>` points at an object URL backed by IndexedDB, which means the
 * trailer starts without a network round trip and survives a flaky connection.
 *
 * Everything fails soft: private mode, a blocked database or quota pressure
 * just falls back to the proxy URL. No cache error is allowed to break
 * playback.
 */

import { isVideoAssetPath } from "./video-assets";

const DB_NAME = "blackstudy-videos";
const DB_VERSION = 1;
const STORE = "assets";
/** Rough cap; browsers grant far more, but trailers are re-downloadable. */
const MAX_TOTAL_BYTES = 512 * 1024 * 1024;
const MAX_ENTRIES = 24;

type CachedVideoRow = {
  path: string;
  blob: Blob;
  size: number;
  storedAt: number;
  lastUsedAt: number;
};

/** One object URL per path for the life of the document. */
const objectUrls = new Map<string, string>();
let dbPromise: Promise<IDBDatabase | null> | null = null;
let warned = false;

function warn(reason: unknown) {
  if (warned) return;
  warned = true;
  console.warn("[video-cache] IndexedDB unavailable, streaming from network:", reason);
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      warn(err);
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "path" });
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
    request.onerror = () => {
      warn(request.error);
      resolve(null);
    };
    request.onblocked = () => {
      warn("blocked");
      resolve(null);
    };
  });
  return dbPromise;
}

function run<T>(
  db: IDBDatabase,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = work(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("video cache request failed"));
    tx.onerror = () => reject(tx.error ?? new Error("video cache transaction failed"));
    tx.onabort = () => reject(tx.error ?? new Error("video cache transaction aborted"));
  });
}

/** Resolves after the whole readwrite transaction commits, not just one request. */
function runWrite(db: IDBDatabase, work: (store: IDBObjectStore) => void): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("video cache write failed"));
    tx.onabort = () => reject(tx.error ?? new Error("video cache write aborted"));
  });
}

function isQuotaError(error: unknown) {
  return error instanceof DOMException && error.name === "QuotaExceededError";
}

function objectUrlFor(row: CachedVideoRow): string | null {
  if (!(row.blob instanceof Blob) || row.blob.size <= 0) return null;
  const existing = objectUrls.get(row.path);
  if (existing) return existing;
  const url = URL.createObjectURL(row.blob);
  objectUrls.set(row.path, url);
  return url;
}

/**
 * Synchronous-after-await lookup. Returns an object URL when the whole file is
 * already in IndexedDB; null means "let the proxy stream it".
 */
export async function cachedVideoUrl(path: string): Promise<string | null> {
  if (!isVideoAssetPath(path)) return null;
  const known = objectUrls.get(path);
  if (known) return known;
  const db = await openDb();
  if (!db) return null;
  try {
    const row = await run<CachedVideoRow | undefined>(db, (store) => store.get(path));
    if (!row) return null;
    const url = objectUrlFor(row);
    // Refresh LRU ordering without blocking playback.
    if (url) {
      void runWrite(db, (store) => store.put({ ...row, lastUsedAt: Date.now() })).catch(
        () => undefined,
      );
    }
    return url;
  } catch (err) {
    warn(err);
    return null;
  }
}

/** Drop least-recently-used rows until the new blob fits the budget. */
async function makeRoom(db: IDBDatabase, incoming: number) {
  const rows = await run<CachedVideoRow[]>(db, (store) => store.getAll());
  let total = rows.reduce((sum, row) => sum + (row.size || row.blob?.size || 0), 0);
  if (total + incoming <= MAX_TOTAL_BYTES && rows.length < MAX_ENTRIES) return;

  rows.sort((a, b) => a.lastUsedAt - b.lastUsedAt);
  const victims: string[] = [];
  for (const row of rows) {
    if (total + incoming <= MAX_TOTAL_BYTES && rows.length - victims.length < MAX_ENTRIES) break;
    victims.push(row.path);
    total -= row.size || row.blob?.size || 0;
  }
  if (victims.length === 0) return;
  await runWrite(db, (store) => {
    for (const path of victims) store.delete(path);
  });
  for (const path of victims) {
    const url = objectUrls.get(path);
    if (url) {
      URL.revokeObjectURL(url);
      objectUrls.delete(path);
    }
  }
}

/**
 * Download one video into IndexedDB. Safe to call repeatedly: the row check
 * keeps a cached file untouched. Only the proxy path is cached.
 */
export async function cacheVideoFromNetwork(path: string): Promise<boolean> {
  if (!isVideoAssetPath(path)) return false;
  const db = await openDb();
  if (!db) return false;
  try {
    const existing = await run<CachedVideoRow | undefined>(db, (store) => store.get(path));
    if (existing) return true;

    const response = await fetch(path, {
      credentials: "same-origin",
      // The proxy marks assets immutable; force-cache reuses bytes the video
      // element already pulled instead of asking the network again.
      cache: "force-cache",
    });
    if (!response.ok) return false;
    const blob = await response.blob();
    if (blob.size <= 0) return false;

    await makeRoom(db, blob.size);
    const now = Date.now();
    const row: CachedVideoRow = {
      path,
      blob,
      size: blob.size,
      storedAt: now,
      lastUsedAt: now,
    };
    await runWrite(db, (store) => store.put(row));
    return true;
  } catch (err) {
    if (isQuotaError(err)) {
      // Storage pressure: our cache is re-computable, so start it over once.
      try {
        await clearVideoCache();
        return await cacheVideoFromNetwork(path);
      } catch (retryErr) {
        warn(retryErr);
        return false;
      }
    }
    warn(err);
    return false;
  }
}

function schedule(task: () => void) {
  if (typeof window === "undefined") return;
  const idle = (
    window as Window & { requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number }
  ).requestIdleCallback;
  if (typeof idle === "function") {
    idle(task, { timeout: 8000 });
  } else {
    window.setTimeout(task, 4000);
  }
}

/**
 * Hero entry point: resolve a cached URL immediately, otherwise warm the cache
 * in the background. The active video keeps streaming from the proxy while the
 * bytes land in IndexedDB for the next visit.
 */
export async function primeFeedVideo(path: string | undefined): Promise<string | null> {
  if (!path || !isVideoAssetPath(path)) return null;
  const cached = await cachedVideoUrl(path);
  if (cached) return cached;
  schedule(() => {
    void cacheVideoFromNetwork(path);
  });
  return null;
}

export async function clearVideoCache() {
  for (const url of objectUrls.values()) URL.revokeObjectURL(url);
  objectUrls.clear();
  const db = await openDb();
  if (!db) return;
  try {
    await runWrite(db, (store) => store.clear());
  } catch (err) {
    warn(err);
  }
}

/** Storage report for the admin UI / diagnostics. */
export async function videoCacheBytes(): Promise<number> {
  const db = await openDb();
  if (!db) return 0;
  try {
    const rows = await run<CachedVideoRow[]>(db, (store) => store.getAll());
    return rows.reduce((sum, row) => sum + (row.size || 0), 0);
  } catch {
    return 0;
  }
}
