import { FESTIVAL_KINDS, FESTIVAL_KIND_LABELS, type FestivalKind } from "@/lib/festivals";
import { cn } from "@/lib/utils";

/** One dot per festival kind. Lime = Hindu/Indian, paper = national, hollow = international. */
export function FestivalDot({ kind, className }: { kind: FestivalKind; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-1.5 shrink-0 rounded-full",
        kind === "hindu" && "bg-lime",
        kind === "national" && "bg-paper",
        kind === "international" && "border border-paper/60",
        className,
      )}
    />
  );
}

export function FestivalLegend({ className }: { className?: string }) {
  return (
    <ul
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] leading-4 text-muted",
        className,
      )}
    >
      {FESTIVAL_KINDS.map((kind) => (
        <li key={kind} className="inline-flex items-center gap-1.5">
          <FestivalDot kind={kind} />
          {FESTIVAL_KIND_LABELS[kind]}
        </li>
      ))}
    </ul>
  );
}
