"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  BookOpen,
  CheckCircle2,
  Lock,
  Play,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import {
  LIVE_MCP_TOOLS,
  MCP_TIERS,
  type McpTierId,
  type McpTierSpec,
} from "@/lib/developer-architecture";
import { ProtocolMeshCanvas } from "./p5-generative-canvas";
import {
  PortalCodeBox,
  PortalHatchBand,
  PortalReveal,
  SpotlightBentoCard,
} from "./portal-motion";

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

const PLAYGROUND_TOOLS = [
  "list_programmes",
  "search_catalog",
  "list_subjects",
  "get_exam_schedule",
  "list_articles",
  "get_site_index",
] as const;

type TraceStep = 0 | 1 | 2 | 3 | 4;

const TRACE_HOPS = [
  {
    step: 1,
    title: "Client Request",
    detail: "JSON-RPC 2.0 POST /mcp",
  },
  {
    step: 2,
    title: "Worker Gate",
    detail: "Zod validation + 60 rpm limit",
  },
  {
    step: 3,
    title: "D1 Query",
    detail: "Public columns only (zero PII)",
  },
  {
    step: 4,
    title: "Envelope",
    detail: "200 OK · destructiveHint: false",
  },
] as const;

const PROTOCOL_GUIDE = [
  {
    need: "AI Assistant / IDE Tooling",
    use: "POST /mcp",
    limit: "60 req/min/IP",
    why: "Stateful discovery + 18 deterministic schema-validated tools without scraping.",
  },
  {
    need: "Frontend / Mobile Study App",
    use: "GET /api/v1/*",
    limit: "120 req/min/IP",
    why: "CORS * open JSON endpoints with { data, meta } pagination and edge cache.",
  },
  {
    need: "LLM Reading Guides / RAG",
    use: "/articles/<slug>/index.md",
    limit: "Edge cached 300s",
    why: "Direct YAML front-matter + clean author Markdown directly from DB source.",
  },
] as const;

