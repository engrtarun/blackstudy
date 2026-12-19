"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, Trash2 } from "lucide-react";
import {
  clearBookmarks,
  getBookmarksSnapshot,
  getRecentSnapshot,
  getServerShelfSnapshot,
  removeBookmark,
  subscribeToShelf,
  type SavedResource,
} from "@/lib/shelf";
import { kindLabel } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/section";

export function ShelfRow({
  item,
  onRemove,
}: {
  item: SavedResource;
  onRemove?: (slug: string) => void;
}) {
  const isArticle = item.kind === "article";
  const href = isArticle ? `/articles/${item.slug}` : `/library/${item.slug}`;
  const metaLine = isArticle
    ? item.subjectCode && item.subjectCode !== "General"
      ? `Article · ${item.subjectCode}`
      : "Article"
    : `${kindLabel(item.kind)} · Sem ${item.semester}`;

  return (
    <li className="group flex items-start justify-between gap-4 border-t border-line py-5">
      <div className="min-w-0">
        <p className="label mb-1.5 text-muted">{metaLine}</p>
        <Link
          href={href}
          className="font-serif text-xl text-paper transition-colors hover:text-lime"
        >
          {item.title}
        </Link>
        <p className="mt-1 text-sm text-muted">
          {isArticle ? item.subjectName : `${item.subjectCode} · ${item.subjectName}`}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Link
          href={href}
          aria-label={`Open ${item.title}`}
          className="rounded-sm border border-transparent p-2 text-muted hover:border-line hover:text-lime"
        >
          <ArrowUpRight className="size-4" aria-hidden />
        </Link>
        {onRemove ? (
          <button
            type="button"
            onClick={() => onRemove(item.slug)}
            aria-label={`Remove ${item.title} from your shelf`}
            className="rounded-sm border border-transparent p-2 text-muted hover:border-line hover:text-paper"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>
    </li>
  );
}

export function ShelfView() {
  // Snapshots come from the shelf store; the server renders the empty
  // skeleton and the client snapshot replaces it right after hydration.
  const bookmarks = useSyncExternalStore(subscribeToShelf, getBookmarksSnapshot, getServerShelfSnapshot);
  const recent = useSyncExternalStore(subscribeToShelf, getRecentSnapshot, getServerShelfSnapshot);
  const hydrated = useSyncExternalStore(
    subscribeToShelf,
    () => true,
    () => false,
  );

  if (!hydrated) {
    return (
      <div className="space-y-3" aria-hidden>
        <div className="h-16 animate-pulse rounded-sm bg-card" />
        <div className="h-16 animate-pulse rounded-sm bg-card" />
      </div>
    );
  }

  if (bookmarks.length === 0 && recent.length === 0) {
    return (
      <EmptyState
        title="Your shelf is empty"
        description="Bookmarks and recently opened material live in this browser only. No account, no server copy."
        action={
          <Link href="/feed/resources" className="label text-lime underline underline-offset-4">
            Browse resources
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-14">
      <section aria-labelledby="bookmarks-heading">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id="bookmarks-heading" className="font-serif text-2xl text-paper">
              Saved for later
            </h2>
            <p className="mt-1 text-sm text-muted">
              {bookmarks.length === 0 ? "Nothing saved yet." : `${bookmarks.length} saved in this browser.`}
            </p>
          </div>
          {bookmarks.length > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => clearBookmarks()}>
              Clear all
            </Button>
          ) : null}
        </div>
        {bookmarks.length > 0 ? (
          <ul className="mt-5 border-b border-line">
            {bookmarks.map((item) => (
              <ShelfRow key={item.slug} item={item} onRemove={removeBookmark} />
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-sm border border-dashed border-line px-4 py-8 text-sm text-muted">
            Use the Save button on any resource or article to keep it here.
          </p>
        )}
      </section>

      <section aria-labelledby="recent-heading">
        <div className="flex items-center gap-2">
          <Clock className="size-4 text-muted" aria-hidden />
          <h2 id="recent-heading" className="font-serif text-2xl text-paper">
            Recently opened
          </h2>
        </div>
        {recent.length > 0 ? (
          <ul className="mt-4 border-b border-line">
            {recent.map((item) => (
              <ShelfRow key={item.slug} item={item} />
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">Pages you open will appear here, up to ten.</p>
        )}
      </section>
    </div>
  );
}
