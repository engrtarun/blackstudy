"use client";

import { useEffect, useRef } from "react";

/**
 * GSAP entrance motion for the calendar. Everything is progressive: the
 * server HTML is complete, and with reduced motion (or if the chunk fails)
 * nothing is hidden.
 */
export function CalendarMotion({ children }: { children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = scope.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    void (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);

      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        root.querySelectorAll<HTMLElement>("[data-cal-day]").forEach((day) => {
          gsap.fromTo(
            day,
            { y: 18, autoAlpha: 0 },
            {
              y: 0,
              autoAlpha: 1,
              duration: 0.45,
              ease: "power2.out",
              clearProps: "transform,opacity,visibility",
              scrollTrigger: {
                trigger: day,
                start: "top 94%",
                once: true,
              },
            },
          );
        });
      });

      cleanup = () => {
        mm.revert();
      };
    })();

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  return <div ref={scope}>{children}</div>;
}
