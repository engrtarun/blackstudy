"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { isPortalPath } from "@/lib/portal-routes";

/**
 * Instagram-style navigation progress bar.
 *
 * A 4px strip pinned to the very top of the viewport that fills left to right
 * while a client-side navigation is in flight. The existing page stays put —
 * this only overlays, it never replaces content (the route `loading.tsx`
 * skeleton still owns the content slot).
 *
 * ## When it appears
 *
 * On every in-app link click (and on back/forward). Prefetched routes can
 * finish in a few milliseconds, so the strip is revealed immediately and then
 * held for `MIN_VISIBLE_MS` before the sweep starts — a fast navigation still
 * shows a bar instead of a blink that is gone before the eye catches it.
 * Once shown it cannot vanish before the fade because the display value eases
 * toward its target rather than snapping.
 *
 * ## How progress is faked
 *
 * The real duration of a navigation is unknown, so the bar never reports a real
 * percentage. A trickle raises the *target* toward `TRICKLE_CAP` on an
 * ease-out curve (fast at first, crawling near the cap, never reaching it),
 * while a `requestAnimationFrame` loop eases the *displayed* value toward that
 * target. Finishing jumps the target to 1, the display sweeps the rest of the
 * way — which is where the last colours land — then the bar fades and resets.
 *
 * Only `clip-path`, `opacity` and `background-color` are written — never
 * `width` — so nothing here triggers layout. The colour is a hard switch
 * across `BANDS` keyed to the displayed value: every colour is a solid, static
 * value, and there is no gradient or blend between them.
 */

/* Tuning ------------------------------------------------------------------ */

/** Even a prefetched navigation keeps the strip visible this long. */
const MIN_VISIBLE_MS = 320;
/** Trickle cadence. Kept short so the colour sweep never feels like a crawl. */
const TRICKLE_MS = 140;
/** The trickle approaches but never reaches this on its own. */
const TRICKLE_CAP = 0.9;
/** How much of the gap the display closes per frame. */
const EASE = 0.22;
/** Displayed value considered complete; the fade starts here. */
const COMPLETE_AT = 0.995;
/** Never let a bar hang if a navigation signal goes missing. */
const FAIL_SAFE_MS = 4000;
/** Opacity fade out on completion. */
const FADE_MS = 120;
/** First position once shown — reads as "started", not "empty". */
const INITIAL = 0.08;

/**
 * The five colours the bar steps through as it fills. The order is
 * deliberate: paper opens, lime carries the brand through the first half,
 * safed sits dead centre as a brief flash, hara follows, and kesari owns the
 * whole tail — so the finish, the part the eye dwells on longest, is orange.
 * Each entry owns a slice of the progress range via `upto`, and the slices
 * are deliberately unequal: kesari the longest (0.70–1), safed the briefest
 * (0.44–0.56), so white passes instead of lingering. Safed and paper are
 * never adjacent — both are near-white and would read as one long stretch.
 * The colour is a hard switch, never a blend, so the palette stays static;
 * these hexes mirror the `--color-lime` / `--color-paper` tokens and the
 * Vedixa orb colours in `globals.css`.
 */
const BANDS = [
  { upto: 0.18, color: "var(--color-paper)" }, // paper — opens the bar
  { upto: 0.44, color: "var(--color-lime)" }, // lime — brand, widest non-flag slice
  { upto: 0.56, color: "#ffffff" }, // safed — dead centre, narrowest slice
  { upto: 0.7, color: "#138808" }, // hara
  { upto: 1, color: "#ff9933" }, // kesari — last, widest of all
] as const;

function bandFor(value: number): string {
  for (const band of BANDS) {
    if (value < band.upto) return band.color;
  }
  return BANDS[BANDS.length - 1].color; // value === 1 lands on kesari
}

type Phase = "idle" | "running" | "finishing" | "fading";

/* Component --------------------------------------------------------------- */

