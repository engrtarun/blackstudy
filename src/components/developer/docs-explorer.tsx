"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { LIVE_MCP_TOOLS } from "@/lib/developer-architecture";
import { PlexoBentoCard } from "./plexo-motion";

export function DocsMcpToolsExplorer() {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LIVE_MCP_TOOLS;
    return LIVE_MCP_TOOLS.filter(
      (tool) =>
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        JSON.stringify(tool.sampleArgs).toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative block min-w-[240px] flex-1 max-w-md">
          <span className="sr-only">Filter live MCP tools</span>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter 12 live /mcp tools (e.g. syllabus, search, article)..."
            className="min-h-[42px] w-full rounded-xl border border-line bg-ink pl-10 pr-10 text-sm text-paper placeholder:text-muted/80 focus:border-lime focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear tool filter"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-paper"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </label>

        <span className="font-mono text-xs text-muted">
          Showing {filtered.length} of {LIVE_MCP_TOOLS.length} tools on{" "}
          <code className="text-lime">POST /mcp</code>
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-card/60 p-6 text-center text-sm text-muted">
          No MCP tool matched <code className="text-paper">&quot;{query}&quot;</code>.
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((tool) => (
            <PlexoBentoCard key={tool.name} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <code className="font-mono text-sm font-semibold text-lime">{tool.name}</code>
                <span className="rounded-full border border-lime/35 bg-lime/10 px-2 py-0.5 font-mono text-[10px] text-lime">
                  READ-ONLY
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-paper/85">{tool.description}</p>
              <div className="mt-3 rounded-lg border border-line/70 bg-ink px-2.5 py-1.5 font-mono text-[11px] text-muted">
                args: <span className="text-paper/80">{JSON.stringify(tool.sampleArgs)}</span>
              </div>
            </PlexoBentoCard>
          ))}
        </div>
      )}
    </div>
  );
}
