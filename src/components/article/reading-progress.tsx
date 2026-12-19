"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

/**
 * Scroll progress bar + subtle floating "Back to top" button for article pages.
 */
export function ReadingProgress({ targetId }: { targetId: string }) {
  const [progress, setProgress] = useState(0);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;

    const update = () => {
      frame = 0;
      const el = document.getElementById(targetId);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = Math.max(1, el.offsetHeight - window.innerHeight * 0.65);
      const passed = Math.max(0, -rect.top + window.innerHeight * 0.15);
      const next = Math.min(1, passed / total);
      setProgress(reduced ? next : next);
      setShowTop(window.scrollY > 420);
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [targetId]);

  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-14 z-30 h-[3px] bg-white/[0.06]"
      >
        <div
          className="h-full origin-left transition-transform duration-75 shadow-[0_0_8px_rgba(200,241,105,0.55)]"
          style={{
            backgroundColor: "var(--article-accent, var(--color-lime))",
            transform: `scaleX(${progress})`,
          }}
        />
      </div>

      {showTop ? (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          className="fixed bottom-24 right-4 z-30 inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-ink/90 px-3.5 text-xs font-semibold text-paper shadow-lg backdrop-blur-md transition hover:border-lime/50 hover:text-lime lg:bottom-6 lg:right-6"
        >
          <ArrowUp className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Top</span>
        </button>
      ) : null}
    </>
  );
}
