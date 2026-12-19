"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  Check,
  FolderPlus,
  Images,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  createCollection,
  deleteCollection,
  getBookmarksSnapshot,
  getCollectionsSnapshot,
  getServerCollectionsSnapshot,
  getServerShelfSnapshot,
  removeBookmark,
  subscribeToShelf,
  toggleItemInCollection,
  type SavedCollection,
  type SavedResource,
} from "@/lib/shelf";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { kindLabel } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type CoverMeta = {
  coverUrl: string | null;
  coverColor: string | null;
  multiCover: boolean;
};

type ActiveView =
  | { type: "overview" }
  | { type: "all" }
  | { type: "auto"; key: "articles" | "videos" | "library"; label: string }
  | { type: "custom"; id: string };

function itemHref(item: SavedResource) {
  return item.kind === "article" ? `/articles/${item.slug}` : `/library/${item.slug}`;
}

function resolveCover(item: SavedResource, map: Record<string, CoverMeta>): CoverMeta {
  const remote = map[item.slug];
  return {
    coverUrl: remote?.coverUrl || item.coverUrl || null,
    coverColor: remote?.coverColor || null,
    multiCover: Boolean(remote?.multiCover),
  };
}

function QuadrantTile({
  item,
  cover,
}: {
  item: SavedResource | undefined;
  cover: CoverMeta | undefined;
}) {
  if (!item) {
    return <div className="h-full w-full bg-[#16181a]" />;
  }
  const src = cover?.coverUrl ? optimizeImageUrl(cover.coverUrl, { width: 420 }) : null;
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
    );
  }
  return (
    <div
      className="flex h-full w-full flex-col justify-end p-2"
      style={{ backgroundColor: cover?.coverColor || "#1f2226" }}
    >
      <span className="truncate font-mono text-[8px] uppercase tracking-[0.08em] text-white/60">
        {item.subjectCode || kindLabel(item.kind)}
      </span>
      <p className="line-clamp-2 text-[10px] font-semibold leading-tight text-white">
        {item.title}
      </p>
    </div>
  );
}

function CollectionCard({
  label,
  items,
  coverMap,
  count,
  onClick,
}: {
  label: string;
  items: SavedResource[];
  coverMap: Record<string, CoverMeta>;
  count: number;
  onClick: () => void;
}) {
  const singleCover = items.length === 1 ? resolveCover(items[0], coverMap) : null;
  const singleSrc = singleCover?.coverUrl
    ? optimizeImageUrl(singleCover.coverUrl, { width: 640 })
    : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative aspect-square w-full overflow-hidden rounded-lg border border-white/10 bg-[#141618] text-left transition-colors hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
    >
      {items.length === 0 ? (
        <div className="flex h-full w-full items-center justify-center bg-[#181a1d] text-muted/40">
          <Bookmark className="size-8" aria-hidden />
        </div>
      ) : singleSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={singleSrc}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        />
      ) : items.length === 1 ? (
        <div
          className="flex h-full w-full flex-col justify-center px-5"
          style={{ backgroundColor: singleCover?.coverColor || "#202327" }}
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/60">
            {items[0].subjectCode || kindLabel(items[0].kind)}
          </span>
          <p className="mt-1 line-clamp-3 font-serif text-lg leading-snug text-white">
            {items[0].title}
          </p>
        </div>
      ) : (
        <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-px bg-black/50">
          {[0, 1, 2, 3].map((idx) => {
            const item = items[idx];
            return (
              <QuadrantTile
                key={item ? item.slug : `empty-${idx}`}
                item={item}
                cover={item ? resolveCover(item, coverMap) : undefined}
              />
            );
          })}
        </div>
      )}

      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
      />
      <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-baseline justify-between gap-2">
        <span className="truncate text-sm font-semibold text-white sm:text-[15px]">
          {label}
        </span>
        {count > 0 ? (
          <span className="shrink-0 font-mono text-[10px] text-white/65 tabular-nums">
            {count}
          </span>
        ) : null}
      </div>
    </button>
  );
}

