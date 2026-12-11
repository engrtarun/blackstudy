"use client";

import { useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/wordmark";

const DURATION_MS = 3000;
/** Full 100% stays on screen for a beat before the fade, so the mark reads. */
const HOLD_MS = 500;
const FADE_MS = 500;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Three-second water-fill loading screen for the feed wall. It runs every time
 * `/feed` is entered — a fresh visit, a nav click, or coming back from an
 * article. The overlay is rendered only while the pathname is `/feed`, so Next
 * removing and re-creating it on each entry is also what restarts its CSS
 * clocks; no replay bookkeeping is needed.
 *
 * The wordmark is stacked twice: a 40% ghost and a white copy clipped to the
 * current water level, with a small sans percentage readout and no crest line
 * — the Framer water-fill reference, in BlackStudy's own mark.
 *
 * Fill, counter and the final fade are CSS animations (globals.css) so they
 * start at first paint, not at hydration — a slow dev compile cannot stretch
 * the three seconds. This effect only reads the fill clock to populate the
 * live `progressbar` value, keep scroll locked for exactly as long as the wall
 * is visible, and stand down after a late hydration.
 *
 * Server-rendered so the wall never flashes before the overlay appears; the
 * no-JS fallback hides it with a <noscript> style tag.
 */
export function FeedLoader() {
  const pathname = usePathname();
  const isFeed = pathname === "/feed";
  const overlayRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const killRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLayoutEffect(() => {
    if (!isFeed) return;
    const overlay = overlayRef.current;
    if (!overlay) return;

    if (prefersReducedMotion()) {
      // No animation to show; hide before paint without a state round-trip.
      overlay.style.display = "none";
      return;
    }

    const fillAnimation = fillRef.current?.getAnimations()[0];
    // Hydration can land after the CSS clock has already finished (slow dev
    // compile, restored tab). The overlay is hidden by then — just remove it
    // instead of locking scroll for another four seconds.
    const elapsed =
      typeof fillAnimation?.currentTime === "number" ? fillAnimation.currentTime : 0;
    if (elapsed >= DURATION_MS) {
      overlay.style.display = "none";
      return;
    }

    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    barRef.current?.setAttribute("aria-valuenow", "0");

    // Last line of defence: if the CSS clock never advances (frozen
    // compositor, exotic browser, an animation disabled after first paint),
    // take the wall down anyway so the feed can never be stuck at "N%".
    killRef.current = setTimeout(() => {
      overlay.style.display = "none";
      document.documentElement.style.overflow = previousOverflow;
    }, DURATION_MS + HOLD_MS + FADE_MS + 250);

    const start = performance.now() - elapsed;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      // Hold 100% for a beat, then let the CSS fade draw the wall away. Scroll
      // unlocks when that fade has fully played.
      cancelAnimationFrame(frameRef.current);
      barRef.current?.setAttribute("aria-valuenow", "100");
      // This runs when the 3s fill reaches 100%. The CSS exit starts after the
      // hold and fades for FADE_MS, so unlock exactly when that fade ends.
      timerRef.current = setTimeout(() => {
        document.documentElement.style.overflow = previousOverflow;
      }, HOLD_MS + FADE_MS);
    };

    const tick = () => {
      // Read the CSS clock, which began at first paint. If the element never
      // registered an animation, fall back to wall time since mount.
      const progress = Math.min(1, (performance.now() - start) / DURATION_MS);
      // Assistive tech gets the live value; the visible digits are drawn by a
      // CSS counter so they never wait for hydration.
      barRef.current?.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
      if (progress >= 1) {
        finish();
        return;
      }
      frameRef.current = requestAnimationFrame(tick);
    };

    frameRef.current = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameRef.current);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (killRef.current) clearTimeout(killRef.current);
      document.documentElement.style.overflow = previousOverflow;
    };
  }, [isFeed]);

  if (!isFeed) return null;

  return (
    <div
      ref={overlayRef}
      data-feed-loader=""
      role="status"
      aria-busy="true"
      aria-label="Loading your BlackStudy feed"
      className="fixed inset-0 z-[200] grid place-items-center bg-black"
    >
      <noscript>
        <style>{`[data-feed-loader]{display:none!important}`}</style>
      </noscript>

      <div className="relative w-[min(78vw,680px)]">
        <div
          ref={barRef}
          role="progressbar"
          aria-label="Feed loading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          className="relative"
        >
          <Wordmark decorative className="block h-auto w-full text-white/40" />

          <div
            ref={fillRef}
            data-loader-fill=""
            aria-hidden
            className="absolute inset-0 overflow-hidden"
          >
            <Wordmark decorative className="block h-auto w-full text-white" />
          </div>
        </div>

        <div className="mt-5 flex items-baseline justify-end gap-2 font-sans text-[11px] font-medium uppercase tracking-[0.2em]">
          <span className="text-white/45">Loading</span>
          <span
            aria-hidden
            className="feed-loader-pct tabular-nums text-white/90"
          />
        </div>
      </div>
    </div>
  );
}
