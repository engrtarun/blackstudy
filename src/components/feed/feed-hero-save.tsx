"use client";

import { useSyncExternalStore } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { isBookmarked, subscribeToShelf, toggleBookmark } from "@/lib/shelf";
import { cn } from "@/lib/utils";
import type { FeedHeroSlide } from "./feed-types";

/**
 * Round Save toggle for a hero slide. Shared by the desktop billboard and the
 * phone swipe deck so both breakpoints write the same shelf entry.
 */
export function HeroSaveButton({
  entry,
  variant = "billboard",
}: {
  entry: FeedHeroSlide;
  variant?: "billboard" | "card";
}) {
  const saved = useSyncExternalStore(
    subscribeToShelf,
    () => (entry.save ? isBookmarked(entry.save.slug) : false),
    () => false,
  );
  if (!entry.save) return null;

  const card = variant === "card";

  return (
    <button
      type="button"
      onClick={() => {
        const nowSaved = toggleBookmark(entry.save!);
        toast.success(nowSaved ? "Saved to your Saved shelf." : "Removed from Saved.");
      }}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${entry.title} from Saved` : `Save ${entry.title} for later`}
      className={cn(
        "grid shrink-0 place-items-center transition",
        card
          ? "size-12 rounded-xl border border-white/25 bg-white/10 text-white backdrop-blur-md hover:bg-white/20"
          : "size-10 rounded-full bg-[#2e2e2e] hover:bg-[#3d3d3d] lg:size-14 xl:size-16",
        saved && "text-lime",
        card && saved && "border-lime/50 bg-lime/15",
      )}
    >
      {saved ? (
        <Check className={card ? "size-5" : "size-4 lg:size-6 xl:size-7"} aria-hidden />
      ) : (
        <Plus className={card ? "size-5" : "size-4 lg:size-6 xl:size-7"} aria-hidden />
      )}
    </button>
  );
}
