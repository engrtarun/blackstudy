import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PaperLink, SourceLink, SourceStatus } from "@/data/cbse-class-12";

function statusTone(status: SourceStatus) {
  return status === "Available" ? "neutral" : "lime";
}

export function SourceRow({ item }: { item: SourceLink }) {
  return (
    <article className="group relative grid gap-3 border-t border-line py-6 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-6">
      <div>
        <span className="label block text-muted">{item.kind}</span>
      </div>

      <div className="min-w-0">
        <h3 className="font-serif text-xl leading-snug tracking-[-0.01em] text-paper transition-colors group-hover:text-lime md:text-[1.35rem]">
          <a
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-visible:outline-offset-4 after:absolute after:inset-0 after:content-['']"
          >
            {item.title}
            <ArrowUpRight
              className="ml-1.5 inline size-3.5 -translate-y-0.5 text-line transition-colors group-hover:text-lime"
              aria-hidden
            />
          </a>
        </h3>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          {item.description}
        </p>
        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted">
          <span className="label">{item.source}</span>
          {item.meta ? (
            <>
              <span aria-hidden>·</span>
              <span className="label normal-case tracking-normal">{item.meta}</span>
            </>
          ) : null}
          {item.status ? <Badge tone={statusTone(item.status)}>{item.status}</Badge> : null}
        </p>
      </div>
    </article>
  );
}

export function PaperRow({ item, className }: { item: PaperLink; className?: string }) {
  return (
    <article
      className={cn(
        "grid gap-4 border-t border-line py-6 sm:grid-cols-[6.5rem_minmax(0,1fr)] sm:gap-6",
        className,
      )}
    >
      <div>
        <span className="font-serif text-2xl leading-none text-paper">{item.label}</span>
        <span className="label mt-2 block text-muted">Paper</span>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h3 className="font-serif text-xl leading-snug tracking-[-0.01em] text-paper md:text-[1.35rem]">
            {item.title}
          </h3>
          <Badge tone={statusTone(item.status)}>{item.status}</Badge>
        </div>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{item.description}</p>
        {item.note ? <p className="mt-2 text-xs leading-relaxed text-muted">{item.note}</p> : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <a
            href={item.paperHref}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonStyles({
              variant: "outline",
              size: "sm",
              className: "min-h-10",
            })}
          >
            Question paper
            <ArrowUpRight className="size-3.5" aria-hidden />
          </a>
          <a
            href={item.schemeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 px-1 text-sm text-muted transition-colors hover:text-lime"
          >
            Marking scheme
            <ArrowUpRight className="size-3.5" aria-hidden />
          </a>
        </div>
      </div>
    </article>
  );
}
