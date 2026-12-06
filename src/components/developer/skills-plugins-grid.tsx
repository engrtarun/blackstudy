"use client";

import { useState } from "react";
import { Blocks, FolderCode, PlugZap } from "lucide-react";
import { WORKSPACE_SKILLS, type SkillEntry } from "@/lib/developer-architecture";
import { CopyCodeBox, PlexoBentoCard } from "./plexo-motion";

const CATEGORIES: ("All" | SkillEntry["category"])[] = [
  "All",
  "UI & Design",
  "Security & Quality",
  "Agentic Workflow",
  "Research & Infra",
];

type ClientTabId = "antigravity" | "cursor" | "claude" | "curl";

const CLIENT_SNIPPETS: Record<
  ClientTabId,
  { label: string; language: string; description: string; code: string }
> = {
  antigravity: {
    label: "Antigravity MCP",
    language: "json",
    description:
      "Add BlackStudy's read-only Streamable HTTP server directly into your Antigravity MCP configuration.",
    code: `{
  "mcpServers": {
    "blackstudy": {
      "type": "http",
      "url": "https://blackstudy.pages.dev/mcp"
    }
  }
}`,
  },
  cursor: {
    label: "Cursor .cursor/mcp.json",
    language: "json",
    description:
      "Point Cursor to the production endpoint (or http://127.0.0.1:3000/mcp while running local dev).",
    code: `{
  "mcpServers": {
    "blackstudy-catalog": {
      "url": "https://blackstudy.pages.dev/mcp"
    }
  }
}`,
  },
  claude: {
    label: "Claude / Streamable HTTP",
    language: "json",
    description:
      "Supports MCP 2026-07-28 discovery as well as 2025-11-25 and 2025-06-18 initialize handshakes.",
    code: `{
  "mcpServers": {
    "blackstudy": {
      "transport": "streamable-http",
      "url": "https://blackstudy.pages.dev/mcp"
    }
  }
}`,
  },
  curl: {
    label: "Direct cURL JSON-RPC",
    language: "bash",
    description:
      "Test server capabilities or query subjects without SDK overhead from any terminal.",
    code: `curl -X POST https://blackstudy.pages.dev/mcp \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
  },
};

export function SkillsPluginsGrid() {
  const [category, setCategory] = useState<"All" | SkillEntry["category"]>("All");
  const [clientTab, setClientTab] = useState<ClientTabId>("antigravity");

  const filtered =
    category === "All"
      ? WORKSPACE_SKILLS
      : WORKSPACE_SKILLS.filter((skill) => skill.category === category);

  const snippet = CLIENT_SNIPPETS[clientTab];

  return (
    <div className="space-y-8">
      {/* Workspace Skills Section */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.12em] text-lime">
            <FolderCode className="h-4 w-4" aria-hidden="true" />
            <span>Repository Skills ({filtered.length} shown)</span>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter skills by category">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[38px] rounded-full border px-3.5 py-1 font-mono text-xs transition-colors ${
                    active
                      ? "border-lime bg-lime text-ink font-semibold"
                      : "border-line bg-ink/80 text-muted hover:border-line hover:text-paper"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((skill) => (
            <PlexoBentoCard key={skill.id} className="p-4">
              <div className="flex items-center justify-between gap-2">
                <code className="truncate font-mono text-xs font-semibold text-lime">
                  skills/{skill.id}
                </code>
                <span className="shrink-0 rounded-full border border-line bg-ink px-2 py-0.5 font-mono text-[10px] text-muted">
                  {skill.category}
                </span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-paper/85">{skill.summary}</p>
              <p className="mt-3 border-t border-line/70 pt-2.5 font-mono text-[11px] text-muted">
                When: <span className="text-paper/75">{skill.trigger}</span>
              </p>
            </PlexoBentoCard>
          ))}
        </div>
      </div>

      {/* IDE & Agent Client Plugin Quick-Connect */}
      <PlexoBentoCard tone="forest" className="p-5 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-3 lg:col-span-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-line bg-ink px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-lime">
              <PlugZap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Plugin &amp; IDE Quick-Connect</span>
            </div>
            <h3 className="font-serif text-2xl text-paper">
              Connect any MCP-capable client in 30 seconds.
            </h3>
            <p className="text-sm leading-relaxed text-muted">
              No API key required for the public catalog MCP. Pair{" "}
              <code className="text-paper">/mcp</code> with{" "}
              <code className="text-paper">/llms.txt</code> and{" "}
              <code className="text-paper">/openapi.json</code> so coding and research agents ground
              syllabus, papers, and Markdown guides accurately.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {(Object.keys(CLIENT_SNIPPETS) as ClientTabId[]).map((tabId) => {
                const active = clientTab === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setClientTab(tabId)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-xs transition-colors ${
                      active
                        ? "border-lime/60 bg-lime/15 text-lime"
                        : "border-line bg-ink/80 text-muted hover:text-paper"
                    }`}
                  >
                    <Blocks className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{CLIENT_SNIPPETS[tabId].label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <p className="text-xs text-paper/80">{snippet.description}</p>
            <CopyCodeBox
              label={snippet.label}
              code={snippet.code}
              language={snippet.language}
            />
          </div>
        </div>
      </PlexoBentoCard>
    </div>
  );
}
