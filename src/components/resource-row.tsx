import type { CatalogResource } from "@/db/queries";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BookmarkButton } from "@/components/bookmark-button";
import { kindLabel } from "@/lib/utils";
import { cn } from "@/lib/utils";

export type ResourceMeta = Pick<
  CatalogResource,
  "slug" | "title" | "kind" | "semester" | "subject"
>;

export function savedFrom(resource: ResourceMeta) {
  return {
    slug: resource.slug,
    title: resource.title,
    kind: resource.kind,
    subjectName: resource.subject.name,
    subjectCode: resource.subject.code,
    semester: resource.semester,
  };
}

export function ResourceRow({
  resource,
  index,
  className,
}: {
  resource: CatalogResource;
  index?: number;
  className?: string;
}) {
  return (
    <article
      className={cn(
        "group grid gap-4 border-t border-line py-6 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-6",
        className,
      )}
    >
      <div className="flex items-center gap-3 sm:block">
        {typeof index === "number" ? (
          <span className="font-serif text-lg text-line transition-colors group-hover:text-lime">
            {String(index + 1).padStart(2, "0")}
          </span>
        ) : null}
        <span className="label block text-muted/70">{kindLabel(resource.kind)}</span>
      </div>

      <div className="flex min-w-0 items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-serif text-xl leading-snug tracking-[-0.01em] text-paper transition-colors group-hover:text-lime md:text-[1.35rem]">
            <Link href={`/library/${resource.slug}`} className="focus-visible:outline-offset-4">
              {resource.title}
            </Link>
          </h3>
          <p className="mt-2 line-clamp-2 max-w-2xl text-sm leading-relaxed text-muted">
            {resource.description}
          </p>
          <p className="label mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted/60">
            <span>{resource.subject.code}</span>
            <span aria-hidden>·</span>
            <span>Sem {resource.semester}</span>
            {resource.chapter ? (
              <>
                <span aria-hidden>·</span>
                <span className="normal-case tracking-normal">{resource.chapter}</span>
              </>
            ) : null}
            <span aria-hidden>·</span>
            <span className="normal-case tracking-normal">{resource.contributorName}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <BookmarkButton resource={savedFrom(resource)} className="border-transparent px-2" />
          <Link
            href={`/library/${resource.slug}`}
            aria-label={`Open ${resource.title}`}
            className="hidden rounded-sm border border-transparent p-2 text-muted transition-colors hover:border-line hover:text-lime sm:inline-flex"
          >
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </article>
  );
}
