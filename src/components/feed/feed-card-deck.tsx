"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MoveHorizontal, Play } from "lucide-react";
import gsap from "gsap";
import { resolveSwipeIndex } from "@/lib/hero-swipe";
import { HeroSaveButton } from "./feed-hero-save";
import type { FeedHeroSlide } from "./feed-types";

const INTERVAL_MS = 7000;
const GUTTER = "var(--feed-gutter)";
/** Distance the finger travels before a press becomes a horizontal drag. */
const AXIS_LOCK_PX = 6;
/** How far the two cards behind sit from the front card, and their scale. */
const STACK_X = 26;
const STACK_Y = 12;
const STACK_SCALE = 0.955;
const DIM_OPACITY = 0.45;

type DragState = {
  active: boolean;
  card: HTMLElement | null;
  startX: number;
  startY: number;
  axis: "x" | "y" | null;
  lastX: number;
  lastT: number;
  velocityX: number;
};

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Phone-only "For you" card deck, built from the JioHotstar reference
 * (`references/Feed/card4phoneview.jpg` + `card4image in swipe time phone
 * view.jpg`): the slides are a *stack*, not a flat rail. The active card sits
 * on top; the previous and next cards peek out from behind at ±26px, scaled
 * 0.955 and dimmed. The front card follows the finger with a slight rotation,
 * and a past-threshold release flings it off-screen while the card underneath
 * rises into place. GSAP owns every transform; a 7s tick advances the stack
 * until the reader touches it.
 *
 * Lives in the /feed wall after "Continue reading" (the billboard hero above
 * is untouched) and renders below `lg` only.
 */
