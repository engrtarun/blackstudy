"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import {
  BookOpen,
  CalendarDays,
  Check,
  FileText,
  GraduationCap,
  Layers,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { isBookmarked, subscribeToShelf, toggleBookmark } from "@/lib/shelf";
import { cn } from "@/lib/utils";
import type { FeedCardItem, FeedCardKind } from "./feed-types";

const kindIcon: Record<FeedCardKind, LucideIcon> = {
  article: FileText,
  subject: BookOpen,
  resource: Layers,
  programme: GraduationCap,
  exam: CalendarDays,
};

/** Title-card art for items with no image: label, texture and a kind glyph. */
const kindArt: Record<FeedCardKind, { label: string; gradient: string }> = {
  article: { label: "Article", gradient: "from-[#1c2b23] via-[#0c1712] to-black" },
  subject: { label: "Subject", gradient: "from-[#17382b] via-[#0a1f17] to-black" },
  resource: { label: "Library", gradient: "from-[#172930] via-[#0a161b] to-black" },
  programme: { label: "Programme", gradient: "from-[#262033] via-[#131020] to-black" },
  exam: { label: "Exam", gradient: "from-[#302114] via-[#1a1008] to-black" },
};

/**
 * One 16:9 tile in a feed row, laid out like the reference wall: art with a
 * solid white chip top-right, and title + meta revealed on hover/focus on
 * desktop. Touch screens have no hover, so the copy stays visible there.
 * Coverless items print their title on the art itself so the wall is never a
 * grid of anonymous tiles. The art anchor owns the accessible name; the Save
 * button is its sibling so no button ever nests in a link.
 */
export function FeedCard({
  item,
  variant = "standard",
  onPreview,
}: {
  item: FeedCardItem;
  variant?: "standard" | "portrait";
  onPreview?: (item: FeedCardItem, element: HTMLElement) => void;
}) {
  const saved = useSyncExternalStore(
    subscribeToShelf,
    () => (item.save ? isBookmarked(item.save.slug) : false),
    () => false,
  );
  const Icon = kindIcon[item.kind];

  function handleSave() {
    if (!item.save) return;
    const nowSaved = toggleBookmark(item.save);
    toast.success(nowSaved ? "Saved to your Saved shelf." : "Removed from Saved.");
  }

  return (
    <div
      className={cn(
        "group min-w-0 shrink-0 snap-start",
        variant === "portrait" ? "feed-card--portrait" : "feed-card",
      )}
      onMouseEnter={(event) => onPreview?.(item, event.currentTarget)}
    >
      {/* The art is a dark canvas with light chrome, so it keeps the dark
          palette lock and a reference-style outline on hover. */}
      <div
        data-theme-lock="dark"
        className={cn(
          "relative overflow-hidden rounded-[4px] bg-forest ring-1 ring-white/0 transition duration-200 group-hover:ring-white/70 group-focus-within:ring-white/70",
          variant === "portrait" ? "aspect-[2/3]" : "aspect-video",
        )}
      >
        <Link
          href={item.href}
          aria-label={`Open ${item.title}`}
          className="absolute inset-0 z-10 block rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
        >
          {item.image ? (
            <>
              {/* Subject covers are wide banners with type printed right up to
                  their edges. Contain them so the whole cover is legible; a
                  blurred copy fills the letterbox instead of bare black. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.image}
                alt=""
                aria-hidden
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute inset-0 size-full scale-110 object-cover opacity-30 blur-md"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.image}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute inset-0 size-full object-contain transition-transform duration-500 ease-out group-hover:scale-[1.02]"
              />
              {/* Desktop: metadata lives on the art, revealed on hover so the
                  resting wall stays pure artwork. Touch screens have no
                  hover, so the copy stays visible below `lg`. */}
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent opacity-100 transition-opacity duration-200 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100"
              />
              <div className="absolute inset-x-3 bottom-3 z-10 pr-10 opacity-100 transition-opacity duration-200 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
                <span className="line-clamp-2 text-[0.82rem] font-semibold leading-snug text-white">
                  {item.title}
                </span>
                {item.meta ? (
                  <span className="mt-0.5 block truncate text-[10px] text-white/70">
                    {item.meta}
                  </span>
                ) : null}
              </div>
            </>
          ) : (
            // No cover: an editorial title card instead of a dead black tile —
            // dotted texture, kind label, the item's own title, kind glyph.
            <div
              className={cn(
                "absolute inset-0 bg-gradient-to-br",
                kindArt[item.kind].gradient,
              )}
            >
              <div aria-hidden className="dot-grid absolute inset-0 opacity-60" />
              <div
                aria-hidden
                className="absolute inset-0 bg-[radial-gradient(120%_90%_at_12%_0%,rgba(255,255,255,0.09),transparent_62%)]"
              />
              <span className="label absolute left-3 top-3 z-10 text-lime/70">
                {kindArt[item.kind].label}
              </span>
              <span className="absolute inset-0 grid place-items-center">
                <span className="grid size-10 place-items-center rounded-full border border-paper/15 bg-black/20">
                  <Icon className="size-4 text-paper/45" aria-hidden strokeWidth={1.5} />
                </span>
              </span>
              <div className="absolute inset-x-3 bottom-3 z-10 pr-10">
                <p className="line-clamp-2 font-serif text-[0.9rem] leading-[1.14] text-white">
                  {item.title}
                </p>
                {item.meta ? (
                  <p className="mt-1 truncate text-[10px] uppercase tracking-[0.08em] text-white/55">
                    {item.meta}
                  </p>
                ) : null}
              </div>
            </div>
          )}
          {item.badge ? (
            <span className="absolute right-1.5 top-1.5 z-10 rounded-[2px] bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-[0.05em] text-black">
              {item.badge}
            </span>
          ) : null}
        </Link>
        {item.save ? (
          <button
            type="button"
            onClick={handleSave}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${item.title} from Saved` : `Save ${item.title} for later`}
            className={cn(
              "absolute bottom-2 right-2 z-20 grid size-8 place-items-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-black/80",
              saved
                ? "text-lime opacity-100"
                : "opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100",
            )}
          >
            {saved ? (
              <Check className="size-4" aria-hidden />
            ) : (
              <Plus className="size-4" aria-hidden />
            )}
          </button>
        ) : null}
      </div>
    </div>
  );
}
