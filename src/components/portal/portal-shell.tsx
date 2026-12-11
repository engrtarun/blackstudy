"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUp, Menu, Terminal, X } from "lucide-react";
import { FooterDockWordmark } from "@/components/footer-dock-wordmark";
import { PortalScrollProgress } from "./portal-motion";

export type PortalRouteId = "developer" | "docs" | "api-docs";

interface PortalShellProps {
  activeRoute: PortalRouteId;
  children: ReactNode;
}

const PORTAL_NAV: { href: string; label: string; id: PortalRouteId | "playground" }[] = [
  { href: "/developer", label: "Overview", id: "developer" },
  { href: "/docs", label: "Reference", id: "docs" },
  { href: "/api-docs", label: "REST API", id: "api-docs" },
  { href: "/developer#playground", label: "MCP Tester", id: "playground" },
];

const ROUTE_BADGE: Record<PortalRouteId, string> = {
  developer: "Developers",
  docs: "Reference",
  "api-docs": "API v1",
};

/**
 * Dedicated technical portal layout for /developer, /docs, and /api-docs.
 * Keeps the BlackStudy name and core purpose while isolating navigation,
 * dark-carbon + orange palette, and Archivo/Geist/JetBrains Mono typography from
 * the student reading room.
 */
export function PortalShell({ activeRoute, children }: PortalShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div id="portal-top" className="portal-universe min-h-dvh flex flex-col bg-[#0a0a0b] text-[#ededef]">
      <PortalScrollProgress />

      <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#0a0a0b]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link
            href="/developer"
            className="flex min-w-0 items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f36712]"
          >
            <span className="flex items-center gap-2 truncate">
              <span className="portal-display text-base font-bold tracking-tight text-white sm:text-lg">
                BlackStudy
              </span>
              <span className="portal-mono rounded-full border border-[#f36712]/40 bg-[#f36712]/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#ff9352]">
                {ROUTE_BADGE[activeRoute]}
              </span>
            </span>
          </Link>

          <nav aria-label="Developer Portal Navigation" className="hidden items-center gap-1 md:flex">
            {PORTAL_NAV.map((item) => {
              const isCurrent = item.id === activeRoute;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors duration-150 ${
                    isCurrent
                      ? "bg-[#f36712]/14 text-[#ff9352]"
                      : "text-[#a1a1a8] hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  {item.label}
                  {isCurrent ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3.5 -bottom-[17px] h-[2px] rounded-full bg-[#f36712]"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="/mcp"
              className="portal-mono hidden items-center gap-2 rounded-full border border-white/12 bg-[#141417] px-3 py-1.5 text-[11px] text-[#c6c6ce] transition-colors hover:border-[#f36712]/60 hover:text-white lg:inline-flex"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#f36712]" aria-hidden="true" />
              <span>/mcp</span>
            </a>

            <Link
              href="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/14 bg-[#141417] px-3.5 py-1.5 text-xs font-medium text-[#ededef] transition-colors hover:border-[#f36712]/60 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#f36712]" aria-hidden="true" />
              <span>Library</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/14 bg-[#141417] text-[#ededef] md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <nav
            aria-label="Mobile Developer Portal Navigation"
            className="portal-drawer-in border-t border-white/[0.08] bg-[#0e0e10] px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {PORTAL_NAV.map((item) => {
                const isCurrent = item.id === activeRoute;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`portal-tap min-h-[44px] flex items-center rounded-xl px-4 py-2.5 text-sm font-medium ${
                      isCurrent
                        ? "border border-[#f36712]/40 bg-[#f36712]/12 text-[#ff9352]"
                        : "text-[#ededef] hover:bg-white/[0.05]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        ) : null}
      </header>

      <div className="border-b border-white/[0.08] bg-[#0e0e10]">
        <p className="portal-mono mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-[11px] leading-relaxed text-[#a1a1a8] sm:px-8">
          <span className="text-[#ededef]">Updated 11 December 2026</span>
          <span aria-hidden="true">·</span>
          <span>Reading is open. No API key for GET /api/v1 or POST /mcp.</span>
          <span aria-hidden="true">·</span>
          <span>Writes need a signed-in session.</span>
          <span aria-hidden="true">·</span>
          <span>
            Counts here come from the live code: 18 MCP tools, 16 REST v1 routes, 20 D1 tables.
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Base URL <code className="text-[#ededef]">blackstudy.pages.dev</code> · MCP{" "}
            <code className="text-[#ededef]">POST /mcp</code> · Spec{" "}
            <a href="/openapi.json" className="underline hover:text-[#ff9352]">
              /openapi.json
            </a>{" "}
            · Agent index{" "}
            <a href="/llms.txt" className="underline hover:text-[#ff9352]">
              /llms.txt
            </a>
          </span>
        </p>
      </div>

      <main className="flex-1 min-w-0">{children}</main>

      <footer className="mt-16 overflow-hidden border-t border-white/[0.09] bg-[#09090b]">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-12 sm:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[#f36712]" aria-hidden="true" />
                <span className="portal-display text-sm font-bold tracking-tight text-white">
                  BlackStudy Developers
                </span>
              </div>
              <p className="text-sm leading-relaxed text-[#a1a1a8]">
                Documentation, read-only REST endpoints, and Streamable HTTP MCP servers for
                BlackStudy&apos;s open student catalog.
              </p>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="portal-mono text-xs uppercase tracking-[0.12em] text-[#73737c]">
                Portals
              </p>
              <ul className="space-y-2 text-[#a1a1a8]">
                <li>
                  <Link href="/developer" className="hover:text-[#ff9352]">
                    Developer Overview
                  </Link>
                </li>
                <li>
                  <Link href="/docs" className="hover:text-[#ff9352]">
                    MDN Reference Manual
                  </Link>
                </li>
                <li>
                  <Link href="/api-docs" className="hover:text-[#ff9352]">
                    REST API v1 &amp; Tester
                  </Link>
                </li>
                <li>
                  <Link href="/developer#skills-plugins" className="hover:text-[#ff9352]">
                    Agent Skills &amp; MCP Config
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="portal-mono text-xs uppercase tracking-[0.12em] text-[#73737c]">
                Reference Sections
              </p>
              <ul className="space-y-2 text-[#a1a1a8]">
                <li>
                  <Link href="/docs#d1-schema" className="hover:text-[#ff9352]">
                    D1 Schema (20 Tables)
                  </Link>
                </li>
                <li>
                  <Link href="/docs#web-routes" className="hover:text-[#ff9352]">
                    Web Routes Map
                  </Link>
                </li>
                <li>
                  <Link href="/docs#live-mcp" className="hover:text-[#ff9352]">
                    18 Live POST /mcp Tools
                  </Link>
                </li>
                <li>
                  <Link href="/docs#security-seo" className="hover:text-[#ff9352]">
                    Security &amp; Crawler Rules
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5 text-sm">
              <p className="portal-mono text-xs uppercase tracking-[0.12em] text-[#73737c]">
                Machine Files
              </p>
              <ul className="portal-mono space-y-2 text-xs text-[#a1a1a8]">
                <li>
                  <a href="/llms.txt" className="hover:text-[#ff9352]">
                    /llms.txt
                  </a>
                </li>
                <li>
                  <a href="/openapi.json" className="hover:text-[#ff9352]">
                    /openapi.json
                  </a>
                </li>
                <li>
                  <Link href="/api/v1/skills" prefetch={false} className="hover:text-[#ff9352]">
                    /api/v1/skills
                  </Link>
                </li>
                <li>
                  <Link href="/" className="text-[#ededef] hover:text-[#ff9352]">
                    &lt;- Return to BlackStudy Library
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-6 text-xs text-[#73737c]">
            <span className="portal-mono">BlackStudy · Cloudflare Workers + D1 SQLite</span>
            <a
              href="#portal-top"
              className="portal-mono inline-flex min-h-[40px] items-center gap-1.5 text-[#a1a1a8] hover:text-[#ff9352]"
            >
              <span>Back to Top</span>
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[1248px]" style={{ containerType: "inline-size" }}>
          <FooterDockWordmark />
        </div>
      </footer>
    </div>
  );
}
