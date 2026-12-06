"use client";

import { useState } from "react";
import Link from "next/link";
import { Blocks, Check, Copy, Download, ExternalLink, FolderCode } from "lucide-react";
import { WORKSPACE_SKILLS, type SkillEntry } from "@/lib/developer-architecture";
import { PUBLIC_AGENT_SKILLS } from "@/lib/public-skills";
import { PortalCodeBox, SpotlightBentoCard } from "./portal-motion";

const CATEGORIES: ("All" | SkillEntry["category"])[] = [
  "All",
  "UI & Design",
  "Security & Quality",
  "Agentic Workflow",
  "Research & Infra",
];

type TargetIde = "agents" | "claude" | "cursor";

const SKILL_TARGETS: Record<TargetIde, { label: string; path: string }> = {
  agents: {
    label: "Antigravity / OpenCode",
    path: ".agents/skills/blackstudy-catalog/SKILL.md",
  },
  claude: {
    label: "Claude Code",
    path: ".claude/skills/blackstudy-catalog/SKILL.md",
  },
  cursor: {
    label: "Cursor Skills",
    path: ".cursor/skills/blackstudy-catalog/SKILL.md",
  },
};

type ClientTabId = "antigravity" | "cursor" | "claude" | "curl";

const CLIENT_SNIPPETS: Record<
  ClientTabId,
  { label: string; language: string; description: string; code: string }