export function FeedCardDeck({ slides }: { slides: FeedHeroSlide[] }) {
  const [index, setIndex] = useState(0);
  // One touch is enough: the deck stops auto-advancing for the session.
  const [paused, setPaused] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const indexRef = useRef(0);
  const suppressClick = useRef(false);
  const dragRef = useRef<DragState>({
    active: false,
    card: null,
    startX: 0,
    startY: 0,
    axis: null,
    lastX: 0,
    lastT: 0,
    velocityX: 0,
  });

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  // Auto-advance until the reader takes over.
  useEffect(() => {
    if (slides.length < 2 || paused || prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, slides.length, index]);

  // Lay the stack out for the current index. A card that was just flung off
  // (opacity 0) snaps into its new slot instead of sweeping back across.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const reduced = prefersReducedMotion();
    const cards = Array.from(stage.querySelectorAll<HTMLElement>("[data-deck-card]"));

    cards.forEach((card, i) => {
      const rel = i - index;
      const dim = card.querySelector<HTMLElement>("[data-deck-dim]");

      let target: gsap.TweenVars;
      if (rel === 0) {
        target = { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, zIndex: 30 };
      } else if (rel === 1 || rel === -1) {
        target = {
          x: rel * STACK_X,
          y: STACK_Y,
          scale: STACK_SCALE,
          rotate: 0,
          opacity: 1,
          zIndex: 20,
        };
      } else {
        target = {
          x: rel > 0 ? STACK_X * 2 : -STACK_X * 2,
          y: STACK_Y * 1.6,
          scale: 0.9,
          rotate: 0,
          opacity: 0,
          zIndex: 10,
        };
      }

      const wasFlung = Number(gsap.getProperty(card, "opacity")) < 0.5;
      if (reduced || wasFlung) gsap.set(card, target);
      else gsap.to(card, { ...target, duration: 0.55, ease: "power3.out", overwrite: "auto" });

      if (dim) {
        const dimTo = rel === 0 ? 0 : DIM_OPACITY;
        if (reduced || wasFlung) gsap.set(dim, { opacity: dimTo });
        else gsap.to(dim, { opacity: dimTo, duration: 0.45, overwrite: "auto" });
      }

      card.setAttribute("aria-hidden", rel === 0 ? "false" : "true");
      card.style.pointerEvents = rel === 0 ? "auto" : "none";
    });
  }, [index, slides.length]);

  const springBack = (card: HTMLElement) => {
    if (prefersReducedMotion()) {
      gsap.set(card, { x: 0, rotate: 0, scale: 1 });
      return;
    }
    gsap.to(card, { x: 0, rotate: 0, scale: 1, duration: 0.55, ease: "power3.out" });
  };

  const onPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    const card = event.currentTarget;
    if (Number(card.dataset.deckCard) !== indexRef.current) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    setPaused(true);
    gsap.killTweensOf(card);
    suppressClick.current = false;
    dragRef.current = {
      active: true,
      card,
      startX: event.clientX,
      startY: event.clientY,
      axis: null,
      lastX: event.clientX,
      lastT: event.timeStamp,
      velocityX: 0,
    };
    try {
      card.setPointerCapture(event.pointerId);
    } catch {
      // Older browsers keep dragging while the pointer stays over the card.
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag.active || !drag.card) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    if (!drag.axis) {
      if (Math.abs(dx) < AXIS_LOCK_PX && Math.abs(dy) < AXIS_LOCK_PX) return;
      drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (drag.axis === "y") {
        // Vertical intent: hand the gesture back to the page.
        drag.active = false;
        return;
      }
      suppressClick.current = true;
    }
    if (drag.axis !== "x") return;

    const now = event.timeStamp;
    const elapsed = now - drag.lastT;
    if (elapsed > 0) drag.velocityX = (event.clientX - drag.lastX) / elapsed;
    drag.lastX = event.clientX;
    drag.lastT = now;

    const rotate = gsap.utils.clamp(-12, 12, dx * 0.045);
    gsap.set(drag.card, {
      x: dx,
      rotate,
      scale: 1 - Math.min(Math.abs(dx) / 1800, 0.02),
    });
  };

  const settle = () => {
    const drag = dragRef.current;
    const card = drag.card;
    drag.active = false;
    if (!card) return;

    const width = card.getBoundingClientRect().width || 1;
    if (drag.axis !== "x") {
      springBack(card);
      return;
    }

    const dx = drag.lastX - drag.startX;
    const next = resolveSwipeIndex({
      index: indexRef.current,
      count: slides.length,
      offsetX: dx,
      step: width,
      velocityX: drag.velocityX,
    });

    if (next === indexRef.current) {
      springBack(card);
      return;
    }
    if (prefersReducedMotion()) {
      setIndex(next);
      return;
    }

    const direction = next > indexRef.current ? 1 : -1;
    gsap.to(card, {
      x: direction * (width * 1.25),
      y: 8,
      rotate: direction * 18,
      opacity: 0,
      duration: 0.3,
      ease: "power2.in",
      onComplete: () => setIndex(next),
    });
  };

  if (slides.length === 0) return null;

  return (
    <section aria-roledescription="carousel" aria-label="For you" className="lg:hidden">
      <div
        style={{ paddingInline: GUTTER }}
        className="mb-3 flex items-center justify-between gap-3"
      >
        <h2 className="min-w-0 text-[1.1rem] font-bold leading-tight tracking-[-0.015em] text-paper">
          For you
        </h2>
        <span className="inline-flex items-center gap-1 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-paper/45">
          <MoveHorizontal className="size-3.5" aria-hidden />
          Swipe
        </span>
      </div>

      <div
        ref={stageRef}
        aria-live={paused ? "polite" : "off"}
        className="relative h-[clamp(430px,64vh,560px)]"
      >
        {slides.map((entry, i) => (
          <article
            key={entry.id}
            data-deck-card={i}
            data-deck-slot={
              i === index ? "front" : i === index + 1 ? "next" : i === index - 1 ? "prev" : "far"
            }
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${slides.length}: ${entry.title}`}
            aria-hidden={i !== index}
            inert={i !== index}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={settle}
            onPointerCancel={() => {
              const card = dragRef.current.card;
              dragRef.current.active = false;
              if (card) springBack(card);
            }}
            onClickCapture={(event) => {
              if (!suppressClick.current) return;
              suppressClick.current = false;
              event.preventDefault();
              event.stopPropagation();
            }}
            className="absolute inset-y-0 left-[7vw] right-[7vw] touch-pan-y select-none overflow-hidden rounded-2xl bg-black shadow-[0_28px_60px_-22px_rgba(0,0,0,0.9)] will-change-transform"
          >
            {entry.image ? (
              <>
                {/* Keep the wide cover whole at the top of the tall card —
                    cover-fit would slice the type printed on its edges — and
                    fill the rest with a blurred copy of the same art. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={entry.image}
                  alt=""
                  aria-hidden
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="pointer-events-none absolute inset-0 size-full scale-110 object-cover opacity-35 blur-md"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={entry.image}
                  alt=""
                  referrerPolicy="no-referrer"
                  loading={i === index ? "eager" : "lazy"}
                  fetchPriority={i === index ? "high" : "low"}
                  decoding="async"
                  draggable={false}
                  className="pointer-events-none absolute inset-x-0 top-0 aspect-[16/9] w-full object-contain"
                />
              </>
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-forest via-ink to-black" />
            )}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/45 to-transparent"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black via-black/75 to-transparent"
            />

            {entry.eyebrow ? (
              <span className="pointer-events-none absolute left-3 top-3 rounded-full border border-white/20 bg-black/45 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/90 backdrop-blur-sm">
                {entry.eyebrow}
              </span>
            ) : null}

            <div className="pointer-events-none absolute inset-0 flex flex-col justify-end p-4">
              <Link
                href={entry.href}
                className="pointer-events-auto line-clamp-3 font-serif text-[1.3rem] leading-[1.14] tracking-[-0.02em] text-white"
              >
                {entry.title}
              </Link>
              {entry.meta ? (
                <p className="mt-1.5 line-clamp-1 text-[11px] text-white/65">{entry.meta}</p>
              ) : null}
              <div className="mt-3 flex items-center gap-2">
                <Link
                  href={entry.href}
                  className="pointer-events-auto flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-white text-sm font-bold text-black shadow-[0_10px_30px_-16px_rgba(0,0,0,0.9)] transition hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Play className="size-4 fill-current" aria-hidden />
                  {entry.cta}
                </Link>
                <HeroSaveButton entry={entry} variant="card" />
              </div>
            </div>

            {/* Dim layer for the cards behind the front one. */}
            <div
              aria-hidden
              data-deck-dim
              className="pointer-events-none absolute inset-0 bg-black opacity-0"
            />
          </article>
        ))}
      </div>
    </section>
  );
}
