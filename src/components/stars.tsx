import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function Stars({
  rating,
  className,
  size = "sm",
}: {
  rating: number;
  className?: string;
  size?: "sm" | "md";
}) {
  const rounded = Math.round(rating);
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-hidden>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            size === "md" ? "size-4" : "size-3.5",
            star <= rounded ? "fill-lime text-lime" : "text-line",
          )}
        />
      ))}
    </span>
  );
}

export function RatingLine({
  average,
  count,
  className,
}: {
  average: number | null;
  count: number;
  className?: string;
}) {
  if (!average || count === 0) {
    return <span className={cn("label text-muted/60", className)}>No ratings yet</span>;
  }
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Stars rating={average} />
      <span className="label text-muted">
        {average.toFixed(1)} · {count} {count === 1 ? "review" : "reviews"}
      </span>
    </span>
  );
}
