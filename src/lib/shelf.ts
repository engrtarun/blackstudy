"use client";

export type SavedResource = {
  slug: string;
  title: string;
  kind: string;
  subjectName: string;
  subjectCode: string;
  semester: number;
  savedAt: string;
  coverUrl?: string | null;
};

export type SavedCollection = {
  id: string;
  name: string;
  slugs: string[];
  createdAt: string;
};

const BOOKMARKS_KEY = "blackstudy.bookmarks.v1";
const RECENT_KEY = "blackstudy.recent.v1";
const COLLECTIONS_KEY = "blackstudy.collections.v1";
const EVENT = "blackstudy:shelf";

// Cached snapshots for useSyncExternalStore. getSnapshot must return the same
// reference between writes, otherwise React re-renders in a loop.
const EMPTY: SavedResource[] = [];
const EMPTY_COLLECTIONS: SavedCollection[] = [];
let bookmarksCache: SavedResource[] = EMPTY;
let recentCache: SavedResource[] = EMPTY;
let collectionsCache: SavedCollection[] = EMPTY_COLLECTIONS;
let primed = false;

function prime() {
  if (primed || typeof window === "undefined") return;
  bookmarksCache = read(BOOKMARKS_KEY);
  recentCache = read(RECENT_KEY);
  collectionsCache = readCollectionsRaw();
  primed = true;
}

function isSavedResource(value: unknown): value is SavedResource {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.slug === "string" &&
    typeof item.title === "string" &&
    typeof item.kind === "string" &&
    typeof item.subjectName === "string" &&
    typeof item.subjectCode === "string" &&
    typeof item.semester === "number" &&
    typeof item.savedAt === "string"
  );
}

function isSavedCollection(value: unknown): value is SavedCollection {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    Array.isArray(item.slugs) &&
    item.slugs.every((s) => typeof s === "string") &&
    typeof item.createdAt === "string"
  );
}

function read(key: string): SavedResource[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isSavedResource) : [];
  } catch {
    return [];
  }
}

function readCollectionsRaw(): SavedCollection[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(COLLECTIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isSavedCollection) : [];
  } catch {
    return [];
  }
}

function write(key: string, items: SavedResource[]) {
  const stored = items.slice(0, 60);
  try {
    window.localStorage.setItem(key, JSON.stringify(stored));
    if (key === BOOKMARKS_KEY) bookmarksCache = stored;
    else recentCache = stored;
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // Storage unavailable in private mode.
  }
}

function writeCollections(items: SavedCollection[]) {
  const stored = items.slice(0, 24);
  try {
    window.localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(stored));
    collectionsCache = stored;
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // Storage unavailable in private mode.
  }
}

export function readBookmarks() {
  return read(BOOKMARKS_KEY);
}

export function isBookmarked(slug: string) {
  return readBookmarks().some((item) => item.slug === slug);
}

export function toggleBookmark(item: Omit<SavedResource, "savedAt">) {
  const items = readBookmarks();
  const exists = items.some((entry) => entry.slug === item.slug);
  const next = exists
    ? items.filter((entry) => entry.slug !== item.slug)
    : [{ ...item, savedAt: new Date().toISOString() }, ...items];
  write(BOOKMARKS_KEY, next);
  return !exists;
}

export function removeBookmark(slug: string) {
  write(
    BOOKMARKS_KEY,
    readBookmarks().filter((item) => item.slug !== slug),
  );
  // Keep collections clean when an item is removed.
  const collections = readCollectionsRaw();
  let changed = false;
  const cleaned = collections.map((col) => {
    if (!col.slugs.includes(slug)) return col;
    changed = true;
    return { ...col, slugs: col.slugs.filter((s) => s !== slug) };
  });
  if (changed) writeCollections(cleaned);
}

export function clearBookmarks() {
  write(BOOKMARKS_KEY, []);
  writeCollections(readCollectionsRaw().map((col) => ({ ...col, slugs: [] })));
}

export function readRecent() {
  return read(RECENT_KEY);
}

export function createCollection(name: string): SavedCollection | null {
  const trimmed = name.trim().slice(0, 36);
  if (!trimmed) return null;
  const collections = readCollectionsRaw();
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `col-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const created: SavedCollection = {
    id,
    name: trimmed,
    slugs: [],
    createdAt: new Date().toISOString(),
  };
  writeCollections([created, ...collections]);
  return created;
}

export function deleteCollection(id: string) {
  writeCollections(readCollectionsRaw().filter((col) => col.id !== id));
}

export function toggleItemInCollection(collectionId: string, slug: string): boolean {
  const collections = readCollectionsRaw();
  let added = false;
  const next = collections.map((col) => {
    if (col.id !== collectionId) return col;
    if (col.slugs.includes(slug)) {
      return { ...col, slugs: col.slugs.filter((s) => s !== slug) };
    }
    added = true;
    return { ...col, slugs: [slug, ...col.slugs] };
  });
  writeCollections(next);
  return added;
}

/** Server snapshots: stable empty arrays so hydration matches. */
export function getServerShelfSnapshot() {
  return EMPTY;
}

export function getServerCollectionsSnapshot() {
  return EMPTY_COLLECTIONS;
}

export function getBookmarksSnapshot() {
  prime();
  return bookmarksCache;
}

export function getRecentSnapshot() {
  prime();
  return recentCache;
}

export function getCollectionsSnapshot() {
  prime();
  return collectionsCache;
}

export function trackVisit(item: Omit<SavedResource, "savedAt">) {
  const items = read(RECENT_KEY).filter((entry) => entry.slug !== item.slug);
  write(RECENT_KEY, [{ ...item, savedAt: new Date().toISOString() }, ...items].slice(0, 10));
}

export function subscribeToShelf(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const handler = () => {
    bookmarksCache = read(BOOKMARKS_KEY);
    recentCache = read(RECENT_KEY);
    collectionsCache = readCollectionsRaw();
    callback();
  };
  const storage = (event: StorageEvent) => {
    if (
      event.key === BOOKMARKS_KEY ||
      event.key === RECENT_KEY ||
      event.key === COLLECTIONS_KEY
    ) {
      handler();
    }
  };
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", storage);
  };
}
