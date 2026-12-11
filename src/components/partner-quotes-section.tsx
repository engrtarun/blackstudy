"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { STUDIO_PARTNERS } from "@/lib/brand";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

type PartnerSlide = {
  id: string;
  name: string;
  role: string;
  avatar: string;
  accentHex: string;
  beforeHighlight: string[];
  mutedPrefixCount: number;
  highlightWord: string;
  highlightPunctuation?: string;
  afterHighlight: string[];
};

const HOLD_SECONDS = 3.8;

const PARTNER_SLIDES: PartnerSlide[] = [
  {
    id: "harshit-sharma",
    name: STUDIO_PARTNERS[0].name,
    role: STUDIO_PARTNERS[0].role,
    avatar: STUDIO_PARTNERS[0].avatar,
    accentHex: STUDIO_PARTNERS[0].accentHex,
    // Must mirror STUDIO_PARTNERS[0].quote exactly:
    beforeHighlight: ["Making", "artificial", "feel", "a", "little", "more"],
    mutedPrefixCount: 2,
    highlightWord: "intelligent.",
    afterHighlight: [],
  },
  {
    id: "aanchal-uttmani",
    name: STUDIO_PARTNERS[1].name,
    role: STUDIO_PARTNERS[1].role,
    avatar: STUDIO_PARTNERS[1].avatar,
    accentHex: STUDIO_PARTNERS[1].accentHex,
    // Must mirror STUDIO_PARTNERS[1].quote exactly:
    beforeHighlight: ["Good", "design", "doesn\u2019t", "ask", "for"],
    mutedPrefixCount: 5,
    highlightWord: "attention",
    highlightPunctuation: ".",
    afterHighlight: ["It", "earns", "it."],
  },
];

/**
 * Rotating dual partner perspective placed directly above Student Reviews.
 *
 * Colour psychology & motion layers:
 * - Full-bleed section-level feathered spotlight blends mouse illumination cleanly
 *   with zero inner box cutoff.
 * - Outer scroll layer (`ScrollTrigger` scrub) adds depth during finger/wheel scrolling.
 * - Inner parallax stage (`gsap.quickTo`) reacts smoothly to desktop cursor movement.
 * - Cycles automatically every 3.8s (Harshit -> Aanchal) via `gsap.delayedCall` with no
 *   progress bar clutter below the borderless right-DP attribution lockup.
 */
