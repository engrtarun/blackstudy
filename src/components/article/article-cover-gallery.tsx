"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import gsap from "gsap";
import { ChevronLeft, ChevronRight, Images } from "lucide-react";
import type { ArticleCoverItem } from "@/lib/cover-gallery";
import { optimizeImageUrl } from "@/lib/image-optimize";

/**
 * Displays 1-3 adjusted article covers with focal crop (`focusX`/`focusY`/`zoom`),
 * swipe/button navigation when multiple covers exist, and thumbnail switching.
 */
export function ArticleCoverGallery({
  covers,
  title,
}: {
  covers: ArticleCoverItem[];
  title: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const stageImgRef = useRef<HTMLImageElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const count = covers.length;
  const safeIndex = Math.min(activeIndex, Math.max(0, count - 1));
  const current = covers[safeIndex];

  useEffect(() => {
    if (count <= 1 || !stageImgRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tween = gsap.fromTo(
      stageImgRef.current,
      { opacity: 0.72 },
      { opacity: 1, duration: 0.28, ease: "power2.out", clearProps: "opacity" },
    );
    return () => {
      tween.kill();
    };
  }, [safeIndex, count]);

  if (!current) return null;

  const currentSrc = optimizeImageUrl(current.url, { width: 1360 });
  const isCropped = current.fit === "cover" || current.zoom > 1.01;
  const objectPosition = `${current.focusX}% ${current.focusY}%`;

  const stepSlide = (delta: number) => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + delta + count) % count);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (count <= 1 || !swipeStartRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      stepSlide(dx < 0 ? 1 : -1);
    }
  };

  return (
    <figure
      data-article-cover
      className="article-panel-subtle mx-auto mt-6 max-w-3xl overflow-hidden rounded-xl border shadow-xl shadow-black/25"
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          swipeStartRef.current = null;
        }}
        className={`relative overflow-hidden bg-ink/35 ${
          isCropped ? "aspect-[16/9] max-h-[26rem] w-full" : ""
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={stageImgRef}
          data-article-cover-img={safeIndex === 0 ? true : undefined}
          src={currentSrc}
          alt={count > 1 ? `${title} — cover ${safeIndex + 1} of ${count}` : title}
          style={{
            objectPosition,
            transform: current.zoom > 1.01 ? `scale(${current.zoom})` : undefined,
            transformOrigin: objectPosition,
          }}
          className={
            isCropped
              ? "h-full w-full object-cover transition-transform duration-300"
              : "max-h-[26rem] w-full object-contain"
          }
        />

        {count > 1 ? (
          <>
            <span
              className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-paper/15 bg-ink/75 px-2.5 py-1 font-mono text-[11px] text-paper backdrop-blur-sm"
            >
              <Images className="size-3.5" style={{ color: "var(--article-accent, var(--color-lime))" }} aria-hidden />
              <span>
                {safeIndex + 1}/{count}
              </span>
            </span>

            <button
              type="button"
              onClick={() => stepSlide(-1)}
              aria-label="Previous cover image"
              className="absolute left-2.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-paper/15 bg-ink/70 text-paper backdrop-blur-sm transition-colors hover:bg-ink hover:text-lime"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => stepSlide(1)}
              aria-label="Next cover image"
              className="absolute right-2.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-paper/15 bg-ink/70 text-paper backdrop-blur-sm transition-colors hover:bg-ink hover:text-lime"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </>
        ) : null}
      </div>

      {count > 1 ? (
        <div className="flex items-center justify-between gap-3 border-t border-paper/10 bg-ink/25 px-3 py-2">
          <div className="flex items-center gap-2 overflow-x-auto">
            {covers.map((item, idx) => {
              const active = idx === safeIndex;
              const thumbSrc = optimizeImageUrl(item.url, { width: 240 });
              return (
                <button
                  key={`${item.url}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`View cover ${idx + 1}`}
                  aria-pressed={active}
                  className={`relative h-10 w-16 shrink-0 overflow-hidden rounded border transition-all ${
                    active
                      ? "border-[var(--article-accent,var(--color-lime))] ring-1 ring-[var(--article-accent,var(--color-lime))]/40"
                      : "border-paper/15 opacity-65 hover:opacity-100"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={thumbSrc}
                    alt=""
                    style={{ objectPosition: `${item.focusX}% ${item.focusY}%` }}
                    className="h-full w-full object-cover"
                  />
                </button>
              );
            })}
          </div>
          {current.credit ? (
            <p className="truncate text-right text-xs text-muted">Cover: {current.credit}</p>
          ) : null}
        </div>
      ) : current.credit ? (
        <figcaption className="border-t border-paper/10 px-4 py-2 text-center text-xs text-muted">
          Cover: {current.credit}
        </figcaption>
      ) : null}
    </figure>
  );
}