function SavedItemTile({
  item,
  cover,
  collections,
  activeCollectionId,
  onToggleCollection,
}: {
  item: SavedResource;
  cover: CoverMeta;
  collections: SavedCollection[];
  activeCollectionId?: string;
  onToggleCollection: (collectionId: string, slug: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const src = cover.coverUrl ? optimizeImageUrl(cover.coverUrl, { width: 640 }) : null;

  return (
    <div className="group relative aspect-[4/5] overflow-hidden rounded-[2px] bg-[#16181a]">
      <Link
        href={itemHref(item)}
        aria-label={item.title}
        className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col justify-between p-3 sm:p-4"
            style={{ backgroundColor: cover.coverColor || "#202327" }}
          >
            <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-white/65 sm:text-[10px]">
              {item.kind === "article" ? item.subjectCode || "Article" : kindLabel(item.kind)}
            </span>
            <p className="line-clamp-4 font-serif text-xs leading-snug text-white sm:text-base">
              {item.title}
            </p>
            <span className="truncate text-[10px] text-white/55">
              {item.subjectName}
            </span>
          </div>
        )}

        {/* Desktop hover overlay */}
        <div className="pointer-events-none absolute inset-0 hidden flex-col justify-end bg-gradient-to-t from-black/80 via-black/25 to-transparent p-3 opacity-0 transition-opacity duration-150 group-hover:opacity-100 sm:flex">
          <p className="line-clamp-2 text-xs font-medium leading-snug text-white">
            {item.title}
          </p>
        </div>
      </Link>

      {cover.multiCover ? (
        <span
          aria-hidden
          className="pointer-events-none absolute right-2 top-2 inline-flex size-6 items-center justify-center rounded-full bg-black/55 text-white"
        >
          <Images className="size-3.5" />
        </span>
      ) : null}

      {/* Minimal hover/focus actions */}
      <div
        className={`absolute left-1.5 top-1.5 flex items-center gap-1 transition-opacity sm:left-2 sm:top-2 ${
          menuOpen ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
        }`}
      >
        {collections.length > 0 ? (
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={`Organize ${item.title}`}
            title="Add to collection"
            className="inline-flex size-7 items-center justify-center rounded-full bg-black/75 text-white hover:bg-lime hover:text-ink"
          >
            <FolderPlus className="size-3.5" aria-hidden />
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => {
            if (activeCollectionId) {
              onToggleCollection(activeCollectionId, item.slug);
            } else {
              removeBookmark(item.slug);
            }
          }}
          aria-label={
            activeCollectionId
              ? `Remove ${item.title} from collection`
              : `Unsave ${item.title}`
          }
          title={activeCollectionId ? "Remove from collection" : "Unsave"}
          className="inline-flex size-7 items-center justify-center rounded-full bg-black/75 text-white hover:bg-[#c94a38]"
        >
          <Trash2 className="size-3.5" aria-hidden />
        </button>
      </div>

      {menuOpen ? (
        <div className="absolute inset-x-1.5 top-10 z-20 rounded-lg border border-white/15 bg-[#121417] p-1.5 shadow-xl">
          <div className="mb-1 flex items-center justify-between px-1.5">
            <span className="text-[10px] font-medium text-muted">Collections</span>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close"
              className="text-muted hover:text-white"
            >
              <X className="size-3" />
            </button>
          </div>
          <ul className="max-h-36 space-y-0.5 overflow-y-auto">
            {collections.map((col) => {
              const inside = col.slugs.includes(item.slug);
              return (
                <li key={col.id}>
                  <button
                    type="button"
                    onClick={() => onToggleCollection(col.id, item.slug)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-[11px] text-paper hover:bg-white/10"
                  >
                    <span className="truncate">{col.name}</span>
                    {inside ? <Check className="size-3 shrink-0 text-lime" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function SavedCollections() {
  const bookmarks = useSyncExternalStore(
    subscribeToShelf,
    getBookmarksSnapshot,
    getServerShelfSnapshot,
  );
  const collections = useSyncExternalStore(
    subscribeToShelf,
    getCollectionsSnapshot,
    getServerCollectionsSnapshot,
  );
  const hydrated = useSyncExternalStore(
    subscribeToShelf,
    () => true,
    () => false,
  );

  const [view, setView] = useState<ActiveView>({ type: "overview" });
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [coverMap, setCoverMap] = useState<Record<string, CoverMeta>>({});

  const slugsKey = useMemo(
    () => bookmarks.map((b) => b.slug).sort().join("|"),
    [bookmarks],
  );

  // Fetch real covers from D1 for all saved articles & resources so existing
  // bookmarks (without cached coverUrl) render their real artwork immediately.
  useEffect(() => {
    if (!hydrated || bookmarks.length === 0) return;
    const controller = new AbortController();
    fetch("/api/shelf/covers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slugs: bookmarks.map((b) => b.slug) }),
      signal: controller.signal,
    })
      .then(async (res) =>
        res.ok
          ? ((await res.json()) as { covers?: Record<string, CoverMeta> })
          : null,
      )
      .then((data) => {
        if (data?.covers) setCoverMap(data.covers);
      })
      .catch(() => {
        // ignore abort or transient network error
      });
    return () => controller.abort();
  }, [hydrated, slugsKey, bookmarks]);

  const bySlug = useMemo(() => {
    const map = new Map<string, SavedResource>();
    for (const item of bookmarks) map.set(item.slug, item);
    return map;
  }, [bookmarks]);

  const articleItems = useMemo(
    () => bookmarks.filter((item) => item.kind === "article"),
    [bookmarks],
  );
  const videoItems = useMemo(
    () => bookmarks.filter((item) => item.kind === "video"),
    [bookmarks],
  );
  const libraryItems = useMemo(
    () => bookmarks.filter((item) => item.kind !== "article" && item.kind !== "video"),
    [bookmarks],
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createCollection(newName);
    if (!created) return;
    setNewName("");
    setCreating(false);
  };

  if (!hydrated) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4" aria-hidden>
        <div className="aspect-square animate-pulse rounded-lg bg-card" />
        <div className="aspect-square animate-pulse rounded-lg bg-card" />
        <div className="aspect-square animate-pulse rounded-lg bg-card" />
      </div>
    );
  }

  // Active collection detail view
  if (view.type !== "overview") {
    let title = "All posts";
    let items: SavedResource[] = bookmarks;
    let customId: string | undefined;

    if (view.type === "auto") {
      title = view.label;
      items =
        view.key === "articles"
          ? articleItems
          : view.key === "videos"
            ? videoItems
            : libraryItems;
    } else if (view.type === "custom") {
      const col = collections.find((c) => c.id === view.id);
      if (col) {
        title = col.name;
        customId = col.id;
        items = col.slugs
          .map((slug) => bySlug.get(slug))
          .filter((x): x is SavedResource => Boolean(x));
      } else {
        setView({ type: "overview" });
      }
    }

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 px-1 sm:px-0">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setView({ type: "overview" })}
              className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted hover:bg-card hover:text-paper"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              Saved
            </button>
            <h2 className="truncate text-sm font-semibold text-paper">{title}</h2>
            <span className="font-mono text-[11px] text-muted tabular-nums">
              {items.length}
            </span>
          </div>

          {customId ? (
            <button
              type="button"
              onClick={() => {
                deleteCollection(customId);
                setView({ type: "overview" });
              }}
              className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs text-muted hover:bg-[#2a1714] hover:text-[#f0c5ba]"
            >
              <Trash2 className="size-3.5" aria-hidden />
              Delete
            </button>
          ) : null}
        </div>

        {items.length > 0 ? (
          <div className="grid grid-cols-3 gap-1">
            {items.map((item) => (
              <SavedItemTile
                key={item.slug}
                item={item}
                cover={resolveCover(item, coverMap)}
                collections={collections}
                activeCollectionId={customId}
                onToggleCollection={toggleItemInCollection}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-line px-6 py-12 text-center">
            <p className="text-sm text-paper">No saved items in this collection yet.</p>
            <p className="mt-1 text-xs text-muted">
              Open All posts and use the folder icon on any cover to add it here.
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header matching Instagram Saved */}
      <div className="flex items-center justify-between gap-3 px-1 sm:px-0">
        <p className="text-xs text-muted">Only you can see what you&apos;ve saved</p>
        <button
          type="button"
          onClick={() => setCreating((prev) => !prev)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-lime hover:underline"
        >
          <Plus className="size-3.5" aria-hidden />
          New Collection
        </button>
      </div>

      {creating ? (
        <form
          onSubmit={handleCreate}
          className="mx-1 flex items-center gap-2 rounded-lg border border-line bg-[#141618] p-2.5 sm:mx-0"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={36}
            placeholder="Collection name (e.g. DSA, Exam Prep)"
            aria-label="Collection name"
            className="field min-h-9 flex-1 text-sm"
            autoFocus
          />
          <Button type="submit" size="sm" variant="primary" disabled={!newName.trim()}>
            Create
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setCreating(false)}>
            Cancel
          </Button>
        </form>
      ) : null}

      {bookmarks.length === 0 && collections.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-line/60 px-6 py-16 text-center">
          <Bookmark className="size-10 text-muted/60" aria-hidden />
          <p className="mt-3 text-base font-semibold text-paper">Save</p>
          <p className="mt-1 max-w-xs text-xs text-muted">
            Save articles, videos, and study notes to keep their covers organized here.
          </p>
          <Link
            href="/articles"
            className="mt-5 inline-flex h-9 items-center rounded-lg bg-card px-4 text-xs font-semibold text-paper hover:bg-card/80"
          >
            Browse articles
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 px-1 sm:grid-cols-3 sm:gap-4 sm:px-0">
          {bookmarks.length > 0 ? (
            <CollectionCard
              label="All posts"
              items={bookmarks}
              coverMap={coverMap}
              count={bookmarks.length}
              onClick={() => setView({ type: "all" })}
            />
          ) : null}

          {articleItems.length > 0 ? (
            <CollectionCard
              label="Articles"
              items={articleItems}
              coverMap={coverMap}
              count={articleItems.length}
              onClick={() => setView({ type: "auto", key: "articles", label: "Articles" })}
            />
          ) : null}

          {videoItems.length > 0 ? (
            <CollectionCard
              label="Videos"
              items={videoItems}
              coverMap={coverMap}
              count={videoItems.length}
              onClick={() => setView({ type: "auto", key: "videos", label: "Videos" })}
            />
          ) : null}

          {libraryItems.length > 0 ? (
            <CollectionCard
              label="Notes & papers"
              items={libraryItems}
              coverMap={coverMap}
              count={libraryItems.length}
              onClick={() => setView({ type: "auto", key: "library", label: "Notes & papers" })}
            />
          ) : null}

          {collections.map((col) => {
            const colItems = col.slugs
              .map((slug) => bySlug.get(slug))
              .filter((x): x is SavedResource => Boolean(x));
            return (
              <CollectionCard
                key={col.id}
                label={col.name}
                items={colItems}
                coverMap={coverMap}
                count={colItems.length}
                onClick={() => setView({ type: "custom", id: col.id })}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
