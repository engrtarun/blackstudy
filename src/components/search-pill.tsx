"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, BookOpen, ChevronDown, FileText, Search, User } from "lucide-react";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { cn, initials } from "@/lib/utils";

/**
 * Search box with type scope and live suggestions across creators, articles,
 * and library resources. Form submit still routes cleanly for Enter/no-JS use.
 */
const types = [
  { label: "All", path: "/library" },
  { label: "Articles", path: "/articles" },
  { label: "Creators", path: "/library" },
  { label: "Notes", path: "/notes" },
  { label: "Papers", path: "/papers" },
  { label: "Videos", path: "/videos" },
  { label: "References", path: "/resources" },
] as const;

type LiveSearchPayload = {
  creators: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
    verifiedBadge: boolean;
  }[];
  articles: {
    id: string;
    slug: string;
    title: string;
    subjectCode: string | null;
    authorUsername: string;
    authorVerified?: boolean;
  }[];
  resources: {
    id: string;
    slug: string;
    title: string;
    kind: string;
    subjectCode: string | null;
  }[];
};

export function SearchPill() {
  const router = useRouter();
  const [typeIndex, setTypeIndex] = useState(0);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<LiveSearchPayload | null>(null);
  const containerRef = useRef<HTMLFormElement>(null);
  const inputId = useId();
  const selectId = useId();

  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as LiveSearchPayload;
        if (!controller.signal.aborted) {
          setResults(data);
        }
      } catch {
        // Ignore aborted lookups
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [trimmed]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFocused(false);
    const chosen = types[typeIndex] ?? types[0];
    const params = trimmed ? `?q=${encodeURIComponent(trimmed.slice(0, 80))}` : "";
    if (chosen.label === "Creators") {
      router.push(trimmed ? `/library${params}#creators` : "/library");
      return;
    }
    router.push(`${chosen.path}${params}`);
  }

  const showDropdown =
    focused &&
    trimmed.length >= 2 &&
    results !== null &&
    (results.creators.length > 0 || results.articles.length > 0 || results.resources.length > 0);

  return (
    <form
      ref={containerRef}
      onSubmit={handleSubmit}
      role="search"
      aria-label="Search BlackStudy"
      className="relative z-30 w-full max-w-xl"
    >
      <div className="flex w-full items-center gap-1 rounded-full border border-line bg-forest/40 py-1 pl-4 pr-1 transition-colors focus-within:border-lime/60">
        <Search className="size-4.5 shrink-0 text-muted" aria-hidden />
        <label htmlFor={inputId} className="sr-only">
          Search creators, articles or library
        </label>
        <input
          id={inputId}
          type="search"
          maxLength={80}
          value={query}
          onFocus={() => setFocused(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setFocused(false);
          }}
          onChange={(event) => {
            const nextVal = event.target.value;
            setQuery(nextVal);
            if (nextVal.trim().length < 2) setResults(null);
            setFocused(true);
          }}
          placeholder="Search creators, articles or library"
          className="h-10 min-w-0 flex-1 bg-transparent px-3 text-base text-paper outline-none placeholder:text-muted"
        />

        <div className="relative hidden shrink-0 @min-[760px]:block">
          <label htmlFor={selectId} className="sr-only">
            Search type
          </label>
          <select
            id={selectId}
            value={typeIndex}
            onChange={(event) => setTypeIndex(Number(event.target.value))}
            className="h-9 cursor-pointer appearance-none rounded-full border border-line bg-transparent pl-3 pr-7 text-xs text-muted outline-none transition-colors hover:text-paper focus-visible:border-paper/40"
          >
            {types.map((type, index) => (
              <option key={type.label} value={index} className="bg-ink text-paper">
                {type.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted"
            aria-hidden
          />
        </div>

        <button
          type="submit"
          aria-label="Search"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-lime text-ink transition-colors hover:bg-paper"
        >
          <ArrowRight className="size-4" aria-hidden />
        </button>
      </div>

      {showDropdown && results ? (
        <div
          aria-label="Search results"
          className="absolute inset-x-0 top-[calc(100%+0.5rem)] max-h-[65dvh] overflow-y-auto rounded-lg border border-line bg-ink/98 p-2.5 text-left shadow-2xl backdrop-blur-xl"
        >
          {results.creators.length > 0 ? (
            <div className="mb-2">
              <p className="eyebrow px-2.5 py-1.5 text-lime">Creators</p>
              <ul className="space-y-0.5">
                {results.creators.map((creator) => (
                  <li key={creator.id}>
                    <Link
                      href={`/u/${creator.username}`}
                      onClick={() => setFocused(false)}
                      className="flex items-center justify-between gap-2.5 rounded-md px-2.5 py-2 transition-colors hover:bg-forest"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        {creator.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={creator.avatarUrl}
                            alt={creator.name}
                            referrerPolicy="no-referrer"
                            className="size-7 shrink-0 rounded-full border border-line object-cover"
                          />
                        ) : (
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-forest font-mono text-[0.65rem] text-lime">
                            {initials(creator.name)}
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="inline-flex items-center gap-1.5 truncate text-sm font-medium text-paper">
                            <span className="truncate">{creator.name}</span>
                            {creator.verifiedBadge ? <VerifiedBadge size="xs" /> : null}
                          </span>
                          <span className="label block truncate text-muted">@{creator.username}</span>
                        </span>
                      </span>
                      <User className="size-3.5 shrink-0 text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {results.articles.length > 0 ? (
            <div className="mb-2 border-t border-line/60 pt-1.5 first:border-t-0 first:pt-0">
              <p className="eyebrow px-2.5 py-1.5 text-lime">Articles</p>
              <ul className="space-y-0.5">
                {results.articles.map((article) => (
                  <li key={article.id}>
                    <Link
                      href={`/articles/${article.slug}`}
                      onClick={() => setFocused(false)}
                      className="flex items-center justify-between gap-2.5 rounded-md px-2.5 py-2 transition-colors hover:bg-forest"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <FileText className="size-4 shrink-0 text-lime" aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-paper">
                            {article.title}
                          </span>
                          <span className="label flex items-center gap-1 truncate text-muted">
                            {article.subjectCode ? `${article.subjectCode} · ` : ""}@{article.authorUsername}
                            {article.authorVerified ? <VerifiedBadge size="xs" /> : null}
                          </span>
                        </span>
                      </span>
                      <ArrowUpRight className="size-3.5 shrink-0 text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {results.resources.length > 0 ? (
            <div className="border-t border-line/60 pt-1.5 first:border-t-0 first:pt-0">
              <p className="eyebrow px-2.5 py-1.5">Library</p>
              <ul className="space-y-0.5">
                {results.resources.map((res) => (
                  <li key={res.id}>
                    <Link
                      href={`/library/${res.slug}`}
                      onClick={() => setFocused(false)}
                      className="flex items-center justify-between gap-2.5 rounded-md px-2.5 py-2 transition-colors hover:bg-forest"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <BookOpen className="size-4 shrink-0 text-muted" aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate text-sm text-paper">{res.title}</span>
                          <span className="label block truncate text-muted">
                            {res.kind}
                            {res.subjectCode ? ` · ${res.subjectCode}` : ""}
                          </span>
                        </span>
                      </span>
                      <ArrowUpRight className="size-3.5 shrink-0 text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-2.5 hidden gap-2 overflow-x-auto pb-1 sm:flex @min-[760px]:hidden" role="group" aria-label="Search type">
        {types.map((type, index) => (
          <button
            key={type.label}
            type="button"
            onClick={() => setTypeIndex(index)}
            aria-pressed={typeIndex === index}
            className={cn(
              "h-10 shrink-0 rounded-full border px-3.5 text-xs transition-colors",
              typeIndex === index
                ? "border-lime bg-lime/10 text-lime"
                : "border-line text-muted hover:text-paper",
            )}
          >
            {type.label}
          </button>
        ))}
      </div>
    </form>
  );
}
