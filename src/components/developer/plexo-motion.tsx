"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

interface PlexoRevealProps {
  children: ReactNode;
  delayMs?: number;
  className?: string;
}

/** Scroll-triggered reveal wrapper respecting reduced motion preferences. */
export function PlexoReveal({ children, delayMs = 0, className = "" }: PlexoRevealProps) {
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
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`plexo-reveal ${visible ? "is-visible" : ""} ${className}`.trim()}
      style={{ transitionDelay: `${delayMs}ms` }}
    >
      {children}
    </div>
  );
}

interface PlexoBentoCardProps {
  children: ReactNode;
  className?: string;
  tone?: "default" | "lime" | "forest";
}

/** Dark bento card with pointer-reactive lime ambient glow. */
export function PlexoBentoCard({
  children,
  className = "",
  tone = "default",
}: PlexoBentoCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);
    el.style.setProperty("--mx", `${x}px`);
    el.style.setProperty("--my", `${y}px`);
  }

  const toneClasses =
    tone === "lime"
      ? "border-lime/35 bg-card/95"
      : tone === "forest"
        ? "border-line bg-forest/95"
        : "border-line bg-card/90";

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      className={`group relative overflow-hidden rounded-2xl border transition-colors duration-200 hover:border-lime/35 ${toneClasses} ${className}`.trim()}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(280px circle at var(--mx, 50%) var(--my, 18%), rgba(200, 241, 105, 0.11), transparent 72%)",
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

interface HatchBandProps {
  label: string;
  badge?: string;
  className?: string;
}

/** Plexo-inspired diagonal micro-hatch band separating architectural sections. */
export function HatchBand({ label, badge, className = "" }: HatchBandProps) {
  return (
    <div
      className={`bs-hatch border-y border-line/85 px-4 py-2.5 sm:px-6 ${className}`.trim()}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-ink/95 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
          {label}
        </span>
        {badge ? (
          <span className="rounded-full border border-line bg-ink/95 px-2.5 py-0.5 font-mono text-[11px] text-paper/80">
            {badge}
          </span>
        ) : null}
      </div>
    </div>
  );
}

interface CopyCodeBoxProps {
  label: string;
  code: string;
  language?: string;
  className?: string;
}

/** Accessible terminal-styled code block with one-click clipboard copy. */
export function CopyCodeBox({
  label,
  code,
  language = "json",
  className = "",
}: CopyCodeBoxProps) {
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
    <div className={`overflow-hidden rounded-xl border border-line bg-ink ${className}`.trim()}>
      <div className="flex min-h-[42px] items-center justify-between gap-2 border-b border-line/80 bg-forest/70 px-3.5 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-lime/80" aria-hidden="true" />
          <span className="truncate font-mono text-xs text-paper/90">{label}</span>
          <span className="rounded border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
            {language}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${label}`}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-line bg-card/80 px-2.5 py-1 font-mono text-[11px] text-paper transition-colors hover:border-lime/50 hover:text-lime"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-lime" aria-hidden="true" />
              <span className="text-lime">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-paper/85">
        <code>{code}</code>
      </pre>
    </div>
  );
}
