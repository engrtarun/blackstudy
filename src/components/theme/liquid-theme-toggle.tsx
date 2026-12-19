"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import gsap from "gsap";
import { Moon, Sun } from "lucide-react";
import {
  getServerThemeSnapshot,
  getThemeSnapshot,
  setTheme,
  subscribeToTheme,
} from "@/lib/theme";
import { cn } from "@/lib/utils";

type Variant = "topbar" | "rail";

const subscribeNoop = () => () => {};
const getHydrated = () => true;
const getServerHydrated = () => false;

/**
 * Liquid glass theme switch, rebuilt from the Dribbble reference
 * (references/liquid-glass-theme/reference.mp4).
 *
 * The anatomy is four layers, not a track plus a round knob:
 *
 *   track   frosted stadium, carries the label
 *   lens    a glass bubble ~1.5x taller than the track, centred on the knob
 *   trail   a second lens that lags behind and fades, so the bubble reads as
 *           a liquid dumbbell while it travels
 *   knob    a squircle chip that fills ~95% of the track height and holds
 *           the icon
 *
 * On toggle the track flips immediately, the knob leads, the lens trails and
 * stretches, the old icon bursts out and the new one blooms in with a spark.
 * The reference does the whole move in ~0.35s with a long soft settle; that is
 * what the elastic scales below reproduce.
 *
 * Desktop only by contract: CSS hides `.liquid-switch` below 1024px and the
 * light tokens only exist above it, so a shared browser profile can never
 * carry light mode onto a phone.
 */
