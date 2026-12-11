"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FOUNDER } from "@/lib/brand";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

// The hero plate is the word "combination"; the words around it come straight
// from the canonical quote so the homepage and MCP identity cannot drift.
const COMBINATION = "combination";
const combinationAt = FOUNDER.quote.indexOf(` ${COMBINATION} `);
const beforeWords = FOUNDER.quote.slice(0, combinationAt).trim().split(/\s+/);
const afterWords = FOUNDER.quote
  .slice(combinationAt + COMBINATION.length + 2)
  .trim()
  .split(/\s+/);
const LINE_ONE_WORDS = beforeWords.slice(0, 3);
const LINE_TWO_WORDS = beforeWords.slice(3);
const LINE_THREE_WORDS = afterWords;

/**
 * Editorial founder manifesto section placed after the contribution card.
 *
 * Colour psychology:
 * - Obsidian ink (#0B0D0C) anchors focus and quiet authority.
 * - Muted slate-ivory (#A8A7A0) frames "Nothing is new," as prior foundation.
 * - Warm paper (#F1F0E8) brings crisp conviction to "everything is a ... of two or more things."
 * - Electric lime (#C8F169) and sunlit terracotta (#E86A28) fuse on "combination" —
 *   analytical spark meeting warm creative energy pulled from the portrait backdrop.
 */
