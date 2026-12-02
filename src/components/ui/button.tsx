import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-lime text-ink hover:bg-paper focus-visible:bg-paper border border-transparent",
  outline:
    "border border-line bg-transparent text-paper hover:border-paper/40 hover:text-lime",
  ghost: "border border-transparent text-muted hover:text-paper hover:bg-card",
  danger:
    "border border-[#5c3029] bg-[#2a1714] text-[#f0b4a6] hover:border-[#a4543f] hover:text-white",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[0.75rem]",
  md: "h-10 px-4 text-[0.8125rem]",
  lg: "h-12 px-6 text-sm",
};

export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
} = {}) {
  return cn(
    "inline-flex select-none items-center justify-center gap-2 rounded-sm font-medium tracking-[0.01em] transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
};

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      {...props}
    />
  );
}
