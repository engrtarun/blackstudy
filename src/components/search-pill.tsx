"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Search box with a type scope. Picking a type changes which library route
 * the form submits to, so it works without JavaScript beyond this component.
 * Desktop gets a select; phones get single-tap filter pills underneath
 * (a 36px select is not a usable touch target).
 */
const types = [
  { label: "All", path: "/library" },
  { label: "Notes", path: "/notes" },
  { label: "Papers", path: "/papers" },
  { label: "Videos", path: "/videos" },
  { label: "References", path: "/resources" },
] as const;

export function SearchPill() {
  const router = useRouter();
  const [typeIndex, setTypeIndex] = useState(0);
  const [query, setQuery] = useState("");
  const inputId = useId();
  const selectId = useId();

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
      aria-label="Search the library"
      className="w-full max-w-xl"
    >
      <div className="flex w-full items-center gap-1 rounded-full border border-line bg-forest/40 py-1 pl-4 pr-1 transition-colors focus-within:border-lime/60">
        <Search className="size-4.5 shrink-0 text-muted" aria-hidden />
        <label htmlFor={inputId} className="sr-only">
          Search the library
        </label>
        <input
          id={inputId}
          type="search"
          maxLength={80}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search the library"
          className="h-10 min-w-0 flex-1 bg-transparent px-3 text-base text-paper outline-none placeholder:text-muted"
        />

        {/* Type select — two-column hero and wider */}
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
      </div>

      {/* Type pills — phone hides them (the helper line and sticky bar carry
          search there; a 5-pill row pushed the headline below the fold).
          Shown only between sm and the 760px container query, where the
          select has not appeared yet. */}
      <div className="mt-2.5 hidden gap-2 overflow-x-auto pb-1 sm:flex @min-[760px]:hidden" role="group" aria-label="Search type">
        {types.map((type, index) => (
          <button
            key={type.path}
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
