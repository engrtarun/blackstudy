"use client";

import { useEffect, useRef, useState } from "react";
import { siteUserStats } from "@/lib/site-users";
import { cn } from "@/lib/utils";

const COUNT_MS = 2400;
const HOLD_MS = 3380;
const FADE_MS = 220;
const START_DELAY = 200;

/** Counts 0 to the current total, holds, then fades and replays every ~6s.
 *  This is the original hero-counter motion: no per-second ticking number,
 *  just the campaign total replayed. Each replay reads the exact-clock total
 *  from the saved campaign, so an open page catches up without a reload.
 *  The final value is in the accessible text, so screen readers never hear
 *  every frame. */
export function SiteUsers({
  value,
  target,
  start,
  end,
  base,
  baseAt,
  className,
}: {
  value: number;
  target: number;
  start: string;
  end: string;
  base: number;
  baseAt: number | null;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [display, setDisplay] = useState(0);
  const [current, setCurrent] = useState(value);
  const [cycle, setCycle] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const live = () => siteUserStats(Date.now(), target, start, end, base, baseAt).value;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = requestAnimationFrame(() => {
        const next = live();
        setCurrent(next);
        setDisplay(next);
      });
      return () => cancelAnimationFrame(frame);
    }

    let frame = 0;
    let timer = 0;
    let cancelled = false;
    let visible = false;

    const countUp = () => {
      if (cancelled || !visible) return;

      const final = live();
      setCurrent(final);
      setLeaving(false);
      setDisplay(0);
      setCycle((count) => count + 1);

      const startedAt = performance.now();
      const tick = (now: number) => {
        if (cancelled || !visible) return;
        const progress = Math.min(1, (now - startedAt) / COUNT_MS);
        // Ease out: the count moves early, then settles on the total.
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplay(Math.round(final * eased));
        if (progress < 1) {
          frame = requestAnimationFrame(tick);
        } else {
          timer = window.setTimeout(() => {
            if (cancelled || !visible) return;
            setLeaving(true);
            timer = window.setTimeout(countUp, FADE_MS);
          }, HOLD_MS);
        }
      };
      frame = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? false;
        window.clearTimeout(timer);
        cancelAnimationFrame(frame);
        if (visible) {
          timer = window.setTimeout(countUp, START_DELAY);
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(node);

    return () => {
      cancelled = true;
      observer.disconnect();
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [target, start, end, base, baseAt]);

  // Five digits at 128px overflow a 390px phone. The final value sets the
  // size, so the number does not shrink or grow while the count-up is running.
  const sizeValue = Math.max(current, display);
  const sizeClass =
    sizeValue >= 10000
      ? "text-[4.25rem] sm:text-[6.5rem] lg:text-[9rem]"
      : sizeValue >= 1000
        ? "text-[5.5rem] sm:text-[8rem] lg:text-[11rem]"
        : "text-[8rem] sm:text-[10rem] lg:text-[13rem]";

  return (
    <div ref={ref} className={cn("mt-10 border-t border-line pt-8", className)}>
      <div className="flex flex-col items-center text-center">
        <p
          key={cycle}
          aria-hidden
          className={cn(
            "count-in min-w-[3ch] text-center font-serif tabular-nums tracking-[-0.05em] text-paper transition-[opacity,transform] duration-200",
            sizeClass,
            // Keep this after the size classes: tailwind-merge drops an earlier
            // arbitrary line-height when it sees text-[8rem].
            "leading-[0.85]",
            leaving ? "-translate-y-2 opacity-0" : "translate-y-0 opacity-100",
          )}
        >
          {display}
        </p>
        <p aria-hidden className="mt-2 text-base text-muted">
          users
        </p>
        <span className="sr-only">{current} users have used BlackStudy.</span>
      </div>
    </div>
  );
}
