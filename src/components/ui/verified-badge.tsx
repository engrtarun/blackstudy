import { cn } from "@/lib/utils";

const SIZES = {
  xs: "size-3.5",
  sm: "size-4",
  md: "size-[18px]",
  lg: "size-6",
} as const;

/**
 * Instagram-style blue verified checkmark badge controlled explicitly from Admin.
 */
export function VerifiedBadge({
  size = "sm",
  className,
}: {
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      title="Verified"
      aria-label="Verified"
      className={cn("inline-flex shrink-0 items-center justify-center align-middle", SIZES[size], className)}
    >
      <svg viewBox="0 0 24 24" className="size-full" aria-hidden="true">
        <path
          fill="#1D9BF0"
          d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34z"
        />
        <path
          fill="#FFFFFF"
          d="M10.45 16.2a.9.9 0 0 1-.64-.26l-2.95-2.95a.9.9 0 1 1 1.28-1.28l2.31 2.31 5.4-5.4a.9.9 0 1 1 1.28 1.28l-6.04 6.04a.9.9 0 0 1-.64.26z"
        />
      </svg>
    </span>
  );
}
