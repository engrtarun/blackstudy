import { cn } from "@/lib/utils";

/**
 * "Vedixa AI" topbar pill — a port of the reference preview
 * (~/Downloads/animated-glass-button.html): colour orbs orbiting behind a
 * frosted glass pill whose background carries baked colour washes, a sheen
 * and a drop shadow.
 *
 * Recoloured per request: the Indian flag (kesari / safed / hara) plus the
 * site's two accents (lime, paper). Geometry and motion live in globals.css
 * (.orb--*, orbit-* keyframes) — travels scaled to ~40% of the preview so
 * orb + glow stay inside the 56px bar.
 *
 * Adapted for the top bar:
 * - Blur/saturate are Tailwind utilities on .ai-glass: a handwritten
 *   backdrop-filter declaration is dropped by the CSS pipeline (it computed
 *   to `none`; the header's backdrop-blur-md utility renders fine).
 * - Reduced motion freezes the orbits at their spread positions in CSS.
 * - The label stays visible at every width; topbar.tsx shows the pill at
 *   all times now (it used to hide behind the compact search field).
 * - It now opens the subscription page; the Duck.ai link is gone.
 */
export function AiButton({
  className,
  href = "/subscription",
  label = "Vedixa AI",
  ariaLabel,
  external = false,
}: {
  className?: string;
  /** Defaults to the site's subscription page. */
  href?: string;
  label?: string;
  ariaLabel?: string;
  /** Opens in a new tab when the href is http(s). Defaults to false. */
  external?: boolean;
}) {
  const opensNewTab = external && /^https?:\/\//.test(href);
  return (
    <a
      href={href}
      target={opensNewTab ? "_blank" : undefined}
      rel={opensNewTab ? "noopener noreferrer" : undefined}
      aria-label={
        ariaLabel ?? (opensNewTab ? `${label} — opens in a new tab` : label)
      }
      className={cn(
        "ai-btn group inline-flex shrink-0 items-center justify-center whitespace-nowrap px-3.5 text-sm font-medium tracking-[0.005em] text-white/95 transition-transform duration-200 hover:scale-[1.018] active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[5px] focus-visible:outline-[#d0e2ffeb]",
        className,
      )}
    >
      <span aria-hidden className="orb-field">
        <span className="orb orb--saffron" />
        <span className="orb orb--white" />
        <span className="orb orb--green" />
        <span className="orb orb--lime" />
        <span className="orb orb--paper" />
      </span>
      {/* The glass blurs the orbs painted behind it (siblings at z-0). */}
      <span
        aria-hidden
        className="ai-glass backdrop-blur-[19px] backdrop-saturate-[155%] group-hover:backdrop-blur-[21px] group-hover:backdrop-saturate-[170%] transition-[backdrop-filter] duration-200"
      />
      <span className="relative z-[2]">{label}</span>
    </a>
  );
}
