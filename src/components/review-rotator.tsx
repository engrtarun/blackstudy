"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Stars } from "@/components/stars";
import { AuthorBadge } from "@/components/ui/author-badge";
import { AvatarCycle } from "@/components/ui/avatar-cycle";
import { pickRealisticSeedAvatar } from "@/lib/avatars";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { initials } from "@/lib/utils";

/** How long a review stays put before the next one takes over. */
const HOLD_MS = 4600;
const FADE_MS = 550;

export type ReviewEntry = {
  id: string;
  name: string;
  rating: number;
  course: string | null;
  body: string;
  resourceSlug: string | null;
  resourceTitle: string | null;
  date: string;
  avatarUrl?: string | null;
  avatarUrlSecondary?: string | null;
  verified?: boolean;
  yellow?: boolean;
  authorUsername?: string | null;
  /** Seeded starter copy, used only to fill the home rotator until enough
   *  approved reviews exist. Kept on the entry so it is easy to find. */
  sample?: boolean;
};

/**
 * Home-page reviews: one quote visible at a time, cross-fading to the next so
 * only a single review ever changes. All quotes stay in the DOM stacked in one
 * grid cell, so the block never changes height mid-loop and nothing below it
 * jumps. Inactive quotes are `inert` — hidden from focus and from screen
 * readers. Reduced motion falls back to the plain static list.
 */
export function ReviewRotator({ items }: { items: ReviewEntry[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [hoverable, setHoverable] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => {
      setReduced(motion.matches);
      setHoverable(pointer.matches);
    };
    sync();
    motion.addEventListener("change", sync);
    pointer.addEventListener("change", sync);
    return () => {
      motion.removeEventListener("change", sync);
      pointer.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if (reduced || paused || items.length < 2) return;
    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % items.length),
      HOLD_MS + FADE_MS,
    );
    return () => window.clearInterval(timer);
  }, [reduced, paused, items.length]);

  if (items.length === 0) return null;

  // Reduced motion: a short static list, not all 30 quotes. The section's
  // "Read all reviews" link carries the rest.
  if (reduced) {
    return (
      <div className="mt-8 border-t border-line">
        {items.slice(0, 6).map((review) => (
          <ReviewFigure key={review.id} review={review} />
        ))}
      </div>
    );
  }

  return (
    <div
      className="mt-8 grid border-t border-line"
      onMouseEnter={hoverable ? () => setPaused(true) : undefined}
      onMouseLeave={hoverable ? () => setPaused(false) : undefined}
    >
      {items.map((review, position) => {
        const active = position === index;
        return (
          <div
            key={review.id}
            aria-hidden={!active}
            inert={!active}
            className="col-start-1 row-start-1"
            style={{
              opacity: active ? 1 : 0,
              transform: active ? "translateY(0)" : "translateY(10px)",
              transitionProperty: "opacity, transform",
              transitionDuration: `${FADE_MS}ms`,
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
              pointerEvents: active ? undefined : "none",
            }}
          >
            <ReviewFigure review={review} />
          </div>
        );
      })}
    </div>
  );
}

function ReviewFigure({ review }: { review: ReviewEntry }) {
  const rawAvatar =
    review.avatarUrl ?? (review.sample ? pickRealisticSeedAvatar(review.id, review.name) : null);
  const avatarSrc = rawAvatar
    ? optimizeImageUrl(rawAvatar, { width: 84, height: 84, face: true })
    : null;

  return (
    <figure className="py-6">
      <div className="flex flex-wrap items-center gap-3">
        {avatarSrc ? (
          <AvatarCycle
            src={avatarSrc}
            secondarySrc={
              review.avatarUrlSecondary
                ? optimizeImageUrl(review.avatarUrlSecondary, { width: 84, height: 84, face: true })
                : null
            }
            alt={review.name}
            className="size-7 shrink-0 rounded-full border border-line bg-forest"
          />
        ) : (
          <span
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-forest font-mono text-[11px] font-medium text-lime"
            aria-hidden
          >
            {initials(review.name) || "S"}
          </span>
        )}
        <Stars rating={review.rating} />
        <span className="inline-flex items-center gap-1 text-sm font-medium text-paper">
          <span>{review.name}</span>
          <AuthorBadge verified={review.verified} yellow={review.yellow} size="xs" />
        </span>
        {review.course ? (
          <span className="text-sm text-muted">{review.course}</span>
        ) : null}
      </div>
      <blockquote className="mt-3 max-w-3xl font-serif text-lg leading-snug text-paper">
        “{review.body}”
      </blockquote>
      <figcaption className="mt-3 text-sm text-muted">
        {review.resourceSlug ? (
          <Link href={`/library/${review.resourceSlug}`} className="hover:text-paper">
            On {review.resourceTitle}
          </Link>
        ) : review.resourceTitle ? (
          `On ${review.resourceTitle}`
        ) : (
          "On the library"
        )}
        {" · "}
        {review.date}
      </figcaption>
    </figure>
  );
}
