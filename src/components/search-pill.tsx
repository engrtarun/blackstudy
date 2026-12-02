"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search, ChevronDown } from "lucide-react";

/**
 * Dribbble-style search pill: rounded input, a type dropdown (their
 * "Shots ▾" popup), and a circular submit button. Picking a type changes
 * which library route the form submits to, so the dropdown works without
 * JavaScript beyond this component.
 */
const types = [
  { label: "Everything", path: "/library" },
  { label: "Notes", path: "/notes" },
  { label: "Papers", path: "/papers" },
  { label: "Videos", path: "/videos" },
  { label: "References", path: "/resources" },
] as const;

export function SearchPill() {
  const router = useRouter();
  const [typeIndex, setTypeIndex] = useState(0);
  const [query, setQuery] = useState("");

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    const params = trimmed ? `?q=${encodeURIComponent(trimmed.slice(0, 80))}` : "";
    router.push(`${types[typeIndex].path}${params}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className="flex w-full max-w-xl items-center gap-1 rounded-full border border-line bg-forest/40 py-1 pl-4 pr-1 transition-colors focus-within:border-lime/60"
    >
      <Search className="size-4.5 shrink-0 text-muted" aria-hidden />
      <label htmlFor="home-search" className="sr-only">
        Search the library
      </label>
      <input
        id="home-search"
        type="search"
        maxLength={80}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="What are you looking for?"
        className="h-10 min-w-0 flex-1 bg-transparent px-3 text-base text-paper outline-none placeholder:text-muted/60"
      />

      {/* Type dropdown — mirrors Dribbble's search-type popup */}
      <div className="relative hidden shrink-0 sm:block">
        <label htmlFor="home-search-type" className="sr-only">
          Search type
        </label>
        <select
          id="home-search-type"
          value={typeIndex}
          onChange={(event) => setTypeIndex(Number(event.target.value))}
          className="h-9 cursor-pointer appearance-none rounded-full border border-line bg-transparent pl-3 pr-7 text-xs text-muted outline-none transition-colors hover:text-paper focus-visible:border-paper/40"
        >
          {types.map((type, index) => (
            <option key={type.path} value={index} className="bg-ink text-paper">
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
    </form>
  );
}
