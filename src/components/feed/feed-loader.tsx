"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/wordmark";

const DURATION_MS = 2800;
const HOLD_MS = 500;
const FADE_MS = 450;

const WORDMARK_MASK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-18 -758 4611 1092" width="1200" height="284"><g transform="scale(1 -1)" fill="#fff" color="#fff"><path transform="translate(-84 0)" d="M388 700Q479 700 526 655Q573 609 573 525Q573 480 553 443Q532 407 492 385Q451 364 392 363L392 396Q426 396 464 386Q501 377 535 355Q568 333 589 296Q610 259 610 205Q610 145 590 105Q571 65 538 42Q505 19 467 10Q428 0 389 0H130Q111 0 97 13Q84 27 84 47V653Q84 673 97 687Q111 700 130 700ZM375 609H171L183 626V398L172 410H377Q416 410 445 436Q474 461 474 511Q474 559 448 584Q421 609 375 609ZM383 318H176L183 326V79L175 89H387Q442 89 476 117Q511 145 511 205Q511 252 491 277Q472 301 442 310Q413 318 383 318Z"/><path transform="translate(476 0)" d="M172 47Q172 27 158 13Q145 0 125 0Q106 0 93 13Q80 27 80 47V693Q80 713 93 727Q107 740 126 740Q146 740 159 727Q172 713 172 693Z"/><path transform="translate(646 0)" d="M501 529Q521 529 534 516Q547 503 547 482V47Q547 27 533 13Q520 0 501 0Q480 0 468 13Q455 27 455 47V128L474 127Q474 107 460 84Q445 60 420 39Q394 18 360 4Q325 -10 285 -10Q217 -10 162 25Q107 61 76 122Q44 184 44 263Q44 343 76 404Q108 465 162 500Q216 535 283 535Q326 535 362 521Q399 507 426 484Q453 461 469 435Q484 408 484 384L455 384V482Q455 502 468 515Q480 529 501 529ZM296 75Q344 75 381 99Q418 124 438 167Q459 210 459 263Q459 316 438 358Q418 400 381 425Q344 450 296 450Q249 450 212 425Q175 401 154 359Q133 317 133 263Q133 210 154 167Q175 124 211 99Q248 75 296 75Z"/><path transform="translate(1188 0)" d="M303 535Q356 535 398 523Q439 512 463 492Q487 472 487 447Q487 431 477 417Q467 404 450 404Q435 404 426 409Q417 414 409 421Q402 429 389 435Q378 442 356 446Q333 450 314 450Q261 450 221 425Q181 400 159 358Q136 316 136 262Q136 209 158 166Q180 124 219 99Q258 75 310 75Q341 75 361 80Q381 85 395 92Q412 101 421 111Q431 121 450 121Q469 121 480 108Q491 96 491 78Q491 57 465 37Q439 17 395 3Q352 -10 299 -10Q222 -10 164 26Q107 62 76 123Q44 185 44 262Q44 340 77 401Q110 463 168 499Q227 535 303 535Z"/><path transform="translate(1645 0)" d="M126 0Q106 0 93 13Q80 27 80 47V693Q80 713 93 727Q106 740 126 740Q146 740 159 727Q172 713 172 693V47Q172 27 159 13Q146 0 126 0ZM454 525Q471 525 485 510Q498 496 498 481Q498 462 480 446L163 165L159 272L421 510Q435 525 454 525ZM466 1Q446 1 432 16L227 234L296 298L498 81Q512 65 512 46Q512 26 496 13Q480 1 466 1Z"/><path transform="translate(2177 0)" d="M294 -10Q221 -10 165 10Q109 31 58 78Q49 86 44 96Q38 107 38 118Q38 136 51 150Q65 164 84 164Q99 164 112 153Q150 116 194 98Q237 79 293 79Q335 79 369 92Q403 105 423 129Q444 152 444 183Q443 220 422 244Q401 269 362 285Q323 302 270 313Q222 323 182 339Q143 355 115 379Q87 403 72 437Q57 471 57 515Q57 575 88 619Q119 662 173 686Q228 710 296 710Q359 710 414 690Q469 670 502 636Q525 617 525 595Q525 578 511 564Q497 550 479 550Q467 550 457 558Q440 575 414 589Q387 604 357 612Q326 621 296 621Q251 621 218 608Q185 596 167 573Q149 550 149 519Q149 483 169 460Q190 438 226 423Q262 409 307 397Q359 386 402 371Q444 355 474 332Q505 309 521 273Q537 238 537 186Q537 128 504 84Q471 40 417 15Q362 -10 294 -10Z"/><path transform="translate(2738 0)" d="M59 517H294Q313 517 325 505Q337 492 337 474Q337 456 325 444Q313 432 294 432H59Q41 432 29 445Q16 457 16 476Q16 493 29 505Q41 517 59 517ZM164 650Q184 650 197 637Q210 623 210 603V132Q210 111 216 100Q223 89 234 84Q244 80 256 80Q266 80 274 84Q282 87 293 87Q305 87 314 77Q323 67 323 49Q323 28 299 14Q276 0 247 0Q231 0 209 2Q187 5 166 17Q146 28 132 54Q118 81 118 128V603Q118 623 131 637Q145 650 164 650Z"/><path transform="translate(3048 0)" d="M461 522Q481 522 494 509Q507 495 507 476V209Q507 106 450 49Q392 -9 289 -9Q185 -9 128 49Q71 106 71 209V476Q71 495 84 509Q98 522 117 522Q137 522 150 509Q163 495 163 476V209Q163 143 196 109Q228 76 289 76Q350 76 383 109Q415 143 415 209V476Q415 495 428 509Q441 522 461 522Z"/><path transform="translate(3551 0)" d="M501 740Q521 740 534 727Q547 714 547 693V47Q547 27 533 13Q520 0 501 0Q480 0 468 13Q455 27 455 47V128L474 130Q474 110 460 86Q445 61 420 40Q394 18 360 4Q325 -10 285 -10Q217 -10 163 25Q108 60 76 122Q44 183 44 262Q44 342 76 403Q108 465 162 500Q216 535 283 535Q325 535 362 521Q398 507 425 484Q453 461 468 435Q484 408 484 384L455 384V693Q455 713 468 727Q480 740 501 740ZM296 75Q344 75 381 99Q418 124 438 166Q459 209 459 262Q459 316 438 358Q418 401 381 425Q344 450 296 450Q249 450 212 425Q175 401 154 358Q133 316 133 262Q133 209 154 167Q175 124 212 99Q249 75 296 75Z"/><path transform="translate(4068 0)" d="M461 528Q481 528 494 514.5Q507 501 507 481.3L507 40H415.6L415.6 115.8L429.9 91.5Q414 59.5 387.4 37Q360.9 14.4 325.7 2.2Q290.5 -10 248 -10Q191.8 -10 152.3 14.5Q112.8 39 92.1 82.3Q71.3 125.7 71.3 182.3V481.3Q71.3 501 84.3 514.5Q97.3 528 117.3 528Q137.4 528 150.3 514.5Q163.3 501 163.3 481.3V205.8Q163.3 138.7 192.9 106.7Q222.4 74.8 281.8 74.8Q320.3 74.8 350.1 91.5Q379.8 108.1 397.4 137.9Q414.9 167.8 414.9 205.8V481.3Q414.9 501 427.9 514.5Q440.9 528 461 528Z"/><path transform="translate(4068 0)" d="M461.3 170.0L461.3 -150.0C461.3 -212.2 401.9 -264.1 324.4 -269.5C246.9 -275.0 177.1 -232.1 163.6 -170.8C150.1 -109.6 197.4 -50.2 272.5 -34.1" fill="none" stroke="#fff" stroke-width="91.4" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Global instant-launch 60fps HTML5 Canvas liquid loader for `/feed`.
 * Shows on every visit and click to `/feed` with full-brightness luminous
 * pure-white organic waves synced 1:1 with the percentage counter.
 */
