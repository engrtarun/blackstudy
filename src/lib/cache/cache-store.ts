/**
 * Client-side cache persistence for the IndexedDB savings layer.
 *
 * IndexedDB is the primary backend because it survives reloads and is not
 * subject to localStorage's synchronous, 5 MB, string-only limits. An
 * in-memory Map is the automatic fallback for private-mode blocks, disabled
 * storage, SSR, and unit tests (Bun has no IndexedDB).
 *
 * Every operation fails soft: a broken, blocked, or full cache must never
 * break a fetch — callers degrade to the network path or to memory.
 */

/** A cached JSON payload with SWR (stale-while-revalidate) windows. */
export type CacheEntry<T = unknown> = {
  key: string;
  value: T;
  /** When the entry was written (LRU eviction ordering). */
  storedAt: number;
  /** Fresh until here: reads are served without touching the network. */
  expiresAt: number;
  /** Usable until here: reads are served from cache while a background
   * revalidation runs. Past this the entry is only an offline fallback. */
  staleUntil: number;
};

type Backend = {
  get(key: string): Promise<CacheEntry | null>;
  set(entry: CacheEntry): Promise<void>;
  delete(key: string): Promise<void>;
  deletePrefix(prefix: string): Promise<void>;
  clear(): Promise<void>;
};

/** Cap on stored entries; the oldest (by storedAt) are evicted first.
 * Shared by the API layer and (via the same key namespace) sized to absorb
 * search/auth/media traffic plus headroom for repeat sessions. */
export const MAX_ENTRIES = 1000;
const DB_NAME = "blackstudy-cache";
/**
 * v2 adds the `pages` object store used by `public/sw.js` for documents and
 * RSC payloads. The service worker opens the same database, so both sides
 * must create every store in `onupgradeneeded` — whichever context opens
 * first performs the upgrade, the other just connects. Keep this in sync
 * with `DB_VERSION`/`PAGES_STORE` in `public/sw.js`.
 */
const DB_VERSION = 2;
const STORE_NAME = "entries";
const PAGES_STORE = "pages";

let warnedFallback = false;
function warnFallback(reason: unknown) {
  if (warnedFallback) return;
  warnedFallback = true;
  console.warn("[cache] IndexedDB unavailable, using memory cache:", reason);
}

class MemoryBackend implements Backend {
  private map = new Map<string, CacheEntry>();

  async get(key: string) {
    return this.map.get(key) ?? null;
  }

  async set(entry: CacheEntry) {
    if (!this.map.has(entry.key) && this.map.size >= MAX_ENTRIES) {
      this.evictOldest(this.map.size - MAX_ENTRIES + 1);
    }
    this.map.set(entry.key, entry);
  }

  async delete(key: string) {
    this.map.delete(key);
  }

  async deletePrefix(prefix: string) {
    for (const key of this.map.keys()) {
      if (key.startsWith(prefix)) this.map.delete(key);
    }
  }

  async clear() {
    this.map.clear();
  }

  private evictOldest(count: number) {
    const rows = [...this.map.values()].sort((a, b) => a.storedAt - b.storedAt);
    for (let i = 0; i < count && i < rows.length; i += 1) {
      this.map.delete(rows[i].key);
    }
  }
}

class IdbBackend implements Backend {
  private mem = new MemoryBackend();
  /** Set once IndexedDB proves unusable; all traffic moves to memory. */
  private fallback = false;
  private dbPromise: Promise<IDBDatabase> | null = null;

