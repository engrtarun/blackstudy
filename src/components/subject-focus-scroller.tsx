"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

const STEP_MS = 2200;
const WINDOW_HALF = 3;
const DEPTH_PER_ROW = 0.25;
const ARC_TILT_PER_ROW = 5;

const subscribeMotion = (cb: () => void) => {
  const q = window.matchMedia("(prefers-reduced-motion: reduce)");
  q.addEventListener("change", cb);
  return () => q.removeEventListener("change", cb);
};
const getMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const getServerMotion = () => false;

/**
 * Decorative 3D curved subject drum scroller using native serif DOM layers
 * transitioning upward through the focal center row with CSS 3D perspective.
 */
export function SubjectFocusScroller({
  names,
  className,
}: {
  names: string[];
  className?: string;
}) {
  const count = names.length;
  const hostRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const [step, setStep] = useState(0);
  const [hoverable, setHoverable] = useState(false);
  const reducedMotion = useSyncExternalStore(subscribeMotion, getMotion, getServerMotion);

  useEffect(() => {
    const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const sync = () => setHoverable(pointer.matches);
    sync();
    pointer.addEventListener("change", sync);
    return () => pointer.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (reducedMotion || count === 0) return;

    const timer = window.setInterval(() => {
      if (!pausedRef.current && !document.hidden) {
        setStep((prev) => prev + 1);
      }
    }, STEP_MS);

    return () => window.clearInterval(timer);
  }, [count, reducedMotion]);

  if (count === 0 || reducedMotion) return null;

  const rows = [];
  for (let virtualIndex = step - WINDOW_HALF; virtualIndex <= step + WINDOW_HALF; virtualIndex += 1) {
    const distance = virtualIndex - step;
    const absD = Math.abs(distance);
    const wrappedIndex = ((virtualIndex % count) + count) % count;
    const opacity = absD > 2 ? 0 : Math.max(0, 1 - absD * (1 - 0.583333));
    const blurPx = absD * 2.5;

    rows.push({
      key: virtualIndex,
      name: names[wrappedIndex]!,
      distance,
      opacity: Number(opacity.toFixed(6)),
      blur: blurPx > 0 ? `blur(${blurPx}px)` : "none",
      focused: distance === 0,
    });
  }

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={cn("focus-scroller", className)}
      onMouseEnter={hoverable ? () => { pausedRef.current = true; } : undefined}
      onMouseLeave={hoverable ? () => { pausedRef.current = false; } : undefined}
    >
      <div className="focus-scroller__stage">
        {rows.map((row) => (
          <span
            key={row.key}
            className="focus-scroller__word"
            data-focused={row.focused ? "true" : undefined}
            style={
              {
                transform: `translate3d(0, calc(var(--fs-row) * ${row.distance}), calc(var(--fs-row) * ${(-Math.abs(row.distance) * DEPTH_PER_ROW).toFixed(2)})) rotate(${(row.distance * ARC_TILT_PER_ROW).toFixed(1)}deg)`,
                filter: row.blur,
                opacity: row.opacity,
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
