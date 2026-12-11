"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, FileText, Search, User } from "lucide-react";
import { AuthorBadge } from "@/components/ui/author-badge";
import { AvatarCycle } from "@/components/ui/avatar-cycle";
import { cachedFetchJson } from "@/lib/cache/cached-fetch";
import { cn, initials } from "@/lib/utils";

const quickLinks = [
  { label: "Community articles", href: "/articles" },
  { label: "Sem 3 material", href: "/library?semester=3" },
  { label: "Question papers", href: "/papers" },
  { label: "Notes", href: "/notes" },
  { label: "Videos", href: "/videos" },
];

type DialogSearchPayload = {
  creators: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
    avatarUrlSecondary?: string | null;
    verifiedBadge: boolean;
    yellowBadge?: boolean;
  }[];
  articles: {
    id: string;
    slug: string;
    title: string;
    subjectCode: string | null;
    authorUsername: string;
    authorVerified?: boolean;
    authorYellow?: boolean;
  }[];
  resources: {
    id: string;
    slug: string;
    title: string;
    kind: string;
    subjectCode: string | null;
  }[];
};

export function SearchDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [liveResults, setLiveResults] = useState<DialogSearchPayload | null>(null);
  const router = useRouter();

  const trimmed = query.trim();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => inputRef.current?.focus());
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open || trimmed.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        // Same IndexedDB SWR cache as the search pill, so both surfaces
        // share one Worker hit per unique query.
        const data = await cachedFetchJson<DialogSearchPayload>(
          `/api/search?q=${encodeURIComponent(trimmed)}`,
          {
            ttlMs: 5 * 60_000,
            staleMs: 30 * 60_000,
            signal: controller.signal,
          },
        );
        if (!controller.signal.aborted) {
          setLiveResults(data);
        }
      } catch {
        // Ignore aborted fetches
      }
    }, 180);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, trimmed]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = trimmed.slice(0, 80);
    onClose();
    router.push(term ? `/library?q=${encodeURIComponent(term)}` : "/library");
  }

  function navigateTo(href: string) {
    onClose();
    router.push(href);
  }

  const hasLiveMatches =
    trimmed.length >= 2 &&
    liveResults !== null &&
    (liveResults.creators.length > 0 ||
      liveResults.articles.length > 0 ||
      liveResults.resources.length > 0);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      aria-label="Search creators, articles and library"
      className="w-[min(92vw,42rem)] rounded-lg border border-line bg-forest p-0 text-paper shadow-2xl backdrop:bg-ink/80 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={submit} className="border-b border-line p-4">
        <div className="flex items-center gap-3">
          <Search className="size-4 text-muted" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              const nextVal = event.target.value;
              setQuery(nextVal);
              if (nextVal.trim().length < 2) setLiveResults(null);
            }}
            maxLength={80}
            placeholder="Search creators (@name), articles or library"
            aria-label="Search query"
            className="h-11 min-w-0 flex-1 bg-transparent text-base text-paper outline-none placeholder:text-muted"
          />
          <button
            type="submit"
            className="label inline-flex h-8 items-center gap-1.5 rounded-sm bg-lime px-3 text-ink"
          >
            Search
            <ArrowRight className="size-3.5" aria-hidden />
          </button>
        </div>
      </form>
      <div className="max-h-[65dvh] overflow-y-auto p-3">
        {hasLiveMatches && liveResults ? (
          <div className="space-y-3 pb-2">
            {liveResults.creators.length > 0 ? (
              <div>
                <p className="eyebrow px-3 py-1.5 text-lime">Creators</p>
                <ul>
                  {liveResults.creators.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => navigateTo(`/u/${c.username}`)}
                        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-sm px-3 py-2 text-left text-sm text-paper transition-colors hover:bg-card"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          {c.avatarUrl ? (
                            <AvatarCycle
                              src={c.avatarUrl}
                              secondarySrc={c.avatarUrlSecondary}
                              alt={c.name}
                              className="size-6 shrink-0 rounded-full border border-line"
                            />
                          ) : (
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-line bg-ink font-mono text-[0.6rem] text-lime">
                              {initials(c.name)}
                            </span>
                          )}
                          <span className="truncate font-medium">{c.name}</span>
                          <AuthorBadge verified={c.verifiedBadge} yellow={c.yellowBadge} size="xs" />
                          <span className="label truncate text-muted">@{c.username}</span>
                        </span>
                        <User className="size-3.5 shrink-0 text-muted" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {liveResults.articles.length > 0 ? (
              <div>
                <p className="eyebrow px-3 py-1.5 text-lime">Articles</p>
                <ul>
                  {liveResults.articles.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => navigateTo(`/articles/${a.slug}`)}
                        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-sm px-3 py-2 text-left text-sm text-paper transition-colors hover:bg-card"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <FileText className="size-4 shrink-0 text-lime" aria-hidden />
                          <span className="truncate">{a.title}</span>
                          <span className="label inline-flex shrink-0 items-center gap-1 text-muted">
                            @{a.authorUsername}
                            <AuthorBadge verified={a.authorVerified} yellow={a.authorYellow} size="xs" />
                          </span>
                        </span>
                        <ArrowRight className="size-3.5 shrink-0 opacity-50" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {liveResults.resources.length > 0 ? (
              <div>
                <p className="eyebrow px-3 py-1.5">Library</p>
                <ul>
                  {liveResults.resources.map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => navigateTo(`/library/${r.slug}`)}
                        className="flex min-h-11 w-full items-center justify-between gap-2 rounded-sm px-3 py-2 text-left text-sm text-muted transition-colors hover:bg-card hover:text-paper"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <BookOpen className="size-4 shrink-0" aria-hidden />
                          <span className="truncate">{r.title}</span>
                        </span>
                        <ArrowRight className="size-3.5 shrink-0 opacity-50" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <>
            <p className="eyebrow px-3 py-2">Go to</p>
            <ul>
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <button
                    type="button"
                    onClick={() => navigateTo(link.href)}
                    className="flex min-h-11 w-full items-center justify-between rounded-sm px-3 py-2.5 text-left text-sm text-muted transition-colors hover:bg-card hover:text-paper"
                  >
                    {link.label}
                    <ArrowRight className="size-3.5 opacity-50" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-2 border-t border-line px-3 pt-3 text-xs text-muted">
          Press <kbd className="font-mono text-paper">Esc</kbd> to close. Search works across
          creators, articles, topics, chapters and subjects.
        </p>
      </div>
    </dialog>
  );
}

export function SearchLauncher({
  shortcut = false,
  className,
}: {
  shortcut?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!shortcut) return;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;
      if (typing) return;
      if (event.key === "/" || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")) {
        event.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shortcut]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search creators, articles and library"
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-sm border border-line px-3 text-muted transition-colors hover:border-paper/40 hover:text-paper",
          className,
        )}
      >
        <Search className="size-4" aria-hidden />
        <span className="hidden text-sm md:inline">Search</span>
        {shortcut ? (
          <kbd className="ml-2 hidden rounded-xs border border-line bg-card px-1.5 py-0.5 font-mono text-[0.625rem] text-muted md:inline">
            /
          </kbd>
        ) : null}
      </button>
      <SearchDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
