"use client";

export type SavedResource = {
  slug: string;
  title: string;
  kind: string;
  subjectName: string;
  subjectCode: string;
  semester: number;
  savedAt: string;
};

const BOOKMARKS_KEY = "blackstudy.bookmarks.v1";
const RECENT_KEY = "blackstudy.recent.v1";
const EVENT = "blackstudy:shelf";

// Cached snapshots for useSyncExternalStore. getSnapshot must return the same
// reference between writes, otherwise React re-renders in a loop; a fresh array
// from localStorage on every call would break that.
const EMPTY: SavedResource[] = [];
let bookmarksCache: SavedResource[] = EMPTY;
let recentCache: SavedResource[] = EMPTY;
let primed = false;

function prime() {
  if (primed || typeof window === "undefined") return;
  bookmarksCache = read(BOOKMARKS_KEY);
  recentCache = read(RECENT_KEY);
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

function write(key: string, items: SavedResource[]) {
  const stored = items.slice(0, 60);
  try {
    window.localStorage.setItem(key, JSON.stringify(stored));
    // Refresh the cached snapshot before notifying so React's getSnapshot
    // sees the new reference on the very next read.
    if (key === BOOKMARKS_KEY) bookmarksCache = stored;
    else recentCache = stored;
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // Storage can be unavailable in private mode; the UI stays functional.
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
}

export function clearBookmarks() {
  write(BOOKMARKS_KEY, []);
}

export function readRecent() {
  return read(RECENT_KEY);
}

/** Server snapshot: stable empty array so hydration matches. */
export function getServerShelfSnapshot() {
  return EMPTY;
}

export function getBookmarksSnapshot() {
  prime();
  return bookmarksCache;
}

export function getRecentSnapshot() {
  prime();
  return recentCache;
}

export function trackVisit(item: Omit<SavedResource, "savedAt">) {
  const items = read(RECENT_KEY).filter((entry) => entry.slug !== item.slug);
  write(RECENT_KEY, [{ ...item, savedAt: new Date().toISOString() }, ...items].slice(0, 10));
}

export function subscribeToShelf(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  // Re-read on every event (own writes already refreshed the cache; cross-tab
  // storage events have not), then wake React so it re-calls getSnapshot.
  const handler = () => {
    bookmarksCache = read(BOOKMARKS_KEY);
    recentCache = read(RECENT_KEY);
    callback();
  };
  const storage = (event: StorageEvent) => {
    if (event.key === BOOKMARKS_KEY || event.key === RECENT_KEY) handler();
  };
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", storage);
  };
}