> = {
  antigravity: {
    label: "Antigravity MCP",
    language: "json",
    description: "Add BlackStudy's stateless catalog server to your Antigravity MCP config.",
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
    label: "Cursor",
    language: "json",
    description: "Save in .cursor/mcp.json (use http://127.0.0.1:3000/mcp for local dev).",
    code: `{
  "mcpServers": {
    "blackstudy": {
      "url": "https://blackstudy.pages.dev/mcp"
    }
  }
}`,
  },
  claude: {
    label: "Claude Desktop / HTTP",
    language: "json",
    description: "Supports Streamable HTTP (2026-07-28, 2025-11-25, and 2025-06-18).",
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
    label: "cURL",
    language: "bash",
    description: "Call tools/list from any shell without installing an SDK.",
    code: `curl -X POST https://blackstudy.pages.dev/mcp \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
  },
};

export function PortalSkillsPlugins() {
  const [targetIde, setTargetIde] = useState<TargetIde>("agents");
  const [copiedSkill, setCopiedSkill] = useState(false);
  const [category, setCategory] = useState<"All" | SkillEntry["category"]>("All");
  const [clientTab, setClientTab] = useState<ClientTabId>("antigravity");

  const primarySkill = PUBLIC_AGENT_SKILLS[0];
  const target = SKILL_TARGETS[targetIde];
  const installCmd = `mkdir -p ${target.path.replace(/\/SKILL\.md$/, "")} && curl -fsSL https://blackstudy.pages.dev/api/v1/skills/blackstudy-catalog?raw=1 -o ${target.path}`;

  async function copyPrimarySkill() {
    try {
      await navigator.clipboard.writeText(primarySkill.markdown);
      setCopiedSkill(true);
      window.setTimeout(() => setCopiedSkill(false), 1800);
    } catch {
      setCopiedSkill(false);
    }
  }

  const filtered =
    category === "All"
      ? WORKSPACE_SKILLS
      : WORKSPACE_SKILLS.filter((skill) => skill.category === category);

  const snippet = CLIENT_SNIPPETS[clientTab];

  return (
    <div className="space-y-10">
      {/* 1. How external developers ACTUALLY install and use a BlackStudy Skill */}
      <SpotlightBentoCard accent="orange" className="p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-6">
            <span className="portal-mono inline-flex items-center gap-2 rounded-full border border-[#f36712]/40 bg-[#f36712]/12 px-3 py-1 text-[11px] uppercase tracking-wider text-[#ff9352]">
              <FolderCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Installable Agent Skill · blackstudy-catalog</span>
            </span>

            <h3 className="portal-display text-2xl font-bold uppercase text-white">
              How developers get and install skills
            </h3>

            <p className="text-sm leading-relaxed text-[#c6c6ce]">
              Skills are plain <code className="portal-mono text-white">SKILL.md</code> instruction
              files. External apps do not execute BlackStudy&apos;s internal repo rules automatically —
              grab <code className="portal-mono text-white">blackstudy-catalog</code> via copy,{" "}
              <code className="portal-mono text-white">curl</code>, or direct download into your own
              agent workspace folder.
            </p>

            {/* Target IDE folder tabs */}
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SKILL_TARGETS) as TargetIde[]).map((id) => {
                const active = targetIde === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTargetIde(id)}
                    className={`portal-mono min-h-[38px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                      active
                        ? "border-[#f36712]/70 bg-[#f36712]/18 text-[#ff9352]"
                        : "border-white/10 bg-[#0a0a0b] text-[#a1a1a8] hover:text-white"
                    }`}
                  >
                    {SKILL_TARGETS[id].label}
                  </button>
                );
              })}
            </div>

            {/* Real actionable buttons */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={copyPrimarySkill}
                className="portal-orange-btn inline-flex min-h-[42px] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold"
              >
                {copiedSkill ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copied SKILL.md</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy SKILL.md</span>
                  </>
                )}
              </button>

              <a
                href="/api/v1/skills/blackstudy-catalog?raw=1"
                download="blackstudy-catalog-SKILL.md"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-white/15 bg-[#0a0a0b] px-4 py-2 text-xs font-medium text-[#ededef] hover:border-[#f36712]/60 hover:text-white"
              >
                <Download className="h-3.5 w-3.5 text-[#ff8133]" aria-hidden="true" />
                <span>Download .md</span>
              </a>

              <Link
                href="/api/v1/skills/blackstudy-catalog?raw=1"
                prefetch={false}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-white/15 bg-[#0a0a0b] px-4 py-2 text-xs font-medium text-[#a1a1a8] hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Raw API</span>
              </Link>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-6">
            <PortalCodeBox
              label={`Install to ${target.path}`}
              code={installCmd}
              language="bash"
            />

            <details className="rounded-xl border border-white/10 bg-[#0a0a0b] px-4 py-2.5">
              <summary className="portal-mono flex min-h-[36px] cursor-pointer list-none items-center justify-between text-xs text-[#ededef] hover:text-[#ff9352]">
                <span>Inspect blackstudy-catalog/SKILL.md markdown</span>
                <span className="text-[#f36712]">+</span>
              </summary>
              <pre className="portal-mono mt-2.5 max-h-[220px] overflow-auto border-t border-white/[0.08] pt-2.5 text-[11px] leading-relaxed text-[#a1a1a8]">
                <code>{primarySkill.markdown}</code>
              </pre>
            </details>
          </div>
        </div>
      </SpotlightBentoCard>

      {/* 2. MCP Client JSON Connectors */}
      <SpotlightBentoCard className="p-5 sm:p-7">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-3 lg:col-span-5">
            <h3 className="portal-display text-xl font-bold uppercase text-white sm:text-2xl">
              Connect an MCP Client
            </h3>
            <p className="text-sm leading-relaxed text-[#a1a1a8]">
              Point Antigravity, Cursor, or Claude straight at{" "}
              <code className="portal-mono text-white">POST /mcp</code> to access 12 live catalog
              tools with zero key setup.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {(Object.keys(CLIENT_SNIPPETS) as ClientTabId[]).map((tabId) => {
                const active = clientTab === tabId;
                return (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setClientTab(tabId)}
                    className={`portal-mono inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                      active
                        ? "border-[#f36712]/70 bg-[#f36712]/18 text-[#ff9352]"
                        : "border-white/10 bg-[#0a0a0b] text-[#a1a1a8] hover:text-white"
                    }`}
                  >
                    <Blocks className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{CLIENT_SNIPPETS[tabId].label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 lg:col-span-7">
            <p className="text-xs text-[#c6c6ce]">{snippet.description}</p>
            <PortalCodeBox
              label={snippet.label}
              code={snippet.code}
              language={snippet.language}
            />
          </div>
        </div>
      </SpotlightBentoCard>

      {/* 3. Internal Repository Playbooks (for BlackStudy contributors cloning the repo) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="portal-display text-xl font-bold uppercase text-white">
              Contributor Skills in Git Repo ({filtered.length} / {WORKSPACE_SKILLS.length})
            </h3>
            <p className="mt-1 text-sm text-[#a1a1a8]">
              Automatically loaded via <code className="portal-mono text-white">AGENTS.md</code>{" "}
              when you clone the BlackStudy repository and work inside this workspace.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter repo skills">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`portal-mono min-h-[38px] rounded-full border px-3.5 py-1 text-xs transition-colors ${
                    active
                      ? "border-[#f36712] bg-[#f36712] text-white font-semibold"
                      : "border-white/10 bg-[#141417] text-[#a1a1a8] hover:text-white"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((skill) => {
            const downloadable = PUBLIC_AGENT_SKILLS.some((p) => p.slug === skill.id);
            return (
              <div
                key={skill.id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0e0e10] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <code className="portal-mono truncate text-xs font-semibold text-[#ff9352]">
                      skills/{skill.id}
                    </code>
                    <span className="portal-mono shrink-0 rounded-full border border-white/12 bg-black/50 px-2 py-0.5 text-[10px] text-[#a1a1a8]">
                      {skill.category}
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#ededef]">{skill.summary}</p>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                  <span className="portal-mono text-[11px] text-[#73737c]">{skill.trigger}</span>
                  {downloadable ? (
                    <a
                      href={`/api/v1/skills/${skill.id}?raw=1`}
                      className="portal-mono text-[11px] text-[#ff9352] hover:underline"
                    >
                      Raw SKILL.md -&gt;
                    </a>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
