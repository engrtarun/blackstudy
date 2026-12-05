import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Tone = "paper" | "lime";
type Size = "sm" | "md" | "lg";

const sizes: Record<Size, string> = {
  sm: "size-10",
  md: "size-11",
  lg: "size-12",
};

const tones: Record<Tone, string> = {
  paper: "bg-paper",
  lime: "bg-lime",
};

type CellProps = {
  /** Accessible name. Icon-only cells have no visible text. */
  label: string;
  tone?: Tone;
  size?: Size;
  className?: string;
  children: ReactNode;
};

/**
 * Square icon cell. A hairline box, and on hover the fill rises from the
 * bottom edge while the icon flips to ink. Cloned from the fontshare.com
 * header grid, retuned to BlackStudy tokens.
 */
function CellFrame({ tone = "paper", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 -bottom-px top-0 origin-bottom scale-y-0",
          "transition-transform duration-200 ease-out motion-reduce:transition-none",
          "group-hover/rise:scale-y-100 group-focus-visible/rise:scale-y-100",
          tones[tone],
        )}
      />
      <span className="relative z-10 grid place-items-center">{children}</span>
    </>
  );
}

const cellStyles = (className?: string) =>
  cn(
    "group/rise relative isolate grid place-items-center text-muted",
    "outline-offset-[-2px] transition-colors duration-150",
    "hover:text-ink focus-visible:text-ink",
    className,
  );

export function RiseCellLink({
  href,
  label,
  tone,
  size = "md",
  className,
  children,
  ...rest
}: Omit<ComponentProps<typeof Link>, "href" | "className" | "children"> &
  CellProps & { href: string }) {
  return (
    <Link href={href} aria-label={label} className={cellStyles(cn(sizes[size], className))} {...rest}>
      <CellFrame tone={tone}>{children}</CellFrame>
    </Link>
  );
}

export function RiseCellButton({
  label,
  tone,
  size = "md",
  className,
  children,
  type = "button",
  ...rest
}: Omit<ComponentProps<"button">, "className" | "children" | "aria-label" | "type"> &
  CellProps & { type?: "button" | "submit" | "reset" }) {
  return (
    <button type={type} aria-label={label} className={cellStyles(cn(sizes[size], className))} {...rest}>
      <CellFrame tone={tone}>{children}</CellFrame>
    </button>
  );
}

/**
 * Shared hairline box for a row of cells. Cells inside must not carry their
 * own border, otherwise the divider doubles up.
 */
export function RiseCellGroup({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("inline-flex divide-x divide-line border border-line", className)}>
      {children}
    </div>
  );
}
