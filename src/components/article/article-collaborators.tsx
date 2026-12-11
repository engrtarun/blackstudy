"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ChevronDown, Users, X } from "lucide-react";
import type { ArticleAuthorSummary, ArticleCollaboratorSummary } from "@/db/article-queries";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { AuthorBadge } from "@/components/ui/author-badge";
import { initials } from "@/lib/utils";
import { AvatarCycle } from "@/components/ui/avatar-cycle";

type ContributorItem = ArticleAuthorSummary & {
  isLead: boolean;
  collaboratorRole?: string;
};

function AvatarCircle({
  name,
  avatarUrl,
  avatarUrlSecondary,
  verifiedBadge,
  sizeClass,
  ringClass = "",
  zIndex,
}: {
  name: string;
  avatarUrl: string | null;
  avatarUrlSecondary?: string | null;
  verifiedBadge?: number;
  sizeClass: string;
  ringClass?: string;
  zIndex?: number;
}) {
  const src = avatarUrl ? optimizeImageUrl(avatarUrl, { width: 144, height: 144, face: true }) : null;
  return src ? (
    <AvatarCycle
      src={src}
      secondarySrc={verifiedBadge === 1 && avatarUrlSecondary ? optimizeImageUrl(avatarUrlSecondary, { width: 144, height: 144, face: true }) : null}
      alt={name}
      className={`${sizeClass} shrink-0 rounded-full ${ringClass}`}
    />
  ) : (
    <span
      style={zIndex !== undefined ? { zIndex } : undefined}
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-card font-mono text-xs font-medium text-paper ${ringClass}`}
    >
      {initials(name)}
    </span>
  );
}

/**
 * YouTube-style overlapping avatar stack + expandable collaborator directory
 * when an article has co-authors, falling back cleanly for solo authors.
 */
export function ArticleCollaboratorsByline({
  author,
  collaborators,
}: {
  author: ArticleAuthorSummary;
  collaborators: ArticleCollaboratorSummary[];
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const contributors: ContributorItem[] = [
    { ...author, isLead: true },
    ...collaborators.map((c) => ({ ...c, isLead: false, collaboratorRole: c.collaboratorRole })),
  ];
  const isCollab = contributors.length > 1;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !popoverRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tween = gsap.fromTo(
      popoverRef.current,
      { opacity: 0, y: -6, scale: 0.97 },
      { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: "power2.out", clearProps: "transform" },
    );
    return () => {
      tween.kill();
    };
  }, [open]);

  if (!isCollab) {
    return (
      <Link href={`/u/${author.username}`} className="group flex items-center gap-3.5">
        <span data-collab-avatar>
          <AvatarCircle
            name={author.name}
            avatarUrl={author.avatarUrl}
            avatarUrlSecondary={author.avatarUrlSecondary}
            verifiedBadge={author.verifiedBadge}
            sizeClass="size-11"
            ringClass="border border-paper/15"
          />
        </span>
        <div>
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-paper transition-colors group-hover:text-[var(--article-accent,var(--color-lime))]">
            <span>{author.name}</span>
            <AuthorBadge verified={author.verifiedBadge} yellow={author.yellowBadge} size="xs" />
          </p>
          <p className="label text-muted">@{author.username}</p>
        </div>
      </Link>
    );
  }

  const coCount = collaborators.length;
  const visibleStack = contributors.slice(0, 5);

  return (
    <div ref={containerRef} className="relative min-w-0">
      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`View all ${contributors.length} collaborators`}
          className="group/stack relative flex shrink-0 items-center -space-x-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime rounded-full"
        >
          {visibleStack.map((creator, idx) => (
            <span
              key={creator.id}
              data-collab-avatar
              style={{ zIndex: visibleStack.length - idx }}
              className="inline-flex rounded-full transition-transform duration-200 group-hover/stack:translate-x-[2px]"
            >
              <AvatarCircle
                name={creator.name}
                avatarUrl={creator.avatarUrl}
                avatarUrlSecondary={creator.avatarUrlSecondary}
                verifiedBadge={creator.verifiedBadge}
                sizeClass="size-10 sm:size-11"
                ringClass="ring-2 ring-[var(--article-bg,var(--color-ink))]"
              />
            </span>
          ))}
        </button>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm leading-snug">
            <Link
              href={`/u/${author.username}`}
              className="inline-flex items-center gap-1 font-medium text-paper hover:text-[var(--article-accent,var(--color-lime))]"
            >
              <span className="truncate">{author.name}</span>
              <AuthorBadge verified={author.verifiedBadge} yellow={author.yellowBadge} size="xs" />
            </Link>
            <span className="text-muted">and</span>
            {coCount === 1 ? (
              <Link
                href={`/u/${collaborators[0].username}`}
                className="inline-flex items-center gap-1 font-medium text-paper hover:text-[var(--article-accent,var(--color-lime))]"
              >
                <span className="truncate">{collaborators[0].name}</span>
                <AuthorBadge
                  verified={collaborators[0].verifiedBadge}
                  yellow={collaborators[0].yellowBadge}
                  size="xs"
                />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                aria-expanded={open}
                aria-controls={panelId}
                className="inline-flex items-center gap-1 font-medium text-paper underline decoration-paper/30 underline-offset-4 transition-colors hover:text-[var(--article-accent,var(--color-lime))] hover:decoration-current"
              >
                <span>
                  {coCount} {coCount === 1 ? "other" : "others"}
                </span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-controls={panelId}
            className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-paper"
          >
            <Users className="size-3.5 text-[var(--article-accent,var(--color-lime))]" aria-hidden />
            <span className="font-mono">Collab · {contributors.length} creators</span>
            <ChevronDown
              className={`size-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
              aria-hidden
            />
          </button>
        </div>
      </div>

      {open ? (
        <div
          id={panelId}
          ref={popoverRef}
          role="region"
          aria-label="Article collaborators"
          className="article-panel absolute left-0 top-[calc(100%+0.65rem)] z-40 w-[min(90vw,22.5rem)] rounded-xl border p-2 shadow-2xl shadow-black/60 backdrop-blur-md"
        >
          <div className="flex items-center justify-between border-b border-paper/10 px-2.5 pb-2 pt-1">
            <span className="eyebrow text-[var(--article-accent,var(--color-lime))]">
              Collaborators ({contributors.length})
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close collaborators list"
              className="inline-flex size-6 items-center justify-center rounded-sm text-muted hover:bg-paper/10 hover:text-paper"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
          <ul className="mt-1.5 divide-y divide-paper/10">
            {contributors.map((creator) => (
              <li key={creator.id}>
                <Link
                  href={creator.isLead ? `/u/${creator.username}` : `/u/${creator.username}?tab=collab`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-lg px-2.5 py-2.5 transition-colors hover:bg-paper/5"
                >
                  <AvatarCircle
                    name={creator.name}
                    avatarUrl={creator.avatarUrl}
                    avatarUrlSecondary={creator.avatarUrlSecondary}
                    verifiedBadge={creator.verifiedBadge}
                    sizeClass="size-9"
                    ringClass="border border-paper/15"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-paper">{creator.name}</span>
                      <AuthorBadge verified={creator.verifiedBadge} yellow={creator.yellowBadge} size="xs" />
                    </div>
                    <p className="label truncate text-muted">@{creator.username}</p>
                  </div>
                  <span
                    className="shrink-0 rounded-full border border-paper/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em]"
                    style={{
                      color: creator.isLead ? "var(--article-accent, var(--color-lime))" : undefined,
                    }}
                  >
                    {creator.isLead ? "Lead" : "Co-author"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
