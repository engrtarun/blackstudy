"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { consumeQueuedPostChime } from "@/lib/sound-effects";

type WaterRipple = {
  x: number;
  y: number;
  angle: number;
  stretch: number;
  maxRadius: number;
  age: number;
  life: number;
  peakAlpha: number;
};

function parseCssHexRgb(raw: string): [number, number, number] {
  const clean = raw.trim().replace(/^#/, "");
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [
      Number.parseInt(clean.slice(0, 2), 16),
      Number.parseInt(clean.slice(2, 4), 16),
      Number.parseInt(clean.slice(4, 6), 16),
    ];
  }
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return [
      Number.parseInt(clean[0]! + clean[0]!, 16),
      Number.parseInt(clean[1]! + clean[1]!, 16),
      Number.parseInt(clean[2]! + clean[2]!, 16),
    ];
  }
  return [200, 241, 105];
}

/**
 * Full-page GSAP + ScrollTrigger reading choreography and responsive liquid
 * water-touch ripple overlay (`z-20 pointer-events-none`) scoped to `#article-page-root`.
 * Phone finger drags (`touchmove`), desktop pointer movement, and scroll momentum
 * render translucent meniscus waves without blurring or shifting prose contrast.
 * Disabled automatically under `prefers-reduced-motion: reduce`.
 */