export function LiquidThemeToggle({
  variant = "topbar",
  className,
}: {
  variant?: Variant;
  className?: string;
}) {
  const theme = useSyncExternalStore(
    subscribeToTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );
  const isLight = theme === "light";

  const buttonRef = useRef<HTMLButtonElement>(null);
  const lensRef = useRef<HTMLSpanElement>(null);
  const trailRef = useRef<HTMLSpanElement>(null);
  const knobRef = useRef<HTMLSpanElement>(null);
  const sparkRef = useRef<HTMLSpanElement>(null);
  const sunRef = useRef<HTMLSpanElement>(null);
  const moonRef = useRef<HTMLSpanElement>(null);
  const lightLabelRef = useRef<HTMLSpanElement>(null);
  const darkLabelRef = useRef<HTMLSpanElement>(null);

  const mountedRef = useRef(false);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const lastWidthRef = useRef(0);

  // SSR always renders the dark skin because the saved theme lives in
  // localStorage. Until hydration flips this, CSS drives the skin from <html
  // data-theme>, which the blocking script has already set; after mount the
  // button's own state can lead the page during a toggle.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    getHydrated,
    getServerHydrated,
  );

  // The button box is exactly the lens bounds, so travel is simply the button
  // width minus one lens diameter. Measuring keeps both ends exact at any
  // zoom level and both variants.
  const travel = useCallback(() => {
    const button = buttonRef.current;
    const lens = lensRef.current;
    if (!button || !lens) return 0;
    return Math.max(0, button.clientWidth - lens.offsetWidth);
  }, []);

  useEffect(() => {
    const button = buttonRef.current;
    const lens = lensRef.current;
    const trail = trailRef.current;
    const knob = knobRef.current;
    const spark = sparkRef.current;
    const sun = sunRef.current;
    const moon = moonRef.current;
    const lightLabel = lightLabelRef.current;
    const darkLabel = darkLabelRef.current;
    if (!button || !lens || !trail || !knob) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    timelineRef.current?.kill();

    const endState = (light: boolean) => {
      const x = light ? 0 : travel();
      gsap.set([knob, lens, trail], { x, scaleX: 1, scaleY: 1 });
      gsap.set(trail, { opacity: 0 });
      gsap.set(sun, { opacity: light ? 1 : 0, scale: 1, rotate: 0 });
      gsap.set(moon, { opacity: light ? 0 : 1, scale: 1, rotate: 0 });
      gsap.set(spark, { opacity: 0, scale: 0.4 });
      gsap.set(lightLabel, { opacity: light ? 1 : 0, y: 0 });
      gsap.set(darkLabel, { opacity: light ? 0 : 1, y: 0 });
    };

    // First paint must be still and must trust the DOM: the blocking script
    // already restored a saved preference, while React's first snapshot is
    // always the server's "dark".
    if (!mountedRef.current) {
      mountedRef.current = true;
      endState(document.documentElement.dataset.theme === "light");
      return;
    }

    if (reduced) {
      endState(isLight);
      return;
    }

    const target = isLight ? 0 : travel();
    const from = Number(gsap.getProperty(knob, "x")) || 0;
    // Hydration can deliver the real theme one render after the DOM read
    // above. If the knob is already where it belongs, do not fire a timeline.
    if (Math.abs(from - target) < 0.5) {
      endState(isLight);
      return;
    }

    const direction = target > from ? 1 : -1;
    const incoming = isLight ? sun : moon;
    const outgoing = isLight ? moon : sun;
    const inLabel = isLight ? lightLabel : darkLabel;
    const outLabel = isLight ? darkLabel : lightLabel;

    // A rapid second click can land mid-flight. Clear every property the
    // timeline owns so the new run starts from a known state instead of
    // inheriting half a fade.
    gsap.killTweensOf([knob, lens, trail, spark, sun, moon, lightLabel, darkLabel]);

    const tl = gsap.timeline();
    timelineRef.current = tl;

    const settle = "elastic.out(1, 0.55)";

    // Travel. The knob leads, the lens follows a hair late, the trail lags
    // further and fades out once the pair overlaps again. The reference
    // lands the knob in ~0.34s; the long part is the elastic settle, not the
    // translation.
    tl.to(knob, { x: target, duration: 0.36, ease: "power3.inOut" }, 0)
      .to(lens, { x: target, duration: 0.42, ease: "power2.inOut" }, 0.01)
      .to(trail, { x: target, duration: 0.5, ease: "power3.inOut" }, 0.06)
      .to(trail, { opacity: 0.38, duration: 0.14, ease: "power1.out" }, 0.02)
      .to(trail, { opacity: 0, duration: 0.26, ease: "power1.in" }, 0.18)
      // Liquid squash: the leading edge stretches into the direction of
      // travel, then the elastic settle pulls both shapes back to a circle.
      .to(knob, { scaleX: 1.16, scaleY: 0.94, duration: 0.14, ease: "power2.out" }, 0)
      .to(knob, { scaleX: 1, scaleY: 1, duration: 0.55, ease: settle }, 0.12)
      .to(lens, { scaleX: 1.28, scaleY: 0.95, duration: 0.18, ease: "power2.out" }, 0)
      .to(lens, { scaleX: 1, scaleY: 1, duration: 0.62, ease: settle }, 0.16)
      // Icon swap. The old glyph bursts outward while the new one spins in
      // with a back overshoot; a ring of light fires from the chip centre.
      .to(
        outgoing,
        {
          opacity: 0,
          scale: 1.45,
          rotate: direction * 95,
          duration: 0.2,
          ease: "power2.in",
        },
        0,
      )
      .fromTo(
        incoming,
        { opacity: 0, scale: 0.35, rotate: -direction * 120 },
        {
          opacity: 1,
          scale: 1,
          rotate: 0,
          duration: 0.46,
          ease: "back.out(2.1)",
        },
        0.12,
      )
      .fromTo(
        spark,
        { opacity: 0.85, scale: 0.35 },
        { opacity: 0, scale: 2.05, duration: 0.46, ease: "power2.out" },
        0.12,
      )
      // Labels cross-fade in place, each nudged away from the incoming one.
      .to(
        outLabel,
        { opacity: 0, y: -direction * 4, duration: 0.16, ease: "power1.in" },
        0,
      )
      .fromTo(
        inLabel,
        { opacity: 0, y: direction * 5 },
        { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" },
        0.08,
      );

    return () => {
      tl.kill();
      if (timelineRef.current === tl) timelineRef.current = null;
    };
  }, [isLight, travel]);

  // Reposition when the rail / window changes width. Skip while the toggle
  // timeline is running so an initial ResizeObserver callback cannot snap the
  // knob to its destination.
  useEffect(() => {
    const button = buttonRef.current;
    const lens = lensRef.current;
    const trail = trailRef.current;
    const knob = knobRef.current;
    if (!button || !lens || !trail || !knob) return;

    const place = () => {
      const width = button.clientWidth;
      if (width === lastWidthRef.current) return;
      lastWidthRef.current = width;
      if (timelineRef.current?.isActive()) return;
      const x = isLight ? 0 : travel();
      gsap.set([knob, lens, trail], { x });
    };

    lastWidthRef.current = button.clientWidth;
    const observer = new ResizeObserver(place);
    observer.observe(button);
    return () => observer.disconnect();
  }, [isLight, travel]);

  return (
    <button
      ref={buttonRef}
      type="button"
      role="switch"
      aria-checked={isLight}
      aria-label="Light mode"
      title={isLight ? "Switch to dark mode" : "Switch to light mode"}
      data-variant={variant}
      data-mounted={mounted ? "true" : undefined}
      data-state={mounted ? (isLight ? "light" : "dark") : undefined}
      onClick={(event) => {
        const anchor = lensRef.current ?? buttonRef.current;
        const rect = anchor?.getBoundingClientRect();
        const origin =
          rect && rect.width > 0 && rect.height > 0
            ? {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              }
            : event.clientX || event.clientY
              ? { x: event.clientX, y: event.clientY }
              : undefined;
        setTheme(isLight ? "dark" : "light", origin);
      }}
      className={cn("liquid-switch group", className)}
    >
      <span aria-hidden className="liquid-switch__track">
        <span
          ref={lightLabelRef}
          className="liquid-switch__label liquid-switch__label--light"
        >
          Light
        </span>
        <span
          ref={darkLabelRef}
          className="liquid-switch__label liquid-switch__label--dark"
        >
          Dark
        </span>
      </span>
      <span ref={trailRef} aria-hidden className="liquid-switch__trail" />
      <span ref={lensRef} aria-hidden className="liquid-switch__lens" />
      <span ref={knobRef} aria-hidden className="liquid-switch__knob">
        <span className="liquid-switch__aura" />
        <span ref={sparkRef} className="liquid-switch__spark" />
        <span ref={sunRef} className="liquid-switch__icon liquid-switch__icon--sun">
          <Sun strokeWidth={2.05} />
        </span>
        <span ref={moonRef} className="liquid-switch__icon liquid-switch__icon--moon">
          <Moon fill="currentColor" strokeWidth={0} />
        </span>
      </span>
    </button>
  );
}
