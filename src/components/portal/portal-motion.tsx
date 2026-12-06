"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

/** Fixed top orange progress bar tracking viewport scroll cleanly. */
export function PortalScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let current = 0;
    let target = 0;
    let raf = 0;

    function updateTarget() {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      target = Math.min(1, Math.max(0, window.scrollY / max));
      if (reduced && barRef.current) {
        barRef.current.style.transform = `scaleX(${target})`;
      }
    }

    function tick() {
      current += (target - current) * 0.2;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${current})`;
      }
      raf = window.requestAnimationFrame(tick);
    }

    updateTarget();
    window.addEventListener("scroll", updateTarget, { passive: true });
    window.addEventListener("resize", updateTarget);
    if (!reduced) raf = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("scroll", updateTarget);
      window.removeEventListener("resize", updateTarget);
      window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[80] h-[2px] bg-transparent"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-[#f36712]"
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
}

interface PortalRevealProps {
  children: ReactNode;
  delayMs?: number;
  className?: string;
}

/** Smooth entrance reveal honoring prefers-reduced-motion. */
export function PortalReveal({
  children,
  delayMs = 0,
  className = "",
}: PortalRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof IntersectionObserver === "undefined") {
      const rafId = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(rafId);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -16px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`portal-reveal ${visible ? "is-visible" : ""} ${className}`.trim()}
      style={{ "--reveal-delay": `${delayMs}ms` } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

interface SpotlightBentoCardProps {
  children: ReactNode;
  className?: string;
  accent?: "default" | "orange" | "amber";
}

/**
 * Clean flat-bordered dark carbon surface with subtle orange radial spotlight on hover
 * and zero layout-shifting tilt jitter.
 */
export function SpotlightBentoCard({
  children,
  className = "",
  accent = "default",
}: SpotlightBentoCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${Math.round(e.clientX - rect.left)}px`);
    el.style.setProperty("--my", `${Math.round(e.clientY - rect.top)}px`);
  }

  const borderClass =
    accent === "orange"
      ? "border-[#f36712]/40 bg-[#121215]"
      : accent === "amber"
        ? "border-amber-400/35 bg-[#121110]"
        : "border-white/10 bg-[#0e0e10]";

  const glowColor =
    accent === "amber"
      ? "rgba(245, 158, 11, 0.12)"
      : "rgba(243, 103, 18, 0.14)";

  return (
    <div
      ref={ref}
      onPointerMove={handlePointerMove}
      className={`group relative overflow-hidden rounded-2xl border transition-colors duration-150 hover:border-[#f36712]/45 ${borderClass} ${className}`.trim()}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        style={{
          background: `radial-gradient(280px circle at var(--mx, 50%) var(--my, 15%), ${glowColor}, transparent 72%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

interface PortalHatchBandProps {
  label: string;
  badge?: string;
  className?: string;
}

export function PortalHatchBand({ label, badge, className = "" }: PortalHatchBandProps) {
  return (
    <div
      className={`portal-hatch border-y border-white/[0.07] px-4 py-3 sm:px-8 ${className}`.trim()}
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <span className="portal-mono inline-flex items-center gap-2 rounded-full border border-white/12 bg-[#0a0a0b] px-3.5 py-1 text-[11px] uppercase tracking-[0.12em] text-[#a1a1a8]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#f36712]" aria-hidden="true" />
          {label}
        </span>
        {badge ? (
          <span className="portal-mono rounded-full border border-[#f36712]/30 bg-[#f36712]/10 px-3 py-0.5 text-[11px] text-[#ff9352]">
            {badge}
          </span>
        ) : null}
      </div>
    </div>
  );
}

interface PortalCodeBoxProps {
  label: string;
  code: string;
  language?: string;
  className?: string;
}

export function PortalCodeBox({
  label,
  code,
  language = "json",
  className = "",
}: PortalCodeBoxProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div
      className={`overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0d] ${className}`.trim()}
    >
      <div className="flex min-h-[44px] items-center justify-between gap-2 border-b border-white/[0.08] bg-[#141418] px-3.5 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#f36712]" aria-hidden="true" />
          <span className="portal-mono truncate text-xs text-[#ededef]">{label}</span>
          <span className="portal-mono hidden rounded border border-white/12 bg-[#0a0a0b] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-[#a1a1a8] sm:inline">
            {language}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${label}`}
          className="portal-mono inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-[#1c1c21] px-3 py-1 text-[11px] text-[#ededef] transition-colors hover:border-[#f36712]/60 hover:text-[#ff8133]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#ff8133]" aria-hidden="true" />
              <span className="text-[#ff8133]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="portal-mono overflow-x-auto p-3.5 text-xs leading-relaxed text-[#d7d7de] sm:p-4">
        <code>{code}</code>
      </pre>
    </div>
  );
}