export function FeedLoader() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(pathname === "/feed");
  const [runId, setRunId] = useState(0);

  const overlayRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const pctRef = useRef<HTMLSpanElement>(null);
  const lastClickRunRef = useRef(0);
  const prevPathnameRef = useRef<string | null>(null);

  const startLoader = useCallback(() => {
    if (prefersReducedMotion()) return;
    lastClickRunRef.current = Date.now();
    setVisible(true);
    setRunId((n) => n + 1);
  }, []);

  // Launch instantly on ANY click targeting `/feed` (even re-clicking Feed).
  useEffect(() => {
    const onDocumentClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      const rawHref = anchor.getAttribute("href");
      if (!rawHref) return;
      try {
        const url = new URL(rawHref, window.location.origin);
        if (url.origin !== window.location.origin) return;
        if (url.pathname === "/feed") {
          startLoader();
        }
      } catch {
        // ignore invalid href
      }
    };
    document.addEventListener("click", onDocumentClick, true);
    return () => document.removeEventListener("click", onDocumentClick, true);
  }, [startLoader]);

  // Trigger fresh on every route transition INTO `/feed` (back/forward/URL)
  // without double-restarting if the click handler just fired it.
  useEffect(() => {
    const prev = prevPathnameRef.current;
    prevPathnameRef.current = pathname;
    if (pathname !== "/feed") return;
    if (prev === "/feed") return;
    if (Date.now() - lastClickRunRef.current < 2200) return;
    const id = requestAnimationFrame(() => startLoader());
    return () => cancelAnimationFrame(id);
  }, [pathname, startLoader]);

  useEffect(() => {
    if (!visible) return;
    if (prefersReducedMotion()) {
      const id = requestAnimationFrame(() => setVisible(false));
      return () => cancelAnimationFrame(id);
    }

    const overlay = overlayRef.current;
    const canvas = canvasRef.current;
    if (!overlay || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    overlay.style.opacity = "1";
    overlay.style.pointerEvents = "auto";

    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = 680;
    const height = Math.round((680 * 1092) / 4611);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = width * dpr;
    maskCanvas.height = height * dpr;
    const maskCtx = maskCanvas.getContext("2d");

    const liquidCanvas = document.createElement("canvas");
    liquidCanvas.width = width * dpr;
    liquidCanvas.height = height * dpr;
    const liquidCtx = liquidCanvas.getContext("2d");
    if (!maskCtx || !liquidCtx) return;

    maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    liquidCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let maskReady = false;
    const maskImg = new Image();
    maskImg.onload = () => {
      maskCtx.clearRect(0, 0, width, height);
      maskCtx.drawImage(maskImg, 0, 0, width, height);
      maskReady = true;
    };
    maskImg.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(WORDMARK_MASK_SVG)}`;

    let rafId = 0;
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    let finished = false;
    let startTime = performance.now();
    let phase = 0;

    const drawWave = (
      target: CanvasRenderingContext2D,
      baselineY: number,
      ampScale: number,
      phaseOffset: number,
      fillStyle: string,
      speedSign: number,
    ) => {
      target.fillStyle = fillStyle;
      target.beginPath();
      target.moveTo(0, height + 24);
      for (let x = 0; x <= width; x += 5) {
        const w1 = Math.sin(x * 0.011 + phase * speedSign + phaseOffset) * 11 * ampScale;
        const w2 =
          Math.sin(x * 0.024 - phase * 1.35 * speedSign + phaseOffset * 1.7) * 5.6 * ampScale;
        const w3 =
          Math.cos(x * 0.041 + phase * 0.8 * speedSign - phaseOffset * 0.9) * 2.6 * ampScale;
        const tilt = Math.sin(phase * 0.55) * 4.5 * (x / width - 0.5);
        target.lineTo(x, baselineY + w1 + w2 + w3 + tilt);
      }
      target.lineTo(width, height + 24);
      target.closePath();
      target.fill();
    };

    const renderFrame = (now: number) => {
      if (now < startTime) startTime = now;
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / DURATION_MS);
      const pct = Math.round(progress * 100);

      if (pctRef.current) pctRef.current.textContent = `${pct}%`;
      barRef.current?.setAttribute("aria-valuenow", String(pct));

      if (maskReady) {
        const ampScale =
          progress < 0.05 ? progress / 0.05 : progress > 0.92 ? (1 - progress) / 0.08 : 1;
        const baselineY = height + 14 - progress * (height + 36);

        liquidCtx.globalCompositeOperation = "source-over";
        liquidCtx.clearRect(0, 0, width, height);
        liquidCtx.drawImage(maskCanvas, 0, 0, width, height);

        // Full-brightness pure #ffffff liquid with bright translucent crest behind it.
        liquidCtx.globalCompositeOperation = "source-in";
        drawWave(liquidCtx, baselineY - 4, ampScale * 1.15, 0.8, "rgba(255,255,255,0.82)", -1);
        drawWave(liquidCtx, baselineY + 1, ampScale, 0, "#ffffff", 1);
        liquidCtx.globalCompositeOperation = "source-over";

        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(liquidCanvas, 0, 0, width, height);
      }

      phase += 0.036;

      if (progress < 1) {
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      if (!finished) {
        finished = true;
        fadeTimer = setTimeout(() => {
          overlay.style.opacity = "0";
          overlay.style.pointerEvents = "none";
          hideTimer = setTimeout(() => {
            document.documentElement.style.overflow = previousOverflow;
            setVisible(false);
          }, FADE_MS);
        }, HOLD_MS);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    const safetyTimer = setTimeout(() => {
      cancelAnimationFrame(rafId);
      document.documentElement.style.overflow = previousOverflow;
      setVisible(false);
    }, DURATION_MS + HOLD_MS + FADE_MS + 600);

    return () => {
      cancelAnimationFrame(rafId);
      if (fadeTimer) clearTimeout(fadeTimer);
      if (hideTimer) clearTimeout(hideTimer);
      clearTimeout(safetyTimer);
      document.documentElement.style.overflow = previousOverflow;
    };
  }, [visible, runId]);

  if (!visible) return null;

  return (
    <div
      ref={overlayRef}
      data-feed-loader=""
      role="status"
      aria-busy="true"
      aria-label="Loading your BlackStudy feed"
      style={{ transition: `opacity ${FADE_MS}ms ease-out` }}
      className="fixed inset-0 z-[200] grid place-items-center bg-black"
    >
      <noscript>
        <style>{`[data-feed-loader]{display:none!important}`}</style>
      </noscript>

      <div className="relative w-[min(82vw,680px)]">
        <div
          ref={barRef}
          role="progressbar"
          aria-label="Feed loading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          className="relative"
        >
          <Wordmark decorative className="pointer-events-none block h-auto w-full text-white/35" />
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full"
          />
        </div>

        <div className="mt-5 flex items-baseline justify-end gap-2 font-sans text-[11px] font-medium uppercase tracking-[0.2em]">
          <span className="text-white/55">Loading</span>
          <span ref={pctRef} aria-hidden className="tabular-nums text-white">
            0%
          </span>
        </div>
      </div>
    </div>
  );
}
