"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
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
  const [preview, setPreview] = useState<PreviewState | null>(null);

  useEffect(() => {
    return () => {
      scrollTweenRef.current?.kill();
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
    const track = trackRef.current;
    if (!track) return;
    const trackRect = track.getBoundingClientRect();
    const cardRect = element.getBoundingClientRect();
    const width = Math.min(cardRect.width * 1.55, 560, trackRect.width - 24);
    let left = cardRect.left - trackRect.left;
    // Flip left when a card near the right edge would push the panel off the
    // wall. The panel stays inside the row's width, so it never causes page
    // horizontal overflow.
    if (left + width > trackRect.width - 24) {
      left = Math.max(0, trackRect.width - width - 24);
    }
    setPreview({ item, left, width });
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

      <div className="group/row relative" onMouseLeave={() => setPreview(null)}>
        {/* Track has no `scroll-smooth`: GSAP eases scrollLeft itself, and
            CSS scroll-behavior would fight the tween frame by frame. */}
        <div
          ref={trackRef}
          onScroll={() => setPreview(null)}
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
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => scrollByDirection(-1)}
          aria-label={`Scroll ${label} backwards`}
          className="absolute left-2 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white/90 opacity-0 backdrop-blur-sm transition hover:bg-black/80 hover:text-white focus-visible:opacity-100 group-hover/row:opacity-100 lg:grid"
        >
          <ChevronRight className="size-5 rotate-180" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => scrollByDirection(1)}
          aria-label={`Scroll ${label} forwards`}
          className="absolute right-2 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white/90 opacity-0 backdrop-blur-sm transition hover:bg-black/80 hover:text-white focus-visible:opacity-100 group-hover/row:opacity-100 lg:grid"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>

        {preview ? <FeedPreview {...preview} /> : null}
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
function FeedPreview({ item, left, width }: PreviewState) {
  return (
    <Link
      href={item.href}
      aria-hidden
      tabIndex={-1}
      style={{ left, width }}
      className="absolute top-0 z-40 block overflow-hidden rounded-[6px] bg-[#101010] text-left shadow-[0_40px_120px_-30px_rgba(0,0,0,0.95)] ring-1 ring-white/20"
    >
      <span className="relative block aspect-video overflow-hidden bg-forest">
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
            <span className="font-serif text-xl leading-tight text-white/80">
              {item.title}
            </span>
          </span>
        )}
        <span
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent"
        />
        <span className="absolute left-3 top-3 rounded-[2px] bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-[0.05em] text-black">
          {item.badge ?? item.kind}
        </span>
      </span>

      <span className="block p-4">
        <span className="block text-[0.92rem] font-bold leading-snug text-white">
          {item.title}
        </span>
        {item.meta ? (
          <span className="mt-1 block text-xs text-white/55">{item.meta}</span>
        ) : null}
        {item.description ? (
          <span className="mt-2 line-clamp-2 block text-[13px] leading-relaxed text-white/75">
            {item.description}
          </span>
        ) : null}
        <span className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">
            {item.kind}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-white">
            Open
            <ArrowUpRight className="size-3.5" aria-hidden />
          </span>
        </span>
      </span>
    </Link>
  );
}
