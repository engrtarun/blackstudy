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
 * One 16:9 tile in a feed row, laid out like the reference wall: art only, a
 * solid white chip top-right, and title + meta revealed on hover/focus like a
 * Prime Video card. Coverless items print their title on the art itself so the
 * wall is never a grid of anonymous tiles. The art anchor owns the accessible
 * name; the Save button is its sibling so no button ever nests in a link.
 */
export function FeedCard({
  item,
  variant = "standard",
  fluid = false,
  rank,
  onPreview,
}: {
  item: FeedCardItem;
  variant?: "standard" | "portrait";
  /** Fill the parent cell (ranked poster grid) instead of a shelf width. */
  fluid?: boolean;
  /** Phone ranked grid draws the rank on the art, under the card copy. */
  rank?: number;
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
      style={fluid ? { width: "100%" } : undefined}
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
          {item.image && rank ? (
            // Subject covers are low-res landscape banners, so cropping them
            // into a 2:3 poster slices their type in half. Keep the banner
            // whole and sharp at the top, fill the poster behind it with a
            // blurred copy, and print the title underneath (touch screens
            // never get the hover copy).
            <div className="absolute inset-0 bg-[#0a0e0c]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.image}
                alt=""
                aria-hidden
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute inset-0 size-full scale-110 object-cover opacity-35 blur-md"
              />
              <span
                aria-hidden
                className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/45 to-black/85"
              />
              <span className="absolute inset-x-0 top-0 block overflow-hidden border-b border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="aspect-[16/9] w-full object-contain"
                />
              </span>
              <div className="absolute inset-x-2 top-[52%] z-10">
                <p className="line-clamp-2 text-center font-serif text-[0.78rem] leading-[1.16] text-white">
                  {item.title}
                </p>
              </div>
            </div>
          ) : item.image ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.image}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute inset-0 size-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
              {/* Reference behaviour: metadata lives on the art, revealed on
                  hover — the resting wall stays pure artwork. */}
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100"
              />
              <div className="absolute inset-x-3 bottom-3 z-10 pr-10 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
                <span className="line-clamp-2 text-[0.95rem] font-semibold leading-snug text-white">
                  {item.title}
                </span>
                {item.meta ? (
                  <span className="mt-0.5 block truncate text-[11px] text-white/70">
                    {item.meta}
                  </span>
                ) : null}
              </div>
            </>
          ) : rank ? (
            // Ranked phone grid: a poster-like title card instead of the wide
            // shelf card — centered name, tiny meta, rank owns the lower band.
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
              <div className="absolute inset-x-2 top-[42%] z-10 -translate-y-1/2 text-center">
                <p className="line-clamp-3 font-serif text-[0.82rem] leading-[1.14] text-white">
                  {item.title}
                </p>
                {item.meta ? (
                  <p className="mt-1 truncate text-[8px] uppercase tracking-[0.06em] text-white/60">
                    {item.meta}
                  </p>
                ) : null}
              </div>
            </div>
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
                <p className="line-clamp-2 font-serif text-[1.05rem] leading-[1.12] text-white">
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
          {rank ? (
            // Prime's phone ranks sit on the poster itself, behind the card
            // copy — z-5 keeps them above the art but below titles/badges.
            // `leading-none` keeps the line box at least as tall as the
            // glyphs and the inset keeps two-digit ranks inside the tile, so
            // the card's overflow-hidden never slices the number.
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-1 left-1 z-[5] select-none font-sans text-[clamp(44px,20vw,76px)] font-black leading-none text-white/75 [text-shadow:0_2px_10px_rgba(0,0,0,0.55)]"
            >
              {rank}
            </span>
          ) : null}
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
              "absolute bottom-2 right-2 z-20 grid size-8 place-items-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-black/80 focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100",
              saved ? "text-lime opacity-100" : "opacity-0",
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