  private openDb(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        let request: IDBOpenDBRequest;
        try {
          request = indexedDB.open(DB_NAME, DB_VERSION);
        } catch (err) {
          reject(err);
          return;
        }
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "key" });
          }
          // `pages` belongs to public/sw.js (documents + RSC payloads); it is
          // created here too so the schema exists no matter which context
          // opens the database first. The page itself never reads or writes
          // it — only the service worker does.
          if (!db.objectStoreNames.contains(PAGES_STORE)) {
            const pages = db.createObjectStore(PAGES_STORE, { keyPath: "key" });
            pages.createIndex("storedAt", "storedAt");
          }
        };
        request.onsuccess = () => {
          const db = request.result;
          // Another tab wants a schema change: close so it can proceed, and
          // let the next access reopen at the new version (MDN guidance).
          db.onversionchange = () => {
            db.close();
            this.dbPromise = null;
          };
          resolve(db);
        };
        request.onerror = () => reject(request.error ?? new Error("indexeddb open failed"));
        request.onblocked = () => reject(new Error("indexeddb open blocked"));
      });
      // Swallow the rejection here so a failed open never surfaces as an
      // unhandled rejection; ready() turns it into the memory fallback.
      this.dbPromise.catch(() => undefined);
    }
    return this.dbPromise;
  }

  /** Resolves the database, or null when memory should take over. */
  private async ready(): Promise<IDBDatabase | null> {
    if (this.fallback) return null;
    try {
      return await this.openDb();
    } catch (err) {
      this.fallback = true;
      warnFallback(err);
      return null;
    }
  }

  async get(key: string) {
    const db = await this.ready();
    if (!db) return this.mem.get(key);
    try {
      return await new Promise<CacheEntry | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve((req.result as CacheEntry | undefined) ?? null);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      warnFallback(err);
      return null;
    }
  }

  async set(entry: CacheEntry) {
    const db = await this.ready();
    if (!db) {
      await this.mem.set(entry);
      return;
    }
    try {
      await this.putWithEviction(db, entry);
    } catch (err) {
      if (isQuotaError(err)) {
        // Storage pressure: clear our (re-computable) cache and retry once.
        try {
          await this.clear();
          await this.putWithEviction(await this.openDb(), entry);
          return;
        } catch (retryErr) {
          warnFallback(retryErr);
        }
      } else {
        warnFallback(err);
      }
      await this.mem.set(entry);
    }
  }

  async delete(key: string) {
    const db = await this.ready();
    if (!db) {
      await this.mem.delete(key);
      return;
    }
    try {
      await this.runWrite(db, (store) => store.delete(key));
    } catch (err) {
      warnFallback(err);
    }
  }

  async deletePrefix(prefix: string) {
    const db = await this.ready();
    if (!db) {
      await this.mem.deletePrefix(prefix);
      return;
    }
    try {
      const keys = await new Promise<IDBValidKey[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).getAllKeys();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const matching = keys.filter((k) => typeof k === "string" && k.startsWith(prefix));
      if (matching.length === 0) return;
      await this.runWrite(db, (store) => {
        for (const key of matching) store.delete(key);
      });
    } catch (err) {
      warnFallback(err);
      await this.mem.deletePrefix(prefix);
    }
  }

  async clear() {
    const db = await this.ready();
    if (!db) {
      await this.mem.clear();
      return;
    }
    try {
      await this.runWrite(db, (store) => store.clear());
    } catch (err) {
      warnFallback(err);
    }
  }

  /** put() with oldest-first eviction so the store stays under MAX_ENTRIES. */
  private putWithEviction(db: IDBDatabase, entry: CacheEntry): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const countReq = store.count();
      countReq.onsuccess = () => {
        if (countReq.result >= MAX_ENTRIES) {
          const allReq = store.getAll();
          allReq.onsuccess = () => {
            const rows = allReq.result as CacheEntry[];
            rows.sort((a, b) => a.storedAt - b.storedAt);
            const excess = rows.length - MAX_ENTRIES + 1;
            for (let i = 0; i < excess && i < rows.length; i += 1) {
              store.delete(rows[i].key);
            }
          };
        }
        store.put(entry);
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("cache write failed"));
      tx.onabort = () => reject(tx.error ?? new Error("cache write aborted"));
    });
  }

  private runWrite(
    db: IDBDatabase,
    mutate: (store: IDBObjectStore) => unknown,
  ): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      mutate(tx.objectStore(STORE_NAME));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("cache write failed"));
      tx.onabort = () => reject(tx.error ?? new Error("cache write aborted"));
    });
  }
}

function isQuotaError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "QuotaExceededError";
}

let backend: Backend | null = null;

function getBackend(): Backend {
  if (backend) return backend;
  backend = typeof indexedDB === "undefined" ? new MemoryBackend() : new IdbBackend();
  return backend;
}

/** Test seam: next access starts from a clean backend choice. */
export function resetCacheStoreForTests() {
  backend = null;
  warnedFallback = false;
}

export async function cacheGet(key: string): Promise<CacheEntry | null> {
  try {
    return await getBackend().get(key);
  } catch (err) {
    warnFallback(err);
    return null;
  }
}

export async function cacheSet(entry: CacheEntry): Promise<void> {
  try {
    await getBackend().set(entry);
  } catch (err) {
    warnFallback(err);
  }
}

export async function cacheDelete(key: string): Promise<void> {
  try {
    await getBackend().delete(key);
  } catch (err) {
    warnFallback(err);
  }
}

export async function cacheDeletePrefix(prefix: string): Promise<void> {
  try {
    await getBackend().deletePrefix(prefix);
  } catch (err) {
    warnFallback(err);
  }
}

export async function cacheClear(): Promise<void> {
  try {
    await getBackend().clear();
  } catch (err) {
    warnFallback(err);
  }
}
