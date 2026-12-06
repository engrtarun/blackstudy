"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownRight, BookOpenText, Terminal } from "lucide-react";
import type { McpTierId } from "@/lib/developer-architecture";
import { AgentFlowCanvas } from "./agent-flow-canvas";
import { McpArchitectureShowcase } from "./mcp-architecture-showcase";
import { HatchBand, PlexoReveal } from "./plexo-motion";

export function DeveloperInteractiveWorkbench() {
  const [activeTier, setActiveTier] = useState<McpTierId>("live");

  function handleCanvasTierSelect(tier: McpTierId) {
    setActiveTier(tier);
  }

  return (
    <>
      {/* Hero inspired by Plexo spatial bento & display rhythm in BlackStudy obsidian + lime */}
      <section className="relative overflow-hidden border-b border-line px-4 pb-12 pt-8 sm:px-8 sm:pb-16 sm:pt-12">
        {/* Subtle 40px bento grid backdrop matching Plexo spatial rhythm */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(42,43,40,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(42,43,40,0.45) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            maskImage: "radial-gradient(ellipse at center top, black 35%, transparent 82%)",
          }}
        />

        <div className="relative mx-auto max-w-6xl space-y-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-lime/35 bg-lime/10 px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-lime">
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>BlackStudy · Developer &amp; Agent Surface</span>
            </span>

            <h1 className="mt-5 font-serif text-4xl uppercase tracking-[-0.025em] text-paper sm:text-6xl sm:leading-[0.98]">
              Study data made <span className="text-lime">agent-native.</span>
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
              Connect IDEs, coding agents, and student tools directly to BlackStudy&apos;s
              stateless <code className="text-paper">POST /mcp</code> endpoint, OpenAPI 3.1 REST
              routes, Markdown feeds, and scoped multi-tier MCP architecture.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <a
                href="#mcp-tiers"
                className="plexo-btn-3d inline-flex min-h-[44px] items-center gap-2 rounded-full bg-lime px-6 py-2.5 text-sm font-semibold text-ink transition-transform hover:brightness-105"
              >
                <span>Test live /mcp</span>
                <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
              </a>

              <Link
                href="/docs"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-card/85 px-5 py-2.5 text-sm font-medium text-paper transition-colors hover:border-lime/50 hover:text-lime"
              >
                <BookOpenText className="h-4 w-4" aria-hidden="true" />
                <span>Read /docs reference</span>
              </Link>
            </div>
          </div>

          <PlexoReveal delayMs={80}>
            <AgentFlowCanvas activeTier={activeTier} onSelectTier={handleCanvasTierSelect} />
          </PlexoReveal>
        </div>
      </section>

      <HatchBand label="02 · Three-Tier MCP Architecture" badge="Live /mcp + Scoped Roadmap" />

      <section id="mcp-tiers" className="px-4 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-6xl space-y-6">
          <PlexoReveal>
            <div className="max-w-2xl space-y-2">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-lime">
                Privilege Separation by Design
              </p>
              <h2 className="font-serif text-3xl text-paper sm:text-4xl">
                One live public catalog MCP. Three clearly bounded next planes.
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                BlackStudy keeps read-only academic discovery public and zero-auth on{" "}
                <code className="text-paper">POST /mcp</code>, while planned write and operator
                capabilities sit behind strict user OAuth PKCE or isolated operator boundaries.
              </p>
            </div>
          </PlexoReveal>

          <McpArchitectureShowcase activeTier={activeTier} onTierChange={setActiveTier} />
        </div>
      </section>
    </>
  );
}
