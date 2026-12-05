"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

const HOLD_MS = 2000;
const MOVE_MS = 850;
/** Rows painted around the focal word. The stage is taller than this, so the
 *  outermost word is never sliced by the clip edge. */
const HALF = 2;
/** How far each step recedes, in row-heights, so the focal word sits forward. */
const DEPTH_PER_ROW = 0.25;
/**
 * Degrees of in-plane tilt added per row. The words ride an arc that bulges
 * left: the focal word is tangent to it (zero tilt), the ones above lean
 * anticlockwise and the ones below clockwise, so the stack reads as a circle
 * curving away instead of a flat list.
 */
const ARC_TILT_PER_ROW = 5;

function blurFor(distance: number) {
  const a = Math.abs(distance);
  if (a === 0) return "none";
  // Capped low on purpose: blur is the only non-composited property here, and
  // a heavy radius re-rasters the layer every frame on phones.
  return `blur(${Math.min(a * 2.5, 5).toFixed(1)}px)`;
}

/** Fades with distance and is already near nothing at the clip edge, so no
 *  word is ever cut in half. */
function opacityFor(distance: number) {
  return Math.max(1 - Math.abs(distance) / 2.4, 0);
}

/**
 * Decorative focus scroller for the subject index, modelled on the Jitter
 * "Blur: Text Scroller" template. Words rise through a focal line: the one in
 * the middle is sharp, bright, pushed forward and marked with an arrow, while
 * the rest ride an arc away from it — tilt, translateZ, blur and opacity are
 * all derived from the distance to the centre, so the list reads as a circle
 * curving into depth rather than a flat or uniformly tilted stack.
 *
 * It is aria-hidden and carries no links. It stops on hover — but only for a
 * real pointer, because a tap fires mouseenter on touch and would strand it.
 * It is removed entirely for reduced motion.
 */
export function SubjectFocusScroller({
  names,
  className,
}: {
  names: string[];
  className?: string;
}) {
  const count = names.length;
  const [step, setStep] = useState(0);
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
    if (reduced || paused || count === 0) return;
    const timer = window.setInterval(
      () => setStep((current) => current + 1),
      HOLD_MS + MOVE_MS,
    );
    return () => window.clearInterval(timer);
  }, [reduced, paused, count]);

  if (count === 0) return null;

  const rows: { key: number; name: string; distance: number }[] = [];
  for (let distance = -HALF; distance <= HALF; distance += 1) {
    rows.push({
      key: count + step + distance,
      name: names[(((step + distance) % count) + count) % count],
      distance,
    });
  }

  return (
    <div
      aria-hidden
      className={cn("focus-scroller", className)}
      onMouseEnter={hoverable ? () => setPaused(true) : undefined}
      onMouseLeave={hoverable ? () => setPaused(false) : undefined}
    >
      <div className="focus-scroller__stage">
        {rows.map((row) => (
          <span
            key={row.key}
            className="focus-scroller__word"
            data-focused={row.distance === 0 || undefined}
            style={
              {
                transform: `translate3d(0, calc(var(--fs-row) * ${row.distance}), calc(var(--fs-row) * ${(-Math.abs(row.distance) * DEPTH_PER_ROW).toFixed(2)})) rotate(${(row.distance * ARC_TILT_PER_ROW).toFixed(1)}deg)`,
                filter: blurFor(row.distance),
                opacity: opacityFor(row.distance),
              } as CSSProperties
            }
          >
            <span className="focus-scroller__arrow">→</span>
            <span className="focus-scroller__label">{row.name}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
