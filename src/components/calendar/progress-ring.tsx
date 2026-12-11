import { cn } from "@/lib/utils";

const TONES = {
  light: {
    track: "[stroke:var(--cal-line-soft)]",
    arc: "[stroke:var(--cal-danger)]",
    value: "text-paper",
    caption: "text-muted",
  },
  dark: {
    track: "stroke-white/20",
    arc: "stroke-white",
    value: "text-white",
    caption: "text-white/55",
  },
} as const;

/** Thin reference-style progress ring, drawn once on the server. */
export function ProgressRing({
  percent,
  caption = "month",
  className,
  captionClassName,
  size = 76,
  tone = "light",
}: {
  percent: number;
  caption?: string;
  className?: string;
  captionClassName?: string;
  size?: number;
  tone?: keyof typeof TONES;
}) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(100, percent)) / 100) * circumference;
  const colors = TONES[tone];
  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${percent}% ${caption}`}
    >
      <svg viewBox="0 0 72 72" className="size-full -rotate-90" aria-hidden>
        <circle
          cx="36"
          cy="36"
          r={radius}
          fill="none"
          strokeWidth="2.4"
          className={colors.track}
        />
        <circle
          cx="36"
          cy="36"
          r={radius}
          fill="none"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn(colors.arc, "transition-[stroke-dashoffset] duration-700")}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
        <span
          className={cn(
            "font-semibold leading-none tracking-[-0.03em] tabular-nums",
            size >= 80 ? "text-xl" : "text-lg",
            colors.value,
          )}
        >
          {percent}%
        </span>
        <span
          className={cn(
            "mt-1 max-w-[3.4rem] text-[8px] font-medium leading-[1.2]",
            tone === "dark" ? "normal-case tracking-[0.01em]" : "uppercase tracking-[0.08em]",
            colors.caption,
            captionClassName,
          )}
        >
          {caption}
        </span>
      </div>
    </div>
  );
}
