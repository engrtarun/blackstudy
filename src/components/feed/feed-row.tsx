"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, ChevronRight, Play, Plus, Share2 } from "lucide-react";
import { toast } from "sonner";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { isBookmarked, subscribeToShelf, toggleBookmark } from "@/lib/shelf";
import { FeedCard } from "./feed-card";
import type { FeedCardItem } from "./feed-types";
import { cn } from "@/lib/utils";

gsap.registerPlugin(ScrollTrigger);

// Shared with the hero so the left edge is one continuous 5% line. The token
// lets the phone breakpoint tighten it to the reference app's 16px edge.
const GUTTER = "var(--feed-gutter)";

type RowVariant = "standard" | "portrait" | "ranked";

type PreviewState = {
  item: FeedCardItem;
  left: number;
  width: number;
};

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * A Prime Video-style horizontal shelf: header with an inline See more link,
 * snap-scrolling cards, edge arrows that appear on hover. GSAP owns the
 * motion — a staggered reveal when the row first enters the viewport and an
 * eased scrollLeft tween for the arrows; both stand down under
 * prefers-reduced-motion.
 *
 * `ranked` adds the oversized hollow rank number from the Top 10 rail, and
 * `portrait` switches the same card to the tall 2:3 poster used for ebooks.
 * Hovering a landscape card opens the reference-style expanded preview above
 * the track: a larger art frame plus a metadata panel, rendered outside the
 * scroller so the row's overflow cannot clip it.
 */
export function FeedRow({
  label,
  href,
  items,
  className,
  variant = "standard",
}: {
  label: string;
  href?: string;
  items: FeedCardItem[];
  className?: string;
  variant?: RowVariant;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  // GSAP's React guidance: tweens created inside event handlers are NOT
  // auto-recorded by gsap.context(), so we track the arrow tween ourselves
  // and kill it on unmount (and before starting the next one).
  const scrollTweenRef = useRef<gsap.core.Tween | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);

  function clearPreviewTimers() {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      scrollTweenRef.current?.kill();
      clearPreviewTimers();
    };
  }, []);

  useEffect(() => {
    if (items.length === 0 || prefersReducedMotion()) return;
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;

    const context = gsap.context(() => {
      gsap.from(section.querySelectorAll("[data-row-reveal]"), {
        y: 34,
        opacity: 0,
        duration: 0.6,
        stagger: 0.06,
        ease: "power2.out",
        scrollTrigger: { trigger: section, start: "top 88%", once: true },
      });
    }, section);
    return () => context.revert();
    // Items only change by remounting this row (rows are keyed per query).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function scrollByDirection(direction: 1 | -1) {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    const target = gsap.utils.clamp(
      0,
      max,
      track.scrollLeft + direction * Math.round(track.clientWidth * 0.85),
    );
    if (prefersReducedMotion()) {
      track.scrollLeft = target;
      return;
    }
    scrollTweenRef.current?.kill();
    scrollTweenRef.current = gsap.to(track, {
      scrollLeft: target,
      duration: 0.6,
      ease: "power2.inOut",
      overwrite: "auto",
    });
  }

  function showPreview(item: FeedCardItem, element: HTMLElement) {
    if (variant === "portrait") return;
    if (
      typeof window !== "undefined" &&
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }
    clearPreviewTimers();
    openTimerRef.current = window.setTimeout(() => {
      const track = trackRef.current;
      if (!track) return;
      const trackRect = track.getBoundingClientRect();
      const cardRect = element.getBoundingClientRect();
      const width = Math.min(Math.max(cardRect.width * 1.48, 340), 460, trackRect.width - 24);
      // Center the expanded card over the hovered tile like Zee5, clamped to track bounds.
      let left = cardRect.left - trackRect.left - (width - cardRect.width) / 2;
      left = Math.max(12, Math.min(left, trackRect.width - width - 12));
      setPreview({ item, left, width });
    }, 320);
  }

  function scheduleClosePreview() {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setPreview(null);
    }, 120);
  }

  function keepPreviewOpen() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  if (items.length === 0) return null;

  return (
    <section ref={sectionRef} aria-label={label} className={cn("relative", className)}>
      <div
        data-row-reveal
        style={{ paddingInline: GUTTER }}
        className="mb-3 flex items-center justify-between gap-3 lg:mb-4 lg:flex-wrap lg:items-baseline lg:justify-start lg:gap-x-12"
      >
        <h2 className="min-w-0 text-[1rem] font-bold leading-tight tracking-[-0.015em] text-paper md:text-[1.15rem] lg:text-[1.3rem]">
          {label}
        </h2>
        {href ? (
          <Link
            href={href}
            aria-label={`See all: ${label}`}
            className="group -m-1.5 inline-flex shrink-0 items-center justify-center gap-1 p-1.5 text-[0.78rem] font-semibold text-paper/90 transition-colors hover:text-lime md:text-[0.9rem] lg:m-0 lg:p-0 lg:text-[1.05rem]"
          >
            <span className="sr-only lg:not-sr-only">See more</span>
            <ChevronRight
              className="size-5 transition-transform group-hover:translate-x-0.5 lg:size-5"
              aria-hidden
            />
          </Link>
        ) : null}
      </div>

      <div className="group/row relative" onMouseLeave={scheduleClosePreview}>
        {/* Track has no `scroll-smooth`: GSAP eases scrollLeft itself, and
            CSS scroll-behavior would fight the tween frame by frame. */}
        <div
          ref={trackRef}
          onScroll={() => {
            clearPreviewTimers();
            setPreview(null);
          }}
          style={{
            paddingInline: GUTTER,
            scrollPaddingLeft: GUTTER,
          }}
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:gap-5"
        >
          {items.map((item, index) => (
            <div
              key={item.id}
              className={cn(
                "flex shrink-0 snap-start",
                variant === "ranked" && "items-center",
              )}
            >
              {variant === "ranked" ? (
                // Same ghost rank on every width, always on the black canvas
                // beside the card — on the phone it used to sit inside the
                // blurred art and wash out.
                <span
                  aria-hidden
                  className="-mr-6 select-none font-sans text-[clamp(76px,20vw,128px)] font-black leading-[0.62] text-white/15 lg:-mr-10 lg:text-[clamp(96px,9.6vw,184px)]"
                >
                  {index + 1}
                </span>
              ) : null}
              <FeedCard
                item={item}
                variant={variant === "portrait" ? "portrait" : "standard"}
                onPreview={variant === "portrait" ? undefined : showPreview}
                onPreviewLeave={variant === "portrait" ? undefined : scheduleClosePreview}
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => scrollByDirection(-1)}
          aria-label={`Scroll ${label} backwards`}
          className="absolute left-2 top-1/2 z-30 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white/90 opacity-0 backdrop-blur-sm transition hover:bg-black/85 hover:text-white focus-visible:opacity-100 [@media(hover:hover)]:group-hover/row:opacity-100 lg:grid"
        >
          <ChevronRight className="size-5 rotate-180" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => scrollByDirection(1)}
          aria-label={`Scroll ${label} forwards`}
          className="absolute right-2 top-1/2 z-30 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white/90 opacity-0 backdrop-blur-sm transition hover:bg-black/85 hover:text-white focus-visible:opacity-100 [@media(hover:hover)]:group-hover/row:opacity-100 lg:grid"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>

        {preview ? (
          <FeedPreview
            {...preview}
            onEnter={keepPreviewOpen}
            onLeave={scheduleClosePreview}
          />
        ) : null}
      </div>
    </section>
  );
}

