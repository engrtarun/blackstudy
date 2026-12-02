"use client";

import { useEffect, useState } from "react";

/** Current epoch ms, ticking on an interval.
 *  Returns null before hydration so server and first client render match. */
export function useNow(intervalMs = 30_000): number | null {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    // First tick after paint: hydration must finish with the server's null
    // value first, so the initial setState cannot be synchronous here.
    const frame = window.requestAnimationFrame(tick);
    const id = window.setInterval(tick, intervalMs);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(id);
    };
  }, [intervalMs]);

  return now;
}