export function PartnerQuotesSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hasEntered, setHasEntered] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const scrollQuoteRef = useRef<HTMLDivElement>(null);
  const scrollDpWrapRef = useRef<HTMLDivElement>(null);
  const parallaxQuoteRef = useRef<HTMLDivElement>(null);
  const parallaxBadgeRef = useRef<HTMLSpanElement>(null);
  const parallaxDpRef = useRef<HTMLDivElement>(null);

  const slideRef = useRef<HTMLDivElement>(null);
  const badgePlateRef = useRef<HTMLSpanElement>(null);
  const badgeShadowRef = useRef<HTMLSpanElement>(null);

  const holdTimerRef = useRef<gsap.core.Tween | null>(null);
  const isTransitioningRef = useRef(false);
  const isHoveredRef = useRef(false);
  const isInViewRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const activeSlide = PARTNER_SLIDES[activeIndex];

  const transitionTo = useCallback(
    (nextIndex: number) => {
      const normalized = (nextIndex + PARTNER_SLIDES.length) % PARTNER_SLIDES.length;
      if (normalized === activeIndex || isTransitioningRef.current) return;

      holdTimerRef.current?.kill();
      holdTimerRef.current = null;

      if (reducedMotionRef.current || !slideRef.current) {
        setActiveIndex(normalized);
        return;
      }

      isTransitioningRef.current = true;
      gsap.to(slideRef.current, {
        y: -14,
        opacity: 0,
        scale: 0.97,
        duration: 0.24,
        ease: "power2.in",
        onInterrupt: () => {
          isTransitioningRef.current = false;
        },
        onComplete: () => {
          isTransitioningRef.current = false;
          setActiveIndex(normalized);
        },
      });
    },
    [activeIndex],
  );

  // Persistent scroll-scrub, section-wide cursor spotlight + `quickTo` depth, and pre-decode.
  useEffect(() => {
    const section = sectionRef.current;
    const spotlight = spotlightRef.current;
    const scrollWrap = scrollWrapRef.current;
    const scrollQuote = scrollQuoteRef.current;
    const scrollDpWrap = scrollDpWrapRef.current;
    const pQuote = parallaxQuoteRef.current;
    const pDp = parallaxDpRef.current;
    if (!section) return;

    PARTNER_SLIDES.forEach((slide) => {
      const img = new window.Image();
      img.src = slide.avatar;
    });

    let disposed = false;

    const syncPauseState = () => {
      if (isInViewRef.current && !isHoveredRef.current && !document.hidden) {
        holdTimerRef.current?.resume();
      } else {
        holdTimerRef.current?.pause();
      }
    };

    // Reliable IntersectionObserver prevents ScrollTrigger.refresh() jitter from stalling the loop.
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || disposed) return;
        isInViewRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          setHasEntered(true);
        }
        syncPauseState();
      },
      { threshold: 0.1 },
    );
    observer.observe(section);

    const onVisibilityOrBlur = () => {
      if (document.hidden) {
        holdTimerRef.current?.pause();
      } else {
        isHoveredRef.current = false;
        syncPauseState();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityOrBlur);
    window.addEventListener("blur", onVisibilityOrBlur);

    const mm = gsap.matchMedia(section);

    mm.add("(prefers-reduced-motion: reduce)", () => {
      reducedMotionRef.current = true;
      isInViewRef.current = true;
      queueMicrotask(() => {
        if (!disposed) setHasEntered(true);
      });
    });

    mm.add("(prefers-reduced-motion: no-preference)", () => {
        reducedMotionRef.current = false;

        ScrollTrigger.create({
          trigger: scrollWrap ?? section,
          start: "top 90%",
          once: true,
          onEnter: () => {
            if (!disposed) {
              isInViewRef.current = true;
              setHasEntered(true);
            }
          },
        });

        if (scrollQuote) {
          gsap.fromTo(
            scrollQuote,
            { y: 14 },
            {
              y: -14,
              ease: "none",
              scrollTrigger: {
                trigger: section,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.55,
              },
            },
          );
        }

        if (scrollDpWrap) {
          gsap.fromTo(
            scrollDpWrap,
            { x: -8, scale: 0.96 },
            {
              x: 8,
              scale: 1.03,
              ease: "none",
              scrollTrigger: {
                trigger: section,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.55,
              },
            },
          );
        }

        // Track pointer across the full section so feathered light never hits an inner clip edge.
        if (window.matchMedia("(hover: hover) and (pointer: fine)").matches && pQuote) {
          const qX = gsap.quickTo(pQuote, "x", { duration: 0.45, ease: "power3.out" });
          const qY = gsap.quickTo(pQuote, "y", { duration: 0.45, ease: "power3.out" });
          const qRotY = gsap.quickTo(pQuote, "rotationY", { duration: 0.5, ease: "power3.out" });
          const qRotX = gsap.quickTo(pQuote, "rotationX", { duration: 0.5, ease: "power3.out" });
          const dX = pDp ? gsap.quickTo(pDp, "x", { duration: 0.4, ease: "power3.out" }) : null;
          const dY = pDp ? gsap.quickTo(pDp, "y", { duration: 0.4, ease: "power3.out" }) : null;
          const sX = spotlight ? gsap.quickTo(spotlight, "x", { duration: 0.45, ease: "power3.out" }) : null;
          const sY = spotlight ? gsap.quickTo(spotlight, "y", { duration: 0.45, ease: "power3.out" }) : null;

          gsap.set(pQuote, { transformPerspective: 900 });

          const onMove = (event: MouseEvent) => {
            const rect = section.getBoundingClientRect();
            const relX = event.clientX - rect.left;
            const relY = event.clientY - rect.top;
            const nx = (relX / rect.width - 0.5) * 2;
            const ny = (relY / rect.height - 0.5) * 2;

            qX(nx * 6);
            qY(ny * 4);
            qRotY(nx * 2.2);
            qRotX(-ny * 1.6);
            dX?.(-nx * 8);
            dY?.(-ny * 5);
            sX?.(relX - 340);
            sY?.(relY - 340);

            if (parallaxBadgeRef.current) {
              gsap.to(parallaxBadgeRef.current, {
                x: nx * 5,
                y: ny * 3,
                duration: 0.4,
                ease: "power3.out",
                overwrite: "auto",
              });
            }
          };

          const onEnter = (event: MouseEvent) => {
            isHoveredRef.current = true;
            holdTimerRef.current?.pause();
            if (spotlight) {
              const rect = section.getBoundingClientRect();
              gsap.set(spotlight, {
                x: event.clientX - rect.left - 340,
                y: event.clientY - rect.top - 340,
              });
              gsap.to(spotlight, { opacity: 1, duration: 0.4, ease: "power2.out" });
            }
          };

          const onLeave = () => {
            isHoveredRef.current = false;
            qX(0);
            qY(0);
            qRotY(0);
            qRotX(0);
            dX?.(0);
            dY?.(0);
            if (parallaxBadgeRef.current) {
              gsap.to(parallaxBadgeRef.current, {
                x: 0,
                y: 0,
                duration: 0.45,
                ease: "power3.out",
                overwrite: "auto",
              });
            }
            if (spotlight) {
              gsap.to(spotlight, { opacity: 0, duration: 0.45, ease: "power2.out" });
            }
            if (isInViewRef.current) {
              holdTimerRef.current?.resume();
            }
          };

          section.addEventListener("mousemove", onMove);
          section.addEventListener("mouseenter", onEnter);
          section.addEventListener("mouseleave", onLeave);

          return () => {
            section.removeEventListener("mousemove", onMove);
            section.removeEventListener("mouseenter", onEnter);
            section.removeEventListener("mouseleave", onLeave);
          };
        }
    });

    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!disposed) ScrollTrigger.refresh();
      });
    }

    return () => {
      disposed = true;
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityOrBlur);
      window.removeEventListener("blur", onVisibilityOrBlur);
      mm.revert();
    };
  }, []);

  // Choreograph slide entrance, highlight collision, mid-hold ripple, and 3.8s loop timer.
  useIsomorphicLayoutEffect(() => {
    if (!hasEntered) return;

    const slideEl = slideRef.current;

    if (reducedMotionRef.current) {
      const timer = window.setTimeout(() => {
        setActiveIndex((prev) => (prev + 1) % PARTNER_SLIDES.length);
      }, HOLD_SECONDS * 1000);
      return () => window.clearTimeout(timer);
    }

    if (!slideEl) return;

    let disposed = false;

    const ctx = gsap.context(() => {
      const qAll = <T extends Element>(selector: string) =>
        Array.from(slideEl.querySelectorAll<T>(selector));

      const beforeWords = qAll<HTMLElement>(".pq-word-before");
      const afterWords = qAll<HTMLElement>(".pq-word-after");
      const wordInners = qAll<HTMLElement>(".pq-word-inner");
      const marks = qAll<HTMLElement>(".pq-mark");
      const sparks = qAll<HTMLElement>(".pq-burst");
      const arcs = qAll<SVGPathElement>(".pq-arc");
      const badgePlate = badgePlateRef.current;
      const badgeShadow = badgeShadowRef.current;
      const dpEl = slideEl.querySelector<HTMLElement>(".pq-dp");
      const dpRing = slideEl.querySelector<HTMLElement>(".pq-dp-ring");
      const sheen = slideEl.querySelector<HTMLElement>(".pq-sheen");
      const authorMeta = qAll<HTMLElement>(".pq-meta");

      arcs.forEach((arc) => {
        const len = typeof arc.getTotalLength === "function" ? arc.getTotalLength() : 200;
        gsap.set(arc, { strokeDasharray: len, strokeDashoffset: len, opacity: 1 });
      });

      const enterTl = gsap.timeline({
        defaults: { ease: "back.out(1.65)" },
      });

      if (marks.length > 0) {
        enterTl.from(
          marks,
          { scale: 0.45, opacity: 0, rotation: -12, duration: 0.36, stagger: 0.28 },
          0,
        );
      }

      if (beforeWords.length > 0) {
        enterTl.from(
          beforeWords,
          {
            y: 22,
            scale: 0.86,
            rotationX: 30,
            opacity: 0,
            transformPerspective: 700,
            duration: 0.42,
            stagger: 0.045,
          },
          0.02,
        );
      }

      const highlightAt = Math.min(0.28, 0.04 + beforeWords.length * 0.04);

      if (badgeShadow) {
        enterTl.fromTo(
          badgeShadow,
          { x: 14, y: 10, rotation: 4, opacity: 0 },
          { x: 4, y: 4, rotation: -1.8, opacity: 1, duration: 0.46, ease: "back.out(1.9)" },
          highlightAt,
        );
      }

      if (badgePlate) {
        enterTl.fromTo(
          badgePlate,
          { x: -12, y: -8, scale: 0.78, rotation: -5, opacity: 0 },
          { x: 0, y: 0, scale: 1, rotation: -1.8, opacity: 1, duration: 0.5, ease: "back.out(2)" },
          highlightAt,
        );
      }

      if (sparks.length > 0) {
        const vectors = [
          { x: -16, y: -14 },
          { x: 16, y: -12 },
          { x: -14, y: 14 },
          { x: 18, y: 14 },
        ];
        sparks.forEach((dot, i) => {
          const vec = vectors[i % vectors.length];
          enterTl.fromTo(
            dot,
            { x: 0, y: 0, scale: 0.4, opacity: 1 },
            { x: vec.x, y: vec.y, scale: 0, opacity: 0, duration: 0.44, ease: "power3.out" },
            highlightAt + 0.1,
          );
        });
      }

      if (sheen) {
        enterTl
          .fromTo(
            sheen,
            { xPercent: -140, opacity: 0 },
            { xPercent: 480, opacity: 0.9, duration: 0.62, ease: "power2.inOut" },
            highlightAt + 0.16,
          )
          .set(sheen, { opacity: 0 });
      }

      if (arcs.length > 0) {
        enterTl.to(
          arcs,
          { strokeDashoffset: 0, duration: 0.48, stagger: 0.08, ease: "power2.inOut" },
          highlightAt + 0.12,
        );
      }

      if (afterWords.length > 0) {
        enterTl.from(
          afterWords,
          {
            y: 22,
            scale: 0.86,
            rotationX: 28,
            opacity: 0,
            transformPerspective: 700,
            duration: 0.42,
            stagger: 0.05,
          },
          highlightAt + 0.16,
        );
      }

      if (authorMeta.length > 0) {
        enterTl.from(
          authorMeta,
          { x: 14, opacity: 0, duration: 0.4, stagger: 0.06, ease: "power3.out" },
          highlightAt + 0.2,
        );
      }

      if (dpEl) {
        enterTl.from(
          dpEl,
          { scale: 0.76, rotation: -6, opacity: 0, duration: 0.46, ease: "back.out(1.8)" },
          highlightAt + 0.22,
        );
      }

      const rippleDelay = 1.65;
      if (wordInners.length > 0) {
        enterTl.to(
          wordInners,
          {
            keyframes: [
              { y: -3.5, scale: 1.04, duration: 0.14, ease: "power2.out" },
              { y: 0, scale: 1, duration: 0.28, ease: "power2.inOut" },
            ],
            stagger: 0.04,
          },
          rippleDelay,
        );
      }
      if (dpRing) {
        enterTl.fromTo(
          dpRing,
          { scale: 0.92, opacity: 0.75 },
          { scale: 1.24, opacity: 0, duration: 0.68, ease: "power2.out" },
          rippleDelay + wordInners.length * 0.04,
        );
      }

      // Pure GSAP 3.8s slide timer (pauses on hover or when scrolled offscreen).
      const holdTimer = gsap.delayedCall(HOLD_SECONDS, () => {
        if (!disposed) {
          transitionTo((activeIndex + 1) % PARTNER_SLIDES.length);
        }
      });
      if (!isInViewRef.current || isHoveredRef.current) {
        holdTimer.pause();
      }
      holdTimerRef.current = holdTimer;
    }, slideEl);

    return () => {
      disposed = true;
      isTransitioningRef.current = false;
      holdTimerRef.current?.kill();
      holdTimerRef.current = null;
      ctx.revert();
    };
  }, [activeIndex, hasEntered, transitionTo]);

  const popWord = (target: HTMLElement) => {
    if (typeof window === "undefined" || reducedMotionRef.current) return;
    gsap.fromTo(
      target,
      { y: 0, scale: 1 },
      { y: -5, scale: 1.08, duration: 0.15, yoyo: true, repeat: 1, ease: "power2.out", overwrite: "auto" },
    );
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    swipeStartRef.current = { x: event.clientX, y: event.clientY };
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 42 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    transitionTo(dx < 0 ? activeIndex + 1 : activeIndex - 1);
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Partner perspectives"
      className="relative overflow-hidden border-t border-line bg-ink px-5 py-7 sm:py-12 md:px-10 md:py-16"
    >
      {/* Wide, deeply feathered radial aura spanning the full section so edges never clip */}
      <div
        ref={spotlightRef}
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(circle 340px at center, rgba(200, 241, 105, 0.055) 0%, rgba(200, 241, 105, 0.022) 34%, rgba(200, 241, 105, 0.006) 56%, rgba(200, 241, 105, 0) 74%)",
        }}
        className="pointer-events-none absolute top-0 left-0 size-[680px] opacity-0 transition-none"
      />

      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className="relative mx-auto max-w-4xl touch-pan-y select-none"
      >
        <div ref={scrollWrapRef} className="relative">
          <div
            key={activeSlide.id}
            ref={slideRef}
            style={{ opacity: hasEntered ? 1 : 0 }}
            className="grid min-h-[168px] place-items-center sm:min-h-[195px] md:min-h-[210px]"
          >
            <div ref={parallaxQuoteRef} className="w-full text-center will-change-transform">
              <div ref={scrollQuoteRef} className="will-change-transform">
                <blockquote className="mx-auto max-w-md font-serif text-[1.55rem] font-normal leading-[1.38] tracking-[-0.025em] text-balance sm:max-w-3xl sm:text-[2.1rem] sm:leading-[1.26] md:text-[2.6rem] md:leading-[1.22] lg:text-[2.95rem] lg:leading-[1.18]">
                  <span
                    aria-hidden="true"
                    style={{ color: activeSlide.accentHex }}
                    className="pq-mark mr-1 inline-block select-none"
                  >
                    &ldquo;
                  </span>

                  {activeSlide.beforeHighlight.map((word, index) => {
                    const isMuted = index < activeSlide.mutedPrefixCount;
                    return (
                      <span key={`${activeSlide.id}-b-${index}`}>
                        <span className="pq-word-before inline-block">
                          <span
                            onClick={(e) => popWord(e.currentTarget)}
                            onMouseEnter={(e) => popWord(e.currentTarget)}
                            className={
                              isMuted
                                ? "pq-word-inner inline-block cursor-default text-muted"
                                : "pq-word-inner inline-block cursor-default text-paper"
                            }
                          >
                            {word}
                          </span>
                        </span>{" "}
                      </span>
                    );
                  })}

                  <span
                    ref={parallaxBadgeRef}
                    onClick={(e) => {
                      const plate = e.currentTarget.querySelector<HTMLElement>(".pq-plate");
                      if (plate) popWord(plate);
                    }}
                    className="relative mx-1 mt-0.5 mb-2.5 inline-flex cursor-pointer items-center align-middle select-none sm:mx-1.5 sm:mb-3"
                  >
                    {/* Impact micro-sparks */}
                    <span
                      aria-hidden="true"
                      className="pq-burst pointer-events-none absolute -top-1 left-2 size-1.5 rotate-45 bg-lime opacity-0"
                    />
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: activeSlide.accentHex }}
                      className="pq-burst pointer-events-none absolute -top-1 right-2 size-1.5 rounded-full opacity-0"
                    />
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: activeSlide.accentHex }}
                      className="pq-burst pointer-events-none absolute bottom-0 left-3 size-1.5 rounded-full opacity-0"
                    />
                    <span
                      aria-hidden="true"
                      className="pq-burst pointer-events-none absolute right-2 bottom-0 size-1.5 rotate-45 bg-lime opacity-0"
                    />

                    {/* Portrait-keyed accent offset contour */}
                    <span
                      ref={badgeShadowRef}
                      aria-hidden="true"
                      style={{ backgroundColor: activeSlide.accentHex }}
                      className="absolute inset-0 translate-x-[4px] translate-y-[4px] -rotate-[1.8deg] rounded-[10px] border-[1.5px] border-ink"
                    />

                    {/* Lime contrast plate */}
                    <span
                      ref={badgePlateRef}
                      className="pq-plate relative inline-flex -rotate-[1.8deg] items-center overflow-hidden rounded-[10px] border-[1.5px] border-ink bg-lime px-3 py-0.5 sm:px-3.5 sm:py-1"
                    >
                      <span
                        aria-hidden="true"
                        className="pq-sheen pointer-events-none absolute inset-y-0 left-0 w-10 -skew-x-12 bg-paper/45 opacity-0"
                      />
                      <span
                        style={{
                          fontFamily: 'var(--font-portal-display), "Helvetica Neue", sans-serif',
                        }}
                        className="text-[1.225rem] font-bold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[1.75rem] md:text-[2.15rem] lg:text-[2.45rem]"
                      >
                        {activeSlide.highlightWord}
                      </span>
                    </span>

                    {/* Dual underline */}
                    <svg
                      viewBox="0 0 220 18"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-2.5 left-1 right-1 h-2.5 w-[calc(100%-0.5rem)] overflow-visible sm:-bottom-3 sm:h-3"
                    >
                      <path
                        className="pq-arc"
                        d="M4 11 C 58 4, 152 4, 214 10"
                        fill="none"
                        stroke="var(--color-lime)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                      <path
                        className="pq-arc"
                        d="M16 15 C 74 10, 146 10, 206 14"
                        fill="none"
                        stroke={activeSlide.accentHex}
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeOpacity="0.9"
                      />
                    </svg>
                  </span>

                  {activeSlide.highlightPunctuation ? (
                    <span className="pq-word-before inline-block text-muted">
                      {activeSlide.highlightPunctuation}
                    </span>
                  ) : null}

                  {activeSlide.afterHighlight.length > 0 ? " " : null}

                  {activeSlide.afterHighlight.map((word, index) => (
                    <span key={`${activeSlide.id}-a-${index}`}>
                      <span className="pq-word-after inline-block">
                        <span
                          onClick={(e) => popWord(e.currentTarget)}
                          onMouseEnter={(e) => popWord(e.currentTarget)}
                          className="pq-word-inner inline-block cursor-default text-paper"
                        >
                          {word}
                        </span>
                      </span>
                      {index < activeSlide.afterHighlight.length - 1 ? " " : null}
                    </span>
                  ))}

                  <span
                    aria-hidden="true"
                    style={{ color: activeSlide.accentHex }}
                    className="pq-mark ml-1 inline-block select-none"
                  >
                    &rdquo;
                  </span>
                </blockquote>
              </div>

              {/* Borderless open attribution: DP right-anchored */}
              <div className="mt-5 flex justify-center sm:mt-8">
                <div ref={parallaxDpRef} className="will-change-transform">
                  <div
                    ref={scrollDpWrapRef}
                    className="inline-flex max-w-full items-center gap-3.5 sm:gap-4"
                  >
                    <div className="min-w-0 text-right">
                      <p className="pq-meta font-sans text-[15px] font-semibold leading-snug tracking-[-0.01em] text-paper sm:text-base">
                        {activeSlide.name}
                      </p>
                      <p className="pq-meta mt-0.5 font-sans text-xs leading-snug text-muted sm:text-[13px]">
                        {activeSlide.role}
                      </p>
                    </div>

                    <div
                      style={{ borderColor: `${activeSlide.accentHex}CC` }}
                      className="pq-dp relative size-[50px] shrink-0 rounded-full border bg-ink p-[2px] sm:size-[54px]"
                    >
                      <span
                        aria-hidden="true"
                        style={{ borderColor: `${activeSlide.accentHex}75` }}
                        className="pq-dp-ring pointer-events-none absolute -inset-1 rounded-full border opacity-0"
                      />
                      <div className="size-full overflow-hidden rounded-full bg-card">
                        <Image
                          src={activeSlide.avatar}
                          alt={`${activeSlide.name}, ${activeSlide.role}`}
                          width={108}
                          height={108}
                          className="size-full scale-[1.06] object-cover object-center"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