export function FounderQuoteSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const quoteRef = useRef<HTMLQuoteElement>(null);
  const comboRef = useRef<HTMLSpanElement>(null);
  const comboWaveRef = useRef<HTMLSpanElement>(null);
  const comboPlateRef = useRef<HTMLSpanElement>(null);
  const comboShadowRef = useRef<HTMLSpanElement>(null);
  const sparkARef = useRef<SVGCircleElement>(null);
  const sparkBRef = useRef<SVGCircleElement>(null);
  const authorRef = useRef<HTMLDivElement>(null);
  const dpRef = useRef<HTMLDivElement>(null);
  const dpRingRef = useRef<HTMLSpanElement>(null);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    // Colours are resolved when a tween starts, not when the timeline is
    // built. Rebuilding the whole timeline on a theme flip froze the main
    // thread for ~700ms (killing the switch animation with it), and light
    // mode still kept the dark lime because the hex was captured too early.
    const liveColor = (name: string, fallback: string) => () => {
      const value = getComputedStyle(document.documentElement)
        .getPropertyValue(name)
        .trim();
      return value || fallback;
    };
    const COLORS = {
      paper: liveColor("--color-paper", "#F1F0E8"),
      muted: liveColor("--color-muted", "#A8A7A0"),
      lime: liveColor("--color-lime", "#C8F169"),
      terra: "#E86A28",
    };

    let disposed = false;
    const mm = gsap.matchMedia(section);

    mm.add("(prefers-reduced-motion: reduce)", () => {
      reducedMotionRef.current = true;
    });

    mm.add("(prefers-reduced-motion: no-preference)", () => {
        reducedMotionRef.current = false;

        const qAll = <T extends Element>(selector: string) =>
          Array.from(section.querySelectorAll<T>(selector));

        const marks = qAll<HTMLElement>(".fq-mark");
        const wordsStartEnter = qAll<HTMLElement>(".fq-word-start-enter");
        const wordsMidEnter = qAll<HTMLElement>(".fq-word-mid-enter");
        const wordsEndEnter = qAll<HTMLElement>(".fq-word-end-enter");
        const wordsStartWave = qAll<HTMLElement>(".fq-word-start-wave");
        const wordsMidWave = qAll<HTMLElement>(".fq-word-mid-wave");
        const wordsEndWave = qAll<HTMLElement>(".fq-word-end-wave");
        const sparks = qAll<HTMLElement>(".fq-burst");
        const arcs = qAll<SVGPathElement>(".fq-arc");

        const combo = comboRef.current;
        const comboWave = comboWaveRef.current;
        const comboPlate = comboPlateRef.current;
        const comboShadow = comboShadowRef.current;
        const comboSheen = section.querySelector<HTMLElement>(".fq-combo-sheen");
        const sparkA = sparkARef.current;
        const sparkB = sparkBRef.current;
        const authorName = section.querySelector<HTMLElement>(".fq-author-name");
        const authorRole = section.querySelector<HTMLElement>(".fq-author-role");
        const dp = dpRef.current;
        const dpRing = dpRingRef.current;

        const arcLengths = arcs.map((arc) =>
          typeof arc.getTotalLength === "function" ? arc.getTotalLength() : 220,
        );
        const resetArcs = () => {
          arcs.forEach((arc, index) => {
            gsap.set(arc, {
              strokeDasharray: arcLengths[index],
              strokeDashoffset: arcLengths[index],
              opacity: 1,
            });
          });
        };
        resetArcs();

        // Recurring kinetic reading wave: gives all words live rhythmic emphasis.
        const waveTl = gsap.timeline({
          paused: true,
          repeat: -1,
          repeatDelay: 1.85,
        });

        wordsStartWave.forEach((word, index) => {
          waveTl.to(
            word,
            {
              keyframes: [
                {
                  y: -4,
                  scale: 1.05,
                  color: COLORS.paper,
                  duration: 0.17,
                  ease: "power2.out",
                },
                {
                  y: 0,
                  scale: 1,
                  color: COLORS.muted,
                  duration: 0.34,
                  ease: "power2.inOut",
                },
              ],
            },
            index * 0.055,
          );
        });

        const midOffset = wordsStartWave.length * 0.055 + 0.04;
        wordsMidWave.forEach((word, index) => {
          waveTl.to(
            word,
            {
              keyframes: [
                {
                  y: -5,
                  scale: 1.05,
                  color: COLORS.lime,
                  duration: 0.17,
                  ease: "power2.out",
                },
                {
                  y: 0,
                  scale: 1,
                  color: COLORS.paper,
                  duration: 0.34,
                  ease: "power2.inOut",
                },
              ],
            },
            midOffset + index * 0.055,
          );
        });

        const comboBeat = midOffset + wordsMidWave.length * 0.055 + 0.05;
        if (comboWave) {
          waveTl.to(
            comboWave,
            {
              keyframes: [
                { y: -4, scale: 1.05, rotation: 1.1, duration: 0.22, ease: "back.out(2)" },
                { y: 0, scale: 1, rotation: 0, duration: 0.42, ease: "power2.inOut" },
              ],
            },
            comboBeat,
          );
        }

        if (comboSheen) {
          waveTl
            .fromTo(
              comboSheen,
              { xPercent: -140, opacity: 0 },
              { xPercent: 480, opacity: 0.9, duration: 0.65, ease: "power2.inOut" },
              comboBeat,
            )
            .set(comboSheen, { opacity: 0 });
        }

        if (sparkA && sparkB) {
          waveTl.to(
            sparkA,
            {
              keyframes: [
                { x: -2.5, duration: 0.16, ease: "power2.out" },
                { x: 0, duration: 0.28, ease: "back.out(2)" },
              ],
            },
            comboBeat,
          );
          waveTl.to(
            sparkB,
            {
              keyframes: [
                { x: 2.5, duration: 0.16, ease: "power2.out" },
                { x: 0, duration: 0.28, ease: "back.out(2)" },
              ],
            },
            comboBeat,
          );
        }

        const endOffset = comboBeat + 0.22;
        wordsEndWave.forEach((word, index) => {
          waveTl.to(
            word,
            {
              keyframes: [
                {
                  y: -4,
                  scale: 1.05,
                  color: COLORS.terra,
                  duration: 0.16,
                  ease: "power2.out",
                },
                {
                  y: 0,
                  scale: 1,
                  color: COLORS.paper,
                  duration: 0.34,
                  ease: "power2.inOut",
                },
              ],
            },
            endOffset + index * 0.055,
          );
        });

        if (dpRing) {
          waveTl.fromTo(
            dpRing,
            { scale: 0.92, opacity: 0.75 },
            { scale: 1.24, opacity: 0, duration: 0.72, ease: "power2.out" },
            endOffset + wordsEndWave.length * 0.05,
          );
        }

        // Dramatic crisp entrance timeline triggered once the quote enters the eye line.
        const tl = gsap.timeline({
          defaults: { ease: "back.out(1.65)" },
          scrollTrigger: {
            trigger: quoteRef.current ?? section,
            start: "top 84%",
            end: "bottom 12%",
            toggleActions: "play none none reset",
            onLeaveBack: () => {
              waveTl.pause(0);
              resetArcs();
            },
          },
          onComplete: () => {
            if (!disposed) {
              waveTl.restart(true);
            }
          },
        });

        if (marks.length > 0) {
          tl.from(
            marks,
            {
              scale: 0.4,
              opacity: 0,
              rotation: -16,
              duration: 0.4,
              stagger: 0.38,
            },
            0,
          );
        }

        if (wordsStartEnter.length > 0) {
          tl.from(
            wordsStartEnter,
            {
              y: 26,
              scale: 0.84,
              rotationX: 38,
              skewY: 3,
              opacity: 0,
              transformPerspective: 700,
              duration: 0.48,
              stagger: 0.06,
            },
            0.03,
          );
          tl.fromTo(
            wordsStartEnter,
            { color: COLORS.lime },
            {
              color: COLORS.muted,
              duration: 0.42,
              stagger: 0.06,
              ease: "power2.out",
              clearProps: "color",
            },
            0.08,
          );
        }

        if (wordsMidEnter.length > 0) {
          tl.from(
            wordsMidEnter,
            {
              y: 28,
              scale: 0.82,
              rotationX: 38,
              skewY: -3,
              opacity: 0,
              transformPerspective: 700,
              duration: 0.48,
              stagger: 0.055,
            },
            0.2,
          );
          tl.fromTo(
            wordsMidEnter,
            { color: COLORS.terra },
            {
              color: COLORS.paper,
              duration: 0.4,
              stagger: 0.055,
              ease: "power2.out",
              clearProps: "color",
            },
            0.25,
          );
        }

        // Focal collision: Terracotta shadow + Lime plate converge into "combination".
        if (combo) {
          tl.from(
            combo,
            {
              scale: 0.82,
              y: 18,
              opacity: 0,
              duration: 0.34,
              ease: "power3.out",
            },
            0.34,
          );
        }

        if (comboShadow) {
          tl.fromTo(
            comboShadow,
            { x: 18, y: 12, rotation: 5, opacity: 0 },
            {
              x: 4,
              y: 4,
              rotation: -2,
              opacity: 1,
              duration: 0.48,
              ease: "back.out(1.9)",
            },
            0.36,
          );
        }

        if (comboPlate) {
          tl.fromTo(
            comboPlate,
            { x: -16, y: -10, scale: 0.74, rotation: -6, opacity: 0 },
            {
              x: 0,
              y: 0,
              scale: 1,
              rotation: -2,
              opacity: 1,
              duration: 0.52,
              ease: "back.out(2.05)",
            },
            0.36,
          );
        }

        if (sparkA && sparkB) {
          tl.from(
            sparkA,
            { x: -5, opacity: 0, duration: 0.34, ease: "power2.out" },
            0.46,
          );
          tl.from(
            sparkB,
            { x: 5, opacity: 0, duration: 0.34, ease: "power2.out" },
            0.46,
          );
        }

        if (sparks.length > 0) {
          const offsets = [
            { x: -18, y: -16 },
            { x: 18, y: -14 },
            { x: -16, y: 14 },
            { x: 20, y: 16 },
          ];
          sparks.forEach((dot, i) => {
            const vec = offsets[i % offsets.length];
            tl.fromTo(
              dot,
              { x: 0, y: 0, scale: 0.4, opacity: 1 },
              {
                x: vec.x,
                y: vec.y,
                scale: 0,
                opacity: 0,
                duration: 0.48,
                ease: "power3.out",
              },
              0.46,
            );
          });
        }

        if (comboSheen) {
          tl.fromTo(
            comboSheen,
            { xPercent: -140, opacity: 0 },
            { xPercent: 480, opacity: 0.9, duration: 0.65, ease: "power2.inOut" },
            0.5,
          ).set(comboSheen, { opacity: 0 });
        }

        if (arcs.length > 0) {
          tl.to(
            arcs,
            {
              strokeDashoffset: 0,
              duration: 0.52,
              stagger: 0.08,
              ease: "power2.inOut",
            },
            0.48,
          );
        }

        if (wordsEndEnter.length > 0) {
          tl.from(
            wordsEndEnter,
            {
              y: 26,
              scale: 0.84,
              rotationX: 34,
              skewY: 2.5,
              opacity: 0,
              transformPerspective: 700,
              duration: 0.46,
              stagger: 0.05,
            },
            0.48,
          );
          tl.fromTo(
            wordsEndEnter,
            { color: COLORS.lime },
            {
              color: COLORS.paper,
              duration: 0.38,
              stagger: 0.05,
              ease: "power2.out",
              clearProps: "color",
            },
            0.54,
          );
        }

        if (authorName && authorRole) {
          tl.from(
            [authorName, authorRole],
            {
              x: 16,
              opacity: 0,
              duration: 0.45,
              stagger: 0.07,
              ease: "power3.out",
            },
            0.66,
          );
        }

        if (dp) {
          tl.from(
            dp,
            {
              scale: 0.72,
              rotation: -8,
              opacity: 0,
              duration: 0.5,
              ease: "back.out(1.8)",
            },
            0.68,
          );
        }

        ScrollTrigger.create({
          trigger: section,
          start: "top bottom",
          end: "bottom top",
          onToggle: ({ isActive }) => {
            if (!isActive) {
              waveTl.pause();
            } else if (tl.progress() === 1) {
              waveTl.resume();
            }
          },
        });

        // The infinite reading wave records its colour targets inline on the
        // word spans. Those recorded values belong to the theme that was live
        // when the wave first ran; after a theme flip they paint warm-white
        // text on the light paper surface (i.e. invisible). Drop the inline
        // colour, clear GSAP's cached function values, and re-enter the wave
        // so the next beat resolves the tokens that are live now.
        const waveWords = [
          ...wordsStartWave,
          ...wordsMidWave,
          ...wordsEndWave,
        ];
        const resyncWaveColours = () => {
          const wasActive = waveTl.isActive();
          waveTl.pause();
          gsap.set(waveWords, { clearProps: "color" });
          waveTl.invalidate();
          if (wasActive) waveTl.restart(true);
        };
        const themeObserver = new MutationObserver(resyncWaveColours);
        themeObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-theme"],
        });

        return () => {
          themeObserver.disconnect();
        };
    });

    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!disposed) ScrollTrigger.refresh();
      });
    }

    return () => {
      disposed = true;
      mm.revert();
    };
  }, []);

  const canHoverPointer = () =>
    typeof window !== "undefined" &&
    !reducedMotionRef.current &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const popWord = (target: HTMLElement) => {
    if (typeof window === "undefined" || reducedMotionRef.current) return;
    gsap.fromTo(
      target,
      { y: 0, scale: 1 },
      {
        y: -5,
        scale: 1.09,
        duration: 0.16,
        yoyo: true,
        repeat: 1,
        ease: "power2.out",
        overwrite: "auto",
      },
    );
  };

  const handleComboEnter = () => {
    if (!canHoverPointer()) return;
    const plate = comboPlateRef.current;
    const shadow = comboShadowRef.current;
    if (plate) {
      gsap.to(plate, {
        scale: 1.05,
        rotation: 0,
        duration: 0.24,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
    if (shadow) {
      gsap.to(shadow, {
        x: 6,
        y: 6,
        rotation: -0.5,
        duration: 0.24,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  };

  const handleComboLeave = () => {
    if (!canHoverPointer()) return;
    const plate = comboPlateRef.current;
    const shadow = comboShadowRef.current;
    if (plate) {
      gsap.to(plate, {
        scale: 1,
        rotation: -2,
        duration: 0.3,
        ease: "back.out(1.7)",
        overwrite: "auto",
      });
    }
    if (shadow) {
      gsap.to(shadow, {
        x: 4,
        y: 4,
        rotation: -2,
        duration: 0.3,
        ease: "back.out(1.7)",
        overwrite: "auto",
      });
    }
  };

  const handleComboTap = () => {
    if (typeof window === "undefined" || reducedMotionRef.current) return;
    const plate = comboPlateRef.current;
    const sparkA = sparkARef.current;
    const sparkB = sparkBRef.current;
    if (plate) {
      gsap.fromTo(
        plate,
        { scale: 0.94 },
        {
          scale: 1.06,
          duration: 0.15,
          yoyo: true,
          repeat: 1,
          ease: "power2.out",
          overwrite: "auto",
        },
      );
    }
    if (sparkA && sparkB) {
      gsap.fromTo(sparkA, { x: -3 }, { x: 0, duration: 0.32, ease: "back.out(2)" });
      gsap.fromTo(sparkB, { x: 3 }, { x: 0, duration: 0.32, ease: "back.out(2)" });
    }
  };

  const handleAuthorEnter = () => {
    if (!canHoverPointer()) return;
    const dp = dpRef.current;
    if (dp) {
      gsap.to(dp, {
        scale: 1.07,
        duration: 0.24,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  };

  const handleAuthorLeave = () => {
    if (!canHoverPointer()) return;
    const dp = dpRef.current;
    if (dp) {
      gsap.to(dp, {
        scale: 1,
        duration: 0.28,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Founder perspective"
      className="border-t border-line bg-ink px-5 pt-16 pb-10 md:px-10 md:pt-24 md:pb-14 lg:pt-28 lg:pb-16"
    >
      <figure className="mx-auto max-w-4xl text-center">
        <blockquote
          ref={quoteRef}
          className="mx-auto max-w-sm font-serif text-[1.75rem] font-normal leading-[1.38] tracking-[-0.025em] text-balance sm:max-w-3xl sm:text-[2.3rem] sm:leading-[1.26] md:text-[2.95rem] md:leading-[1.22] lg:text-[3.45rem] lg:leading-[1.18]"
        >
          <span className="sm:block">
            <span
              aria-hidden="true"
              className="fq-mark mr-1 inline-block select-none text-[#E86A28]"
            >
              &ldquo;
            </span>
            {LINE_ONE_WORDS.map((word) => (
              <span key={word}>
                <span className="fq-word-start-enter inline-block">
                  <span
                    onClick={(e) => popWord(e.currentTarget)}
                    onMouseEnter={(e) => {
                      if (canHoverPointer()) popWord(e.currentTarget);
                    }}
                    className="fq-word-start-wave inline-block cursor-default text-muted"
                  >
                    {word}
                  </span>
                </span>{" "}
              </span>
            ))}
          </span>

          <span className="sm:mt-0.5 sm:block">
            {LINE_TWO_WORDS.map((word) => (
              <span key={word}>
                <span className="fq-word-mid-enter inline-block">
                  <span
                    onClick={(e) => popWord(e.currentTarget)}
                    onMouseEnter={(e) => {
                      if (canHoverPointer()) popWord(e.currentTarget);
                    }}
                    className="fq-word-mid-wave inline-block cursor-default text-paper"
                  >
                    {word}
                  </span>
                </span>{" "}
              </span>
            ))}

            <span
              ref={comboRef}
              onClick={handleComboTap}
              onMouseEnter={handleComboEnter}
              onMouseLeave={handleComboLeave}
              className="relative mx-1 mt-0.5 mb-2.5 inline-flex cursor-pointer items-center align-middle select-none sm:mx-2 sm:mb-3"
            >
              {/* Impact micro-sparks released as plates converge */}
              <span
                aria-hidden="true"
                className="fq-burst pointer-events-none absolute -top-1 left-2 size-1.5 rotate-45 bg-lime opacity-0"
              />
              <span
                aria-hidden="true"
                className="fq-burst pointer-events-none absolute -top-1 right-2 size-1.5 rounded-full bg-[#E86A28] opacity-0"
              />
              <span
                aria-hidden="true"
                className="fq-burst pointer-events-none absolute bottom-0 left-3 size-1.5 rounded-full bg-[#E86A28] opacity-0"
              />
              <span
                aria-hidden="true"
                className="fq-burst pointer-events-none absolute right-2 bottom-0 size-1.5 rotate-45 bg-lime opacity-0"
              />

              <span
                ref={comboWaveRef}
                className="relative inline-flex items-center"
              >
                {/* Warm sunlit terracotta offset contour */}
                <span
                  ref={comboShadowRef}
                  aria-hidden="true"
                  className="absolute inset-0 translate-x-[4px] translate-y-[4px] -rotate-[2deg] rounded-[10px] border-[1.5px] border-ink bg-[#E86A28]"
                />

                {/* High-contrast luminous lime synthesis badge */}
                <span
                  ref={comboPlateRef}
                  className="relative inline-flex -rotate-[2deg] items-center overflow-hidden rounded-[10px] border-[1.5px] border-ink bg-lime px-3 py-0.5 sm:px-4 sm:py-1"
                >
                  <span
                    aria-hidden="true"
                    className="fq-combo-sheen pointer-events-none absolute inset-y-0 left-0 w-10 -skew-x-12 bg-paper/45 opacity-0"
                  />

                  <svg
                    viewBox="0 0 18 18"
                    aria-hidden="true"
                    className="mr-1.5 size-3.5 shrink-0 sm:mr-2 sm:size-4"
                  >
                    <circle
                      ref={sparkARef}
                      cx="6.5"
                      cy="9"
                      r="4.2"
                      fill="#E86A28"
                      stroke="#0B0D0C"
                      strokeWidth="1.4"
                    />
                    <circle ref={sparkBRef} cx="11.5" cy="9" r="4.2" fill="#0B0D0C" />
                    <circle cx="9" cy="9" r="1.4" fill="#C8F169" />
                  </svg>

                  <span
                    style={{
                      fontFamily: 'var(--font-portal-display), "Helvetica Neue", sans-serif',
                    }}
                    className="text-[1.35rem] font-bold leading-[1.12] tracking-[-0.03em] text-ink sm:text-[1.95rem] md:text-[2.45rem] lg:text-[2.8rem]"
                  >
                    combination
                  </span>
                </span>
              </span>

              {/* Dual-colour curved synthesis underline */}
              <svg
                viewBox="0 0 220 18"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-2.5 left-1 right-1 h-2.5 w-[calc(100%-0.5rem)] overflow-visible sm:-bottom-3 sm:h-3"
              >
                <path
                  className="fq-arc"
                  d="M4 11 C 58 4, 152 4, 214 10"
                  fill="none"
                  stroke="var(--color-lime)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <path
                  className="fq-arc"
                  d="M16 15 C 74 10, 146 10, 206 14"
                  fill="none"
                  stroke="#E86A28"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeOpacity="0.9"
                />
              </svg>
            </span>{" "}
          </span>

          <span className="sm:block">
            {LINE_THREE_WORDS.map((word, index) => (
              <span key={word}>
                <span className="fq-word-end-enter inline-block">
                  <span
                    onClick={(e) => popWord(e.currentTarget)}
                    onMouseEnter={(e) => {
                      if (canHoverPointer()) popWord(e.currentTarget);
                    }}
                    className="fq-word-end-wave inline-block cursor-default text-paper"
                  >
                    {word}
                  </span>
                </span>
                {index < LINE_THREE_WORDS.length - 1 ? " " : null}
              </span>
            ))}
            <span
              aria-hidden="true"
              className="fq-mark ml-1 inline-block select-none text-[#E86A28]"
            >
              &rdquo;
            </span>
          </span>
        </blockquote>

        {/* Open borderless attribution lockup: DP larger and anchored on the RIGHT */}
        <figcaption className="mt-9 flex justify-center sm:mt-11">
          <div
            ref={authorRef}
            onMouseEnter={handleAuthorEnter}
            onMouseLeave={handleAuthorLeave}
            className="inline-flex max-w-full items-center gap-3.5 sm:gap-4"
          >
            <div className="min-w-0 text-right">
              <p className="fq-author-name font-sans text-[15px] font-semibold leading-snug tracking-[-0.01em] text-paper sm:text-base">
                {FOUNDER.name}
              </p>
              <p className="fq-author-role mt-0.5 font-sans text-xs leading-snug text-muted sm:text-[13px]">
                {FOUNDER.role}
              </p>
            </div>

            <div
              ref={dpRef}
              className="relative size-[50px] shrink-0 rounded-full border border-[#E86A28]/80 bg-ink p-[2px] sm:size-[54px]"
            >
              <span
                ref={dpRingRef}
                aria-hidden="true"
                className="pointer-events-none absolute -inset-1 rounded-full border border-[#E86A28]/45 opacity-0"
              />
              <div className="size-full overflow-hidden rounded-full bg-card">
                <Image
                  src="/avatars/tarun-dilwal.jpg"
                  alt={`${FOUNDER.name}, ${FOUNDER.role}`}
                  width={108}
                  height={108}
                  className="size-full scale-[1.07] object-cover object-center"
                />
              </div>
            </div>
          </div>
        </figcaption>
      </figure>
    </section>
  );
}