/**
 * The hover-expanded card. It repeats the art at a larger size with the
 * reference's lower metadata block. It is a convenience for pointer users —
 * the underlying card remains the accessible control — so the panel is
 * removed from the accessibility tree and out of the tab order.
 */
function FeedPreview({
  item,
  left,
  width,
  onEnter,
  onLeave,
}: PreviewState & { onEnter: () => void; onLeave: () => void }) {
  const saved = useSyncExternalStore(
    subscribeToShelf,
    () => (item.save ? isBookmarked(item.save.slug) : false),
    () => false,
  );

  function handleSave() {
    if (!item.save) return;
    const nowSaved = toggleBookmark(item.save);
    toast.success(nowSaved ? "Saved to your Saved shelf." : "Removed from Saved.");
  }

  async function handleShare() {
    const url =
      typeof window !== "undefined" ? new URL(item.href, window.location.origin).toString() : item.href;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard.");
    } catch {
      toast.error("Could not copy link.");
    }
  }

  return (
    <div
      data-theme-lock="dark"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      style={{ left, width }}
      className="absolute -top-6 z-40 overflow-hidden rounded-xl border border-white/15 bg-[#121619] text-left shadow-[0_28px_80px_-20px_rgba(0,0,0,0.95)]"
    >
      <Link href={item.href} className="relative block aspect-video overflow-hidden bg-forest">
        {item.image ? (
          <>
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
              className="absolute inset-0 size-full object-contain"
            />
          </>
        ) : (
          <span className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[#1c2b23] via-[#0c1712] to-black px-6 text-center">
            <span className="font-serif text-xl leading-tight text-white/85">
              {item.title}
            </span>
          </span>
        )}
        <span
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-[#121619]/75 via-transparent to-transparent"
        />
      </Link>

      {/* Zee5-inspired crisp action + metadata drawer below art */}
      <div className="space-y-2.5 p-4">
        <div>
          <Link
            href={item.href}
            className="line-clamp-1 text-[0.98rem] font-bold leading-snug text-white hover:text-lime"
          >
            {item.title}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-white/60">
            {item.meta ? <span>{item.meta}</span> : null}
            {item.badge ? (
              <span className="rounded-[3px] border border-white/25 px-1.5 py-px text-[10px] font-semibold uppercase tracking-[0.04em] text-white/90">
                {item.badge}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <Link
            href={item.href}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-white px-4 text-xs font-bold text-black transition hover:bg-white/90"
          >
            <Play className="size-3.5 fill-current" aria-hidden />
            Open
          </Link>
          {item.save ? (
            <button
              type="button"
              onClick={handleSave}
              aria-pressed={saved}
              aria-label={saved ? `Remove ${item.title} from Saved` : `Save ${item.title}`}
              className={cn(
                "grid size-9 place-items-center rounded-md border transition",
                saved
                  ? "border-lime/50 bg-lime/10 text-lime"
                  : "border-white/15 bg-white/[0.06] text-white hover:bg-white/15",
              )}
            >
              {saved ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label={`Copy link to ${item.title}`}
            className="grid size-9 place-items-center rounded-md border border-white/15 bg-white/[0.06] text-white/85 transition hover:bg-white/15 hover:text-white"
          >
            <Share2 className="size-3.5" aria-hidden />
          </button>
        </div>

        {item.description ? (
          <p className="line-clamp-2 text-[12px] leading-relaxed text-white/65">
            {item.description}
          </p>
        ) : null}
      </div>
    </div>
  );
}
