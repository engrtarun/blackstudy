"use client";

import { useSyncExternalStore } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import posthog from "posthog-js";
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
    const added = toggleBookmark(resource);
    if (added) {
      posthog.capture("resource_bookmarked", {
        resource_slug: resource.slug,
        resource_kind: resource.kind,
        subject_code: resource.subjectCode,
        semester: resource.semester,
      });
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${resource.title} from your shelf` : `Save ${resource.title} to your shelf`}
      title={saved ? "Remove from your shelf" : "Save to your shelf"}
      className={cn(
        "inline-flex select-none items-center justify-center rounded-full border transition-colors duration-150",
        labelled ? "h-10 gap-2 px-4 text-sm font-medium" : "size-10",
        saved
          ? labelled
            ? "border-lime bg-lime text-ink hover:bg-paper"
            : "border-transparent bg-transparent text-lime hover:bg-card"
          : labelled
            ? "border-line bg-transparent text-paper hover:border-paper/40 hover:bg-card"
            : "border-transparent bg-transparent text-muted hover:bg-card hover:text-paper",
        className,
      )}
    >
      {saved ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
      {labelled ? (
        <span>{saved ? "Saved" : "Save"}</span>
      ) : (
        <span className="sr-only" aria-live="polite">
          {hydrated ? (saved ? "Saved" : "Not saved") : ""}
        </span>
      )}
    </button>
  );
}