export function ArticleMotionLayer({
  rootId = "article-page-root",
  accentColor,
}: {
  rootId?: string;
  accentColor?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    consumeQueuedPostChime();
    const root = document.getElementById(rootId);
    if (!root) return;

    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia(root);

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      // 1. Hero + stacked collaborator DPs choreography
      const heroEls = root.querySelectorAll<HTMLElement>("[data-article-hero-el]");
      if (heroEls.length > 0) {
        gsap.from(heroEls, {
          y: 20,
          opacity: 0.25,
          duration: 0.52,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      }

      const collabAvatars = root.querySelectorAll<HTMLElement>("[data-collab-avatar]");
      if (collabAvatars.length > 0) {
        gsap.from(collabAvatars, {
          x: -14,
          scale: 0.72,
          opacity: 0.2,
          duration: 0.56,
          stagger: 0.07,
          ease: "back.out(1.9)",
          clearProps: "transform,opacity",
        });
      }

      // 2. Cover frame reveal + silky ScrollTrigger depth scrub
      const coverFrame = root.querySelector<HTMLElement>("[data-article-cover]");
      if (coverFrame) {
        gsap.from(coverFrame, {
          y: 22,
          scale: 0.955,
          opacity: 0.35,
          duration: 0.6,
          delay: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        const coverImg = coverFrame.querySelector<HTMLElement>("[data-article-cover-img]");
        if (coverImg) {
          gsap.fromTo(
            coverImg,
            { scale: 1.045, yPercent: -2 },
            {
              scale: 1,
              yPercent: 2.5,
              ease: "none",
              scrollTrigger: {
                trigger: coverFrame,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.55,
              },
            },
          );
        }
      }

      // 3. ScrollTrigger reading choreography across prose sections
      const headings = root.querySelectorAll<HTMLElement>(".prose-editorial h2");
      headings.forEach((heading) => {
        gsap.from(heading, {
          x: -22,
          opacity: 0.25,
          duration: 0.5,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: heading,
            start: "top 88%",
            once: true,
          },
        });
      });

      const subHeadings = root.querySelectorAll<HTMLElement>(".prose-editorial h3");
      subHeadings.forEach((h3) => {
        gsap.from(h3, {
          x: -14,
          opacity: 0.3,
          duration: 0.42,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: h3,
            start: "top 90%",
            once: true,
          },
        });
      });

      const paragraphsAndLists = root.querySelectorAll<HTMLElement>(
        ".prose-editorial > p, .prose-editorial > ul, .prose-editorial > ol",
      );
      paragraphsAndLists.forEach((el) => {
        gsap.from(el, {
          y: 14,
          opacity: 0.45,
          duration: 0.42,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: el,
            start: "top 94%",
            once: true,
          },
        });
      });

      const quotesAndBlocks = root.querySelectorAll<HTMLElement>(
        ".prose-editorial blockquote, .prose-editorial pre, .prose-editorial > div",
      );
      quotesAndBlocks.forEach((block) => {
        gsap.from(block, {
          y: 20,
          scale: 0.975,
          opacity: 0.28,
          duration: 0.52,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: block,
            start: "top 89%",
            once: true,
          },
        });
      });

      const tables = root.querySelectorAll<HTMLElement>(".prose-editorial table");
      tables.forEach((table) => {
        const rows = table.querySelectorAll<HTMLElement>("tbody tr");
        if (rows.length > 0) {
          gsap.from(rows, {
            x: -14,
            opacity: 0.25,
            duration: 0.38,
            stagger: 0.055,
            ease: "power2.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: table,
              start: "top 88%",
              once: true,
            },
          });
        }
      });

      // 4. Bottom attribution & related shelf reveal
      const revealCards = root.querySelectorAll<HTMLElement>("[data-article-card-reveal]");
      revealCards.forEach((card) => {
        gsap.from(card, {
          y: 22,
          scale: 0.97,
          opacity: 0.3,
          duration: 0.5,
          ease: "power2.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: card,
            start: "top 90%",
            once: true,
          },
        });
      });

      const relatedGrid = root.querySelector<HTMLElement>("[data-article-related-grid]");
      if (relatedGrid && relatedGrid.children.length > 0) {
        gsap.from(Array.from(relatedGrid.children), {
          y: 26,
          scale: 0.96,
          opacity: 0.28,
          duration: 0.52,
          stagger: 0.085,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: relatedGrid,
            start: "top 88%",
            once: true,
          },
        });
      }

      // 5. Specular finger/mouse/scroll water ripple surface canvas
      // Wait cleanly until page load + initial cover artwork finish before arming
      // touch ripples on phones so scrolling never stutters during startup paint.
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d", { alpha: true });
      if (!canvas || !ctx) return;

      const isPhoneTouch = window.matchMedia("(pointer: coarse)").matches;
      const accentRaw =
        accentColor || window.getComputedStyle(root).getPropertyValue("--article-accent");
      const [ar, ag, ab] = parseCssHexRgb(accentRaw);
      const ripples: WaterRipple[] = [];
      let ticking = false;
      let waterArmed = false;
      let armTimer = 0;
      let width = 0;
      let height = 0;
      let dpr = 1;

      let lastPointerX = window.innerWidth * 0.5;
      let lastPointerY = window.innerHeight * 0.55;
      let lastTouchRippleAt = 0;
      let lastMoveSpawnAt = 0;
      let lastScrollSpawnAt = 0;
      let lastScrollY = window.scrollY;

      const syncSize = () => {
        dpr = Math.min(window.devicePixelRatio || 1, isPhoneTouch ? 1.25 : 1.5);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.max(1, Math.round(width * dpr));
        canvas.height = Math.max(1, Math.round(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };

      const renderFrame = (_time: number, deltaMs: number) => {
        const dt = Math.min(0.05, Math.max(0.008, deltaMs / 1000));
        ctx.clearRect(0, 0, width, height);

        for (let i = ripples.length - 1; i >= 0; i -= 1) {
          const r = ripples[i]!;
          r.age += dt;
          if (r.age >= r.life) {
            ripples.splice(i, 1);
            continue;
          }

          const p = r.age / r.life;
          const easeOut = 1 - Math.pow(1 - p, 2.4);
          const radius = 10 + (r.maxRadius - 10) * easeOut;
          const fade = Math.pow(1 - p, 1.35);
          const ringAlpha = r.peakAlpha * fade;

          ctx.save();
          ctx.translate(r.x, r.y);
          ctx.rotate(r.angle);
          ctx.scale(r.stretch, 1);

          const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
          glow.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${(ringAlpha * 0.2).toFixed(4)})`);
          glow.addColorStop(0.58, `rgba(${ar}, ${ag}, ${ab}, ${(ringAlpha * 0.3).toFixed(4)})`);
          glow.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(241, 240, 232, ${(ringAlpha * 0.68).toFixed(4)})`;
          ctx.lineWidth = Math.max(0.8, 1.55 * (1 - p * 0.8));
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.stroke();

          if (radius > 20) {
            ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${(ringAlpha * 0.8).toFixed(4)})`;
            ctx.lineWidth = Math.max(0.65, 1.15 * (1 - p * 0.8));
            ctx.beginPath();
            ctx.arc(0, 0, radius * 0.66, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.restore();
        }

        if (ripples.length === 0 && ticking) {
          gsap.ticker.remove(renderFrame);
          ticking = false;
          ctx.clearRect(0, 0, width, height);
        }
      };

      const ensureTicking = () => {
        if (!ticking) {
          ticking = true;
          gsap.ticker.add(renderFrame);
        }
      };

      const spawnRipple = ({
        x,
        y,
        dx = 0,
        dy = 0,
        maxRadius = 135,
        life = 0.96,
        peakAlpha = 0.24,
      }: {
        x: number;
        y: number;
        dx?: number;
        dy?: number;
        maxRadius?: number;
        life?: number;
        peakAlpha?: number;
      }) => {
        if (!waterArmed) return;
        const limit = isPhoneTouch ? 7 : 26;
        if (ripples.length >= limit) ripples.shift();
        const speed = Math.hypot(dx, dy);
        const angle = speed > 1 ? Math.atan2(dy, dx) : 0;
        const stretch = 1 + Math.min(isPhoneTouch ? 0.28 : 0.52, speed * 0.015);
        ripples.push({ x, y, angle, stretch, maxRadius, age: 0, life, peakAlpha });
        ensureTicking();
      };

      const onPointerDown = (event: PointerEvent) => {
        lastPointerX = event.clientX;
        lastPointerY = event.clientY;
        if (!waterArmed) return;
        const isTouch = event.pointerType === "touch" || isPhoneTouch;
        lastTouchRippleAt = performance.now();
        spawnRipple({
          x: event.clientX,
          y: event.clientY,
          maxRadius: isTouch ? 92 : 124,
          life: isTouch ? 0.72 : 0.9,
          peakAlpha: isTouch ? 0.13 : 0.22,
        });
      };

      const onTouchMove = (event: TouchEvent) => {
        if (!waterArmed) return;
        const touch = event.touches[0];
        if (!touch) return;
        const now = performance.now();
        const dx = touch.clientX - lastPointerX;
        const dy = touch.clientY - lastPointerY;
        const dist = Math.hypot(dx, dy);
        // Lighter cadence & radius on mobile phones so native finger scroll stays effortless.
        if (now - lastTouchRippleAt < 90 || dist < 30) return;
        lastTouchRippleAt = now;
        lastPointerX = touch.clientX;
        lastPointerY = touch.clientY;
        spawnRipple({
          x: touch.clientX,
          y: touch.clientY,
          dx,
          dy,
          maxRadius: Math.min(96, 68 + dist * 0.45),
          life: 0.68,
          peakAlpha: 0.11,
        });
      };

      const onPointerMove = (event: PointerEvent) => {
        if (event.pointerType === "touch" || isPhoneTouch || !waterArmed) return;
        const now = performance.now();
        const dx = event.clientX - lastPointerX;
        const dy = event.clientY - lastPointerY;
        const dist = Math.hypot(dx, dy);
        if (now - lastMoveSpawnAt < 40 || dist < 16) return;
        lastMoveSpawnAt = now;
        lastPointerX = event.clientX;
        lastPointerY = event.clientY;
        spawnRipple({
          x: event.clientX,
          y: event.clientY,
          dx,
          dy,
          maxRadius: Math.min(138, 92 + dist * 0.75),
          life: 0.88,
          peakAlpha: 0.19,
        });
      };

      const onScroll = () => {
        const currentScrollY = window.scrollY;
        const deltaY = currentScrollY - lastScrollY;
        lastScrollY = currentScrollY;
        if (!waterArmed) return;

        for (const r of ripples) {
          r.y -= deltaY * 0.45;
        }

        // Skip scroll-momentum ripple spam on touch phones; PC wheel/trackpad gets crisp wake.
        if (isPhoneTouch) return;
        const now = performance.now();
        if (Math.abs(deltaY) < 5 || now - lastScrollSpawnAt < 58) return;
        lastScrollSpawnAt = now;

        const targetX = lastPointerX > 0 && lastPointerX < width ? lastPointerX : width * 0.5;
        const targetY = lastPointerY > 0 && lastPointerY < height ? lastPointerY : height * 0.62;
        spawnRipple({
          x: targetX,
          y: targetY,
          dy: -deltaY * 0.5,
          maxRadius: Math.min(155, 96 + Math.abs(deltaY) * 0.9),
          life: 0.92,
          peakAlpha: 0.18,
        });
      };

      const armAfterLoad = () => {
        armTimer = window.setTimeout(() => {
          syncSize();
          lastScrollY = window.scrollY;
          waterArmed = true;
        }, isPhoneTouch ? 350 : 120);
      };

      if (document.readyState === "complete") {
        armAfterLoad();
      } else {
        window.addEventListener("load", armAfterLoad, { once: true });
      }

      syncSize();
      window.addEventListener("resize", syncSize, { passive: true });
      window.addEventListener("pointerdown", onPointerDown, { passive: true });
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("touchmove", onTouchMove, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });

      return () => {
        window.clearTimeout(armTimer);
        window.removeEventListener("load", armAfterLoad);
        window.removeEventListener("resize", syncSize);
        window.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("touchmove", onTouchMove);
        window.removeEventListener("scroll", onScroll);
        if (ticking) {
          gsap.ticker.remove(renderFrame);
          ticking = false;
        }
      };
    });

    return () => {
      mm.revert();
    };
  }, [rootId, accentColor]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-20 h-full w-full"
    />
  );
}
