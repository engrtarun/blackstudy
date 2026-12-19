"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { isBookmarked, subscribeToShelf, toggleBookmark } from "@/lib/shelf";
import { cn } from "@/lib/utils";
import type { FeedCardItem } from "./feed-types";

const SUBTYPE_BADGE: Record<string, string> = {
  note: "bg-emerald-400 text-black",
  paper: "bg-amber-300 text-black",
  video: "bg-sky-400 text-black",
  resource: "bg-violet-300 text-black",
};

const SUBTYPE_LABEL: Record<string, string> = {
  note: "Note",
  paper: "Paper",
  video: "Video",
  resource: "Book",
};

/**
 * Lightweight bottom-sheet / modal quick preview for phone users (and keyboard
 * / info-button triggers). Keeps the Save action and summary one tap away
 * without leaving the current shelf.
 */
export function FeedQuickPreview({
  item,
  onClose,
}: {
  item: FeedCardItem;
  onClose: () => void;
}) {
  const saved = useSyncExternalStore(
    subscribeToShelf,
    () => (item.save ? isBookmarked(item.save.slug) : false),
    () => false,
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  function handleSave() {
    if (!item.save) return;
    const nowSaved = toggleBookmark(item.save);
    toast.success(nowSaved ? "Saved to your Saved shelf." : "Removed from Saved.");
  }

  const badgeClass =
    item.resourceKind && SUBTYPE_BADGE[item.resourceKind]
      ? SUBTYPE_BADGE[item.resourceKind]
      : "bg-white text-black";
  const badgeText =
    item.resourceKind && SUBTYPE_LABEL[item.resourceKind]
      ? SUBTYPE_LABEL[item.resourceKind]
      : (item.badge ?? item.kind);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feed-quick-preview-title"
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
    >
      <button
        type="button"
        aria-label="Close preview"
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
      />
      <div
        data-theme-lock="dark"
        className="relative z-10 w-full max-w-md overflow-hidden rounded-t-2xl border border-white/15 bg-[#111512] text-paper shadow-2xl sm:rounded-2xl"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/20 sm:hidden" aria-hidden />
        <div className="relative mt-2 aspect-video w-full overflow-hidden bg-forest sm:mt-0">
          {item.image ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.image}
                alt=""
                aria-hidden
                className="absolute inset-0 size-full scale-110 object-cover opacity-30 blur-md"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.image}
                alt=""
                className="absolute inset-0 size-full object-contain"
              />
            </>
          ) : (
            <div className="dot-grid flex size-full items-center justify-center bg-gradient-to-br from-[#1c2b23] via-[#0c1712] to-black p-6 text-center">
              <p className="font-serif text-xl leading-tight text-white/85">{item.title}</p>
            </div>
          )}
          <div
            aria-hidden
            className="absolute inset-0 bg-gradient-to-t from-[#111512] via-black/20 to-transparent"
          />
          <span
            className={cn(
              "absolute left-3 top-3 rounded-[3px] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em]",
              badgeClass,
            )}
          >
            {badgeText}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-black/65 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/85 hover:text-white"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div>
            <h2
              id="feed-quick-preview-title"
              className="font-sans text-lg font-bold leading-snug text-white"
            >
              {item.title}
            </h2>
            {item.meta ? (
              <p className="mt-1 text-xs font-medium text-white/55">{item.meta}</p>
            ) : null}
          </div>

          {item.description ? (
            <p className="text-sm leading-relaxed text-white/75">{item.description}</p>
          ) : null}

          <div className="flex items-center gap-2.5 pt-1">
            <Link
              href={item.href}
              onClick={onClose}
              className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-lime px-4 text-sm font-bold text-black transition-colors hover:bg-lime/90"
            >
              Open
              <ArrowUpRight className="size-4" aria-hidden />
            </Link>
            {item.save ? (
              <button
                type="button"
                onClick={handleSave}
                aria-pressed={saved}
                className={cn(
                  "inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border px-4 text-sm font-semibold transition-colors",
                  saved
                    ? "border-lime/50 bg-lime/10 text-lime"
                    : "border-white/15 bg-white/5 text-white hover:bg-white/10",
                )}
              >
                {saved ? (
                  <>
                    <Check className="size-4" aria-hidden />
                    Saved
                  </>
                ) : (
                  <>
                    <Plus className="size-4" aria-hidden />
                    Save
                  </>
                )}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
