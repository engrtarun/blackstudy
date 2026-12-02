"use client";

import { useSyncExternalStore } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { isBookmarked, subscribeToShelf, toggleBookmark, type SavedResource } from "@/lib/shelf";

export function BookmarkButton({
  resource,
  className,
  labelled = false,
}: {
  resource: Omit<SavedResource, "savedAt">;
  className?: string;
  labelled?: boolean;
}) {
  // Server renders "not saved"; the client snapshot replaces it after
  // hydration, so no setState-in-effect is needed for the first read.
  const saved = useSyncExternalStore(
    subscribeToShelf,
    () => isBookmarked(resource.slug),
    () => false,
  );
  const hydrated = useSyncExternalStore(
    subscribeToShelf,
    () => true,
    () => false,
  );

  // toggleBookmark writes localStorage and dispatches the shelf event, which
  // the subscription above turns into a re-read; no local state needed.
  function onClick() {
    toggleBookmark(resource);
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${resource.title} from your shelf` : `Save ${resource.title} to your shelf`}
      title={saved ? "Remove from your shelf" : "Save to your shelf"}
      className={cn(
        "inline-flex items-center gap-2 rounded-sm border px-2.5 py-2 text-xs transition-colors",
        saved
          ? "border-lime/40 bg-lime/10 text-lime"
          : "border-line text-muted hover:border-paper/40 hover:text-paper",
        className,
      )}
    >
      {saved ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
      {labelled ? (
        <span className="label">{saved ? "Saved" : "Save"}</span>
      ) : (
        <span className="sr-only" aria-live="polite">
          {hydrated ? (saved ? "Saved" : "Not saved") : ""}
        </span>
      )}
    </button>
  );
}
