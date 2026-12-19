"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { FeedCard } from "./feed-card";
import type { FeedCardItem } from "./feed-types";
import { cn } from "@/lib/utils";

type SortMode = "newest" | "material";

/**
 * Client-side inline search + sort strip for `/feed/[section]`. Keeps OTT
 * category browsing instant without round-tripping the server for every
 * keystroke, and lets users toggle between Newest and Most material.
 */
export function FeedSectionBrowser({
  items,
  portrait = false,
  showMaterialSort = false,
  emptyLabel = "Nothing in this section yet.",
}: {
  items: FeedCardItem[];
  portrait?: boolean;
  showMaterialSort?: boolean;
  emptyLabel?: string;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortMode>(showMaterialSort ? "material" : "newest");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = q
      ? items.filter((item) => {
          const haystack = `${item.title} ${item.code ?? ""} ${item.meta ?? ""} ${item.badge ?? ""}`.toLowerCase();
          return haystack.includes(q);
        })
      : items;

    if (!showMaterialSort) {
      if (sort === "newest") {
        return [...matched].sort((a, b) => {
          if (!a.sortDate && !b.sortDate) return 0;
          if (!a.sortDate) return 1;
          if (!b.sortDate) return -1;
          return b.sortDate.localeCompare(a.sortDate);
        });
      }
      return matched;
    }

    return [...matched].sort((a, b) => {
      if (sort === "material") {
        const diff = (b.materialCount ?? 0) - (a.materialCount ?? 0);
        if (diff !== 0) return diff;
      }
      if (sort === "newest" && (a.sortDate || b.sortDate)) {
        if (!a.sortDate) return 1;
        if (!b.sortDate) return -1;
        const dateDiff = b.sortDate.localeCompare(a.sortDate);
        if (dateDiff !== 0) return dateDiff;
      }
      return a.title.localeCompare(b.title);
    });
  }, [items, query, sort, showMaterialSort]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-white/45"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter by title or code…"
            aria-label="Filter items by title or code"
            className="h-9 w-full rounded-full border border-white/15 bg-white/[0.06] pl-9 pr-8 text-xs text-white placeholder:text-white/40 transition-colors focus:border-lime/60 focus:bg-white/[0.09] focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear filter"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-white/50 hover:text-white"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {showMaterialSort ? (
            <div
              role="group"
              aria-label="Sort items"
              className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] p-0.5"
            >
              <button
                type="button"
                onClick={() => setSort("newest")}
                aria-pressed={sort === "newest"}
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
                  sort === "newest"
                    ? "bg-white text-black"
                    : "text-white/65 hover:text-white",
                )}
              >
                Newest
              </button>
              <button
                type="button"
                onClick={() => setSort("material")}
                aria-pressed={sort === "material"}
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
                  sort === "material"
                    ? "bg-white text-black"
                    : "text-white/65 hover:text-white",
                )}
              >
                Most material
              </button>
            </div>
          ) : null}
          <span className="font-mono text-xs text-white/45 tabular-nums">
            {filtered.length}
          </span>
        </div>
      </div>

      {filtered.length > 0 ? (
        <div
          className={cn(
            "grid gap-4 sm:gap-5",
            portrait
              ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
              : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
          )}
        >
          {filtered.map((item) => (
            <FeedCard
              key={item.id}
              item={item}
              variant={portrait ? "portrait" : "standard"}
              className="w-full max-w-none"
            />
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-6 py-16 text-center">
          <p className="text-sm font-medium text-white/80">
            {query ? `No matches for "${query}".` : emptyLabel}
          </p>
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-white px-4 text-xs font-semibold text-black hover:bg-white/90"
            >
              Clear filter
            </button>
          ) : (
            <Link
              href="/feed"
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-white px-4 text-xs font-semibold text-black hover:bg-white/90"
            >
              Return to Feed
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