export function PortalMcpWorkbench() {
  const [activeTier, setActiveTier] = useState<McpTierId>("live");
  const [selectedTool, setSelectedTool] = useState<string>("list_programmes");
  const [testBadMethod, setTestBadMethod] = useState(false);
  const [running, setRunning] = useState(false);
  const [traceStep, setTraceStep] = useState<TraceStep>(0);
  const [traceError, setTraceError] = useState(false);
  const [statusLine, setStatusLine] = useState("Ready · POST /mcp");
  const [responseText, setResponseText] = useState(
    `// Select any read-only tool above and press "Execute Call" to run POST /mcp.`
  );

  // Measured sliding active indicator behind the 4 MCP tier tabs
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    ready: boolean;
  }>({ left: 0, top: 0, width: 0, height: 0, ready: false });

  const syncTabPill = useCallback(() => {
    const listEl = tabListRef.current;
    const btnEl = tabBtnRefs.current[activeTier];
    if (!listEl || !btnEl) return;
    setPillStyle({
      left: btnEl.offsetLeft,
      top: btnEl.offsetTop,
      width: btnEl.offsetWidth,
      height: btnEl.offsetHeight,
      ready: true,
    });
  }, [activeTier]);

  useEffect(() => {
    syncTabPill();
    const listEl = tabListRef.current;
    if (!listEl || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => syncTabPill());
    ro.observe(listEl);
    return () => ro.disconnect();
  }, [syncTabPill]);

  const current: McpTierSpec =
    MCP_TIERS.find((t) => t.id === activeTier) ?? MCP_TIERS[0];

  const playgroundTools = LIVE_MCP_TOOLS.filter((t) =>
    (PLAYGROUND_TOOLS as readonly string[]).includes(t.name)
  );
  const activeTestDef =
    playgroundTools.find((t) => t.name === selectedTool) ?? playgroundTools[0];

  const rpcPayload = JSON.stringify(
    testBadMethod
      ? {
          jsonrpc: "2.0",
          id: "bs-dev-err-test",
          method: "tools/call",
          params: { name: "nonexistent_tool", arguments: {} },
        }
      : {
          jsonrpc: "2.0",
          id: "bs-dev-1",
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
    setTraceError(false);
    setTraceStep(1);
    setStatusLine("1/4 Client sending POST /mcp ...");
    const started = nowMs();

    const step2Timer = window.setTimeout(() => setTraceStep(2), 90);
    const step3Timer = window.setTimeout(() => {
      if (!testBadMethod) setTraceStep(3);
    }, 180);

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
      let rpcFailed = !res.ok;
      try {
        const parsed = JSON.parse(raw) as { error?: unknown };
        if (parsed.error) rpcFailed = true;
        formatted = JSON.stringify(parsed, null, 2);
      } catch {
        // Keep raw Streamable HTTP response text
      }

      window.clearTimeout(step2Timer);
      window.clearTimeout(step3Timer);
      setTraceError(rpcFailed);
      setTraceStep(4);
      setStatusLine(`HTTP ${res.status} · ${elapsed}ms${rpcFailed ? " · JSON-RPC error handled" : ""}`);
      setResponseText(formatted.slice(0, 4200));
    } catch (err) {
      window.clearTimeout(step2Timer);
      window.clearTimeout(step3Timer);
      setTraceError(true);
      setTraceStep(2);
      setStatusLine("Network error");
      setResponseText(
        `Failed calling POST /mcp: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <>
      <section className="px-4 pb-10 pt-8 sm:px-8 sm:pb-14 sm:pt-12">
        <div className="mx-auto max-w-7xl space-y-8">
          <div className="max-w-3xl space-y-4">
            <p className="portal-mono text-xs uppercase tracking-[0.14em] text-[#ff9352]">
              BlackStudy Developers · Public Read API &amp; MCP
            </p>
            <h1 className="portal-display text-3xl font-bold uppercase leading-[1.02] text-white sm:text-5xl lg:text-[56px]">
              Query BlackStudy over <span className="text-[#f36712]">JSON or MCP.</span>
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-[#a1a1a8]">
              Read published notes, previous-year papers, syllabi, IST exam schedules, and
              Markdown tutorials through <code className="portal-mono text-white">POST /mcp</code>{" "}
              (12 live tools) or <code className="portal-mono text-white">GET /api/v1/*</code>.
              No API key needed. Writes stay behind signed-in sessions.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#playground"
                className="portal-orange-btn inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                <span>Test live /mcp</span>
                <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link
                href="/docs"
                className="portal-tap inline-flex min-h-[46px] items-center gap-2 rounded-full border border-white/15 bg-[#141418] px-5 py-2.5 text-sm font-medium text-[#ededef] hover:border-[#f36712]/60 hover:text-white"
              >
                <BookOpen className="h-4 w-4 text-[#ff8133]" aria-hidden="true" />
                <span>Reference docs</span>
              </Link>
              <Link
                href="/api-docs"
                className="portal-tap inline-flex min-h-[46px] items-center rounded-full border border-white/15 bg-[#141418] px-5 py-2.5 text-sm font-medium text-[#ededef] hover:border-white/35"
              >
                REST API v1
              </Link>
            </div>
          </div>

          <PortalReveal delayMs={40}>
            <ProtocolMeshCanvas activeTier={activeTier} onSelectTier={setActiveTier} />
          </PortalReveal>

          {/* Practical Decision Matrix: When to use which endpoint */}
          <div className="grid gap-3 sm:grid-cols-3">
            {PROTOCOL_GUIDE.map((item) => (
              <div
                key={item.use}
                className="rounded-2xl border border-white/10 bg-[#0e0e10] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="portal-mono text-[11px] font-semibold text-[#ff9352]">
                    {item.use}
                  </span>
                  <span className="portal-mono text-[10px] text-[#73737c]">{item.limit}</span>
                </div>
                <p className="text-sm font-medium text-white">{item.need}</p>
                <p className="text-xs leading-relaxed text-[#a1a1a8]">{item.why}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <PortalHatchBand label="01 · MCP Servers & Live Request Tracer" badge="1 Live + 3 Scoped Planes" />

      <section id="mcp-tiers" className="px-4 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-4xl">
              <span className="text-[#f36712]">Catalog /mcp</span> vs planned write planes
            </h2>
            <p className="text-sm leading-relaxed text-[#a1a1a8]">
              Public read tools sit at <code className="portal-mono text-white">POST /mcp</code>.
              Authoring tools (<code className="portal-mono text-white">Creator MCP</code>) and
              moderation tools (<code className="portal-mono text-white">Admin MCP</code>) stay
              isolated by session boundary.
            </p>
          </div>

          {/* Measured Sliding Tab Container (works cleanly at both 390px and desktop) */}
          <div
            ref={tabListRef}
            role="tablist"
            aria-label="MCP Server Tiers"
            className="relative grid gap-2 rounded-2xl border border-white/10 bg-[#0e0e10] p-2 sm:grid-cols-2 lg:grid-cols-4"
          >
            {pillStyle.ready ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute rounded-xl border border-[#f36712]/65 bg-[#f36712]/14 transition-[transform,width,height] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                style={{
                  width: `${pillStyle.width}px`,
                  height: `${pillStyle.height}px`,
                  transform: `translate3d(${pillStyle.left}px, ${pillStyle.top}px, 0)`,
                }}
              />
            ) : null}

            {MCP_TIERS.map((tier) => {
              const selected = tier.id === current.id;
              const isRestricted = tier.id === "admin";
              return (
                <button
                  key={tier.id}
                  ref={(el) => {
                    tabBtnRefs.current[tier.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTier(tier.id)}
                  className={`portal-tap relative z-10 flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left ${
                    selected
                      ? "border-transparent text-white"
                      : "border-transparent bg-transparent text-[#a1a1a8] hover:text-white"
                  }`}
                >
                  <span className="truncate text-sm font-medium">{tier.name}</span>
                  <span
                    className={`portal-mono shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      tier.status === "LIVE NOW"
                        ? "bg-[#f36712] text-white"
                        : isRestricted
                          ? "border border-amber-400/45 bg-amber-500/15 text-amber-200"
                          : "border border-white/15 bg-black/50 text-[#a1a1a8]"
                    }`}
                  >
                    {tier.status}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Keyed spec card animates gently (200ms) on tier switch */}
            <div key={current.id} className="portal-panel-swap lg:col-span-7">
              <SpotlightBentoCard
                accent={current.id === "admin" ? "amber" : "orange"}
                className="h-full p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="portal-mono inline-flex items-center gap-2 rounded-full border border-white/12 bg-black/60 px-3 py-1 text-[11px] uppercase tracking-[0.1em] text-[#ff9352]">
                    {current.id === "admin" ? (
                      <Lock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    ) : (
                      <Terminal className="h-3.5 w-3.5 text-[#f36712]" aria-hidden="true" />
                    )}
                    {current.badge}
                  </span>
                  <span className="portal-mono text-xs text-[#a1a1a8]">{current.endpoint}</span>
                </div>

                <h3 className="portal-display mt-4 text-2xl font-bold uppercase text-white">
                  {current.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#c6c6ce]">{current.summary}</p>

                <dl className="mt-5 grid gap-3 rounded-xl border border-white/10 bg-[#0a0a0b] p-4 sm:grid-cols-3">
                  <div>
                    <dt className="portal-mono text-[10px] uppercase tracking-wider text-[#73737c]">
                      Access
                    </dt>
                    <dd className="mt-1 text-xs font-medium text-white">{current.access}</dd>
                  </div>
                  <div>
                    <dt className="portal-mono text-[10px] uppercase tracking-wider text-[#73737c]">
                      Auth
                    </dt>
                    <dd className="mt-1 text-xs font-medium text-white">{current.auth}</dd>
                  </div>
                  <div>
                    <dt className="portal-mono text-[10px] uppercase tracking-wider text-[#73737c]">
                      Rate Limit
                    </dt>
                    <dd className="mt-1 text-xs font-medium text-white">{current.rateLimit}</dd>
                  </div>
                </dl>

                <div className="mt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="portal-mono text-[11px] uppercase tracking-wider text-[#a1a1a8]">
                      {current.id === "live" ? "Tool Preview (12 total)" : "Planned Tool Scope"}
                    </span>
                    <Link
                      href="/docs#live-mcp"
                      className="portal-mono text-xs text-[#ff9352] hover:underline"
                    >
                      See all 18 tools in /docs -&gt;
                    </Link>
                  </div>
                  <ul className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                    {current.tools.map((tool) => (
                      <li
                        key={tool.name}
                        className="rounded-xl border border-white/[0.08] bg-[#17171a] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <code className="portal-mono text-xs font-semibold text-white">
                            {tool.name}
                          </code>
                          <span className="portal-mono rounded bg-black/50 px-1.5 py-0.5 text-[10px] text-[#ff9352]">
                            {tool.scope}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#a1a1a8]">
                          {tool.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#141417] p-4">
                  <div className="portal-mono flex items-center gap-2 text-[11px] uppercase tracking-wider text-white">
                    <ShieldCheck className="h-4 w-4 text-[#f36712]" aria-hidden="true" />
                    <span>Guarantees</span>
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs text-[#c6c6ce]">
                    {current.guarantees.map((g) => (
                      <li key={g} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#f36712]" />
                        <span>{g}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </SpotlightBentoCard>
            </div>

            <div id="playground" className="flex flex-col gap-5 lg:col-span-5">
              <PortalCodeBox
                label={
                  current.id === "admin"
                    ? "Admin Boundary Note"
                    : `${current.name} Config`
                }
                code={current.configSnippet}
                language={current.id === "admin" ? "note" : "json"}
              />

              <SpotlightBentoCard className="flex-1 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="portal-mono text-xs uppercase tracking-wider text-[#ff9352]">
                      Live Request Tracer &amp; Runner
                    </p>
                    <p className="mt-0.5 text-xs text-[#a1a1a8]">
                      Traces <code className="portal-mono text-white">POST /mcp</code> hop by hop
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={runLiveTool}
                    disabled={running}
                    className="portal-orange-btn inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold disabled:opacity-60"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>{running ? "Tracing..." : "Execute Call"}</span>
                  </button>
                </div>

                {/* Live 4-Stage Hop Trace Animation tied directly to network request */}
                <ol
                  aria-label="Request execution stages"
                  className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"
                >
                  {TRACE_HOPS.map((hop) => {
                    const reached = traceStep >= hop.step;
                    const failedHere = traceError && traceStep === hop.step;
                    return (
                      <li
                        key={hop.step}
                        className={`rounded-xl border p-2.5 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          failedHere
                            ? "border-amber-400/60 bg-amber-500/12"
                            : reached
                              ? "border-[#f36712]/65 bg-[#f36712]/12"
                              : "border-white/[0.08] bg-[#0a0a0b]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`portal-mono text-[10px] font-bold ${
                              failedHere
                                ? "text-amber-300"
                                : reached
                                  ? "text-[#ff9352]"
                                  : "text-[#73737c]"
                            }`}
                          >
                            0{hop.step}
                          </span>
                          <CheckCircle2
                            className={`h-3 w-3 transition-opacity duration-200 ${
                              reached ? "opacity-100 text-[#ff9352]" : "opacity-20 text-[#73737c]"
                            }`}
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-1 text-xs font-medium text-white">{hop.title}</p>
                        <p className="text-[10px] leading-tight text-[#a1a1a8]">{hop.detail}</p>
                      </li>
                    );
                  })}
                </ol>

                {/* Tool + error-path toggle */}
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {playgroundTools.map((tool) => {
                    const isSel = !testBadMethod && tool.name === (activeTestDef?.name ?? "list_programmes");
                    return (
                      <button
                        key={tool.name}
                        type="button"
                        onClick={() => {
                          setTestBadMethod(false);
                          setSelectedTool(tool.name);
                        }}
                        className={`portal-tap portal-mono min-h-[36px] rounded-lg border px-2.5 py-1 text-[11px] ${
                          isSel
                            ? "border-[#f36712]/70 bg-[#f36712]/18 text-[#ff9352]"
                            : "border-white/10 bg-[#0a0a0b] text-[#a1a1a8] hover:text-white"
                        }`}
                      >
                        {tool.name}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setTestBadMethod(true)}
                    className={`portal-tap portal-mono min-h-[36px] rounded-lg border px-2.5 py-1 text-[11px] ${
                      testBadMethod
                        ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                        : "border-white/10 bg-[#0a0a0b] text-[#73737c] hover:text-white"
                    }`}
                  >
                    test error (-32601)
                  </button>
                </div>

                <div className="mt-3.5 rounded-xl border border-white/10 bg-[#0a0a0b] p-3">
                  <div className="portal-mono flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2 text-[11px] text-[#73737c]">
                    <span>{testBadMethod ? "nonexistent_tool" : activeTestDef?.name}</span>
                    <span className="text-[#ff9352]">{statusLine}</span>
                  </div>
                  <pre className="portal-mono mt-2.5 max-h-[210px] overflow-auto text-[11px] leading-relaxed text-[#d7d7de]">
                    <code>{responseText}</code>
                  </pre>
                </div>
              </SpotlightBentoCard>
            </div>
          </div>
        </div>
      </section>

      <PortalHatchBand label="02 · Five-Stage Agent Pipeline" badge="/robots.txt -> /mcp" />
    </>
  );
}
