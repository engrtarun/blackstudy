"use client";

import { useState } from "react";
import { Lock, Play, ShieldCheck, Sparkles, Terminal } from "lucide-react";
import {
  LIVE_MCP_TOOLS,
  MCP_TIERS,
  type McpTierId,
  type McpTierSpec,
} from "@/lib/developer-architecture";
import { CopyCodeBox, PlexoBentoCard } from "./plexo-motion";

interface McpArchitectureShowcaseProps {
  activeTier?: McpTierId;
  onTierChange?: (tier: McpTierId) => void;
}

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

const TESTABLE_TOOL_NAMES = [
  "list_programmes",
  "search_catalog",
  "list_subjects",
  "get_exam_schedule",
  "list_articles",
  "get_site_index",
] as const;

export function McpArchitectureShowcase({
  activeTier: controlledTier,
  onTierChange,
}: McpArchitectureShowcaseProps) {
  const [internalTier, setInternalTier] = useState<McpTierId>("live");
  const activeTier = controlledTier ?? internalTier;

  const [selectedTool, setSelectedTool] = useState<string>("list_programmes");
  const [running, setRunning] = useState(false);
  const [responseText, setResponseText] = useState<string>(
    `// Click "Run live POST /mcp" to invoke the stateless read-only Catalog MCP right here.`
  );
  const [statusLine, setStatusLine] = useState<string>("Ready · Stateless JSON-RPC 2.0");

  function setTier(next: McpTierId) {
    if (onTierChange) onTierChange(next);
    else setInternalTier(next);
  }

  const current: McpTierSpec =
    MCP_TIERS.find((t) => t.id === activeTier) ?? MCP_TIERS[0];

  const testableTools = LIVE_MCP_TOOLS.filter((t) =>
    (TESTABLE_TOOL_NAMES as readonly string[]).includes(t.name)
  );
  const activeTestDef =
    testableTools.find((t) => t.name === selectedTool) ?? testableTools[0];

  const rpcPayload = JSON.stringify(
    {
      jsonrpc: "2.0",
      id: "bs-playground-1",
      method: "tools/call",
      params: {
        name: activeTestDef?.name ?? "list_programmes",
        arguments: activeTestDef?.sampleArgs ?? {},
      },
    },
    null,
    2
  );

  async function runLiveTool() {
    if (running) return;
    setRunning(true);
    setStatusLine("Calling POST /mcp ...");
    const started = nowMs();
    try {
      const res = await fetch("/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: rpcPayload,
      });
      const elapsed = Math.round(nowMs() - started);
      const raw = await res.text();
      let formatted = raw;
      try {
        const parsed = JSON.parse(raw);
        formatted = JSON.stringify(parsed, null, 2);
      } catch {
        // Keep raw text (e.g., if Streamable HTTP returns SSE event lines)
      }
      setStatusLine(`HTTP ${res.status} · ${elapsed}ms`);
      setResponseText(formatted.slice(0, 4200));
    } catch (err) {
      setStatusLine("Request error");
      setResponseText(
        `Unable to reach /mcp from browser context: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Tier switcher bar */}
      <div
        role="tablist"
        aria-label="MCP Server Architecture Tiers"
        className="flex flex-wrap gap-2 rounded-2xl border border-line bg-forest/70 p-2"
      >
        {MCP_TIERS.map((tier) => {
          const selected = tier.id === current.id;
          const isRestricted = tier.id === "admin";
          return (
            <button
              key={tier.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setTier(tier.id)}
              className={`inline-flex min-h-[42px] flex-1 basis-[170px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left transition-all ${
                selected
                  ? isRestricted
                    ? "border-amber-400/60 bg-amber-400/12 text-amber-100 shadow-sm"
                    : "border-lime/60 bg-lime/12 text-paper shadow-sm"
                  : "border-transparent bg-ink/55 text-muted hover:border-line hover:text-paper"
              }`}
            >
              <span className="min-w-0 truncate text-sm font-medium">{tier.name}</span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] tracking-wider ${
                  tier.status === "LIVE NOW"
                    ? "bg-lime text-ink font-semibold"
                    : isRestricted
                      ? "border border-amber-400/40 bg-amber-500/15 text-amber-200"
                      : "border border-line bg-card text-muted"
                }`}
              >
                {tier.status}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main 12-col architectural grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        <PlexoBentoCard
          tone={current.id === "live" ? "lime" : "default"}
          className="lg:col-span-7 p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ink px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-lime">
              {current.id === "admin" ? (
                <Lock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              ) : current.id === "live" ? (
                <Sparkles className="h-3.5 w-3.5 text-lime" aria-hidden="true" />
              ) : (
                <Terminal className="h-3.5 w-3.5 text-lime" aria-hidden="true" />
              )}
              {current.badge}
            </span>
            <span className="font-mono text-xs text-muted">{current.endpoint}</span>
          </div>

          <h3 className="mt-4 font-serif text-2xl text-paper sm:text-3xl">{current.name}</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-paper/80">{current.summary}</p>

          {/* Compact spec strip */}
          <dl className="mt-5 grid gap-3 rounded-xl border border-line/80 bg-ink/80 p-3.5 sm:grid-cols-3">
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Access
              </dt>
              <dd className="mt-1 text-xs font-medium text-paper">{current.access}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Authentication
              </dt>
              <dd className="mt-1 text-xs font-medium text-paper">{current.auth}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                Rate Budget
              </dt>
              <dd className="mt-1 text-xs font-medium text-paper">{current.rateLimit}</dd>
            </div>
          </dl>

          {/* Scoped tool surface */}
          <div className="mt-5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
                {current.id === "live"
                  ? "Sample of 18 Live Tools (/mcp)"
                  : "Planned Scoped Tool Contract"}
              </p>
              {current.id === "live" ? (
                <a
                  href="/docs#live-mcp-tools"
                  className="font-mono text-[11px] text-lime underline-offset-4 hover:underline"
                >
                  View all 18 in /docs -&gt;
                </a>
              ) : null}
            </div>
            <ul className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
              {current.tools.map((tool) => (
                <li
                  key={tool.name}
                  className="rounded-xl border border-line/75 bg-ink/65 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-mono text-xs font-semibold text-paper">
                      {tool.name}
                    </code>
                    <span className="rounded bg-card px-1.5 py-0.5 font-mono text-[10px] text-lime/90">
                      {tool.scope}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{tool.description}</p>
                </li>
              ))}
            </ul>
          </div>

          {/* Security / boundary guarantees */}
          <div className="mt-5 rounded-xl border border-line/80 bg-forest/55 p-3.5">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-paper">
              <ShieldCheck className="h-4 w-4 text-lime" aria-hidden="true" />
              <span>Security &amp; Contract Guarantees</span>
            </div>
            <ul className="mt-2 space-y-1.5 text-xs text-paper/80">
              {current.guarantees.map((g) => (
                <li key={g} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-lime" />
                  <span>{g}</span>
                </li>
              ))}
            </ul>
          </div>
        </PlexoBentoCard>

        {/* Right column: Config snippet + Live /mcp Playground */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          <CopyCodeBox
            label={
              current.id === "admin"
                ? "Admin MCP isolation rule"
                : `${current.name} client config`
            }
            code={current.configSnippet}
            language={current.id === "admin" ? "note" : "json"}
          />

          <PlexoBentoCard tone="forest" className="flex-1 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-lime">
                  Live Read-Only Tester
                </p>
                <p className="text-xs text-muted">
                  Executes real Streamable HTTP JSON-RPC against{" "}
                  <code className="text-paper">POST /mcp</code>
                </p>
              </div>
              <button
                type="button"
                onClick={runLiveTool}
                disabled={running}
                className="plexo-btn-3d inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-lime px-4 py-1.5 font-mono text-xs font-semibold text-ink transition-transform active:translate-y-0.5 disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>{running ? "Running..." : "Run live /mcp"}</span>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {testableTools.map((tool) => {
                const isSel = tool.name === (activeTestDef?.name ?? "list_programmes");
                return (
                  <button
                    key={tool.name}
                    type="button"
                    onClick={() => setSelectedTool(tool.name)}
                    className={`min-h-[34px] rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                      isSel
                        ? "border-lime/60 bg-lime/15 text-lime"
                        : "border-line bg-ink/80 text-muted hover:text-paper"
                    }`}
                  >
                    {tool.name}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 rounded-xl border border-line bg-ink p-3">
              <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-2 font-mono text-[10px] text-muted">
                <span>Payload: tools/call -&gt; {activeTestDef?.name}</span>
                <span className="text-lime/90">{statusLine}</span>
              </div>
              <pre className="mt-2 max-h-[240px] overflow-auto font-mono text-[11px] leading-relaxed text-paper/85">
                <code>{responseText}</code>
              </pre>
            </div>
          </PlexoBentoCard>
        </div>
      </div>
    </div>
  );
}