export function TopProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const trackRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);

  const phaseRef = useRef<Phase>("idle");
  const targetRef = useRef(0);
  const shownRef = useRef(0);

  const rafRef = useRef<number | null>(null);
  const trickleRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const failRef = useRef<number | null>(null);
  const fadeUntilRef = useRef(0);
  const shownAtRef = useRef(0);

  /** Called by the URL effect below; assigned inside the mount effect. */
  const finishRef = useRef<() => void>(() => {});

  /* Mount: listeners + the whole state machine. Refs only, so the listeners
     attached on first render stay valid for the life of the component. */
  useEffect(() => {
    const track = trackRef.current;
    const fill = fillRef.current;
    if (!track || !fill) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    let paintedBand = "";
    const paint = (value: number) => {
      fill.style.clipPath = `inset(0 ${(1 - value) * 100}% 0 0)`;
      const band = bandFor(value);
      if (band !== paintedBand) {
        paintedBand = band;
        fill.style.backgroundColor = band;
      }
    };

    const setState = (state: Phase) => {
      track.dataset.state = state;
      if (state === "running" || state === "finishing" || state === "fading") {
        document.documentElement.setAttribute("aria-busy", "true");
      } else {
        document.documentElement.removeAttribute("aria-busy");
      }
    };

    const clearFinishTimer = () => {
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
    };
    const clearTrickle = () => {
      if (trickleRef.current !== null) {
        window.clearInterval(trickleRef.current);
        trickleRef.current = null;
      }
    };
    const clearFail = () => {
      if (failRef.current !== null) {
        window.clearTimeout(failRef.current);
        failRef.current = null;
      }
    };
    const clearRaf = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    const finish = () => {
      if (phaseRef.current !== "running") return; // idle or already finishing
      // Prefetched navigations can finish in milliseconds. Hold the strip
      // long enough to register, then sweep to the end — a fast nav still
      // gets a visible bar instead of a blink nobody sees.
      const remaining = MIN_VISIBLE_MS - (performance.now() - shownAtRef.current);
      if (remaining > 0) {
        if (finishTimerRef.current === null) {
          finishTimerRef.current = window.setTimeout(() => {
            finishTimerRef.current = null;
            finish();
          }, remaining);
        }
        return;
      }
      clearTrickle();
      clearFail();
      targetRef.current = 1;
      phaseRef.current = "finishing";
      setState("finishing");
    };
    // During a first load the pathname effect also runs on mount. Ignore that
    // signal until the document has actually loaded — the `load` listener
    // below owns the finish for that case.
    finishRef.current = () => {
      if (document.readyState !== "complete") return;
      finish();
    };

    const loop = () => {
      const phase = phaseRef.current;

      if (phase === "fading") {
        if (performance.now() >= fadeUntilRef.current) {
          targetRef.current = 0;
          shownRef.current = 0;
          paint(0);
          phaseRef.current = "idle";
          setState("idle");
          rafRef.current = null;
          return;
        }
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      const target = targetRef.current;
      let shown = shownRef.current + (target - shownRef.current) * EASE;
      if (Math.abs(target - shown) < 0.0005) shown = target;
      shownRef.current = shown;
      paint(shown);

      if (phase === "finishing" && shown >= COMPLETE_AT) {
        phaseRef.current = "fading";
        fadeUntilRef.current = performance.now() + (reduced.matches ? 0 : FADE_MS);
        setState("fading");
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    const show = () => {
      // Re-read the URL rather than a ref: it is current at reveal time and
      // keeps the long-lived listener free of render-phase ref writes.
      if (isPortalPath(window.location.pathname)) return;

      // A new navigation can interrupt the previous one's fade, so nothing
      // from the old run is allowed to keep ticking.
      clearRaf();
      clearTrickle();
      clearFail();
      clearFinishTimer();

      phaseRef.current = "running";
      setState("running");
      targetRef.current = INITIAL;
      shownRef.current = 0;
      shownAtRef.current = performance.now();
      paint(0);

      rafRef.current = requestAnimationFrame(loop);

      trickleRef.current = window.setInterval(() => {
        if (phaseRef.current !== "running") return;
        const current = targetRef.current;
        targetRef.current = Math.min(
          TRICKLE_CAP,
          current + (TRICKLE_CAP - current) * 0.2 + 0.01,
        );
      }, TRICKLE_MS);

      failRef.current = window.setTimeout(finish, FAIL_SAFE_MS);
    };

    const start = () => {
      if (isPortalPath(window.location.pathname)) return;
      // Re-entrant: a second click while the bar is filling changes nothing.
      if (phaseRef.current === "running") return;
      show();
    };

    /* Triggers ------------------------------------------------------------ */

    const onAnchorClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as HTMLElement | null)?.closest?.("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/")) return; // external, mailto, #anchor
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      // No navigation happens on a hash/in-page link or on the current URL —
      // arming the bar there would leave a strip hanging until the fail-safe.
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search
      ) return;

      start();
    };

    // Capture phase, so the bar is armed before Next's own link handler runs.
    document.addEventListener("click", onAnchorClick, true);
    window.addEventListener("popstate", start);

    setState("idle");
    paint(0);

    // A full page load hydrates before the document finishes loading more
    // often than people expect. Reveal the strip right away and let `load`
    // finish it, so the bar shows on the first load too — not just on links.
    const onInitialLoad = () => finish();
    if (document.readyState !== "complete") {
      show();
      window.addEventListener("load", onInitialLoad, { once: true });
    }

    return () => {
      document.removeEventListener("click", onAnchorClick, true);
      window.removeEventListener("popstate", start);
      window.removeEventListener("load", onInitialLoad);
      clearFinishTimer();
      clearTrickle();
      clearFail();
      clearRaf();
      document.documentElement.removeAttribute("aria-busy");
    };
  }, []);

  /* Finish signal: the official App Router replacement for `router.events`
     (see next/navigation docs — compose usePathname + useSearchParams). */
  useEffect(() => {
    finishRef.current();
  }, [pathname, searchParams]);

  return (
    <div ref={trackRef} className="bs-top-progress" aria-hidden="true">
      <div ref={fillRef} className="bs-top-progress__fill" />
    </div>
  );
}
