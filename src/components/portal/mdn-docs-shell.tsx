"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpenText,
  ChevronRight,
  Database,
  FileCode2,
  Globe,
  Info,
  Lock,
  Search,
  ShieldCheck,
  Terminal,
  X,
} from "lucide-react";
import {
  AGENTIC_WORKFLOW_STAGES,
  DEV_FAQS,
  LIVE_MCP_TOOLS,
  MCP_TIERS,
  WORKSPACE_SKILLS,
} from "@/lib/developer-architecture";
import {
  D1_SCHEMA_GROUPS,
  INTERNAL_API_ROUTES,
  MDN_SIDEBAR_GROUPS,
  SECURITY_LAYERS,
  WEB_ROUTES_SPEC,
} from "@/lib/docs-reference-data";
import { CRAWLER_REGISTRY } from "@/lib/seo/site";
import { MdnDomainInspector } from "./mdn-domain-inspector";
import { PortalCodeBox } from "./portal-motion";

const REST_V1_ENDPOINTS = [
  { path: "/api/v1", params: "—", desc: "Discovery index linking every v1 endpoint and feed" },
  { path: "/api/v1/programmes", params: "—", desc: "Indexed programmes with subject and resource counts" },
  { path: "/api/v1/universities", params: "—", desc: "Universities and boards with semester coverage" },
  { path: "/api/v1/subjects", params: "programme, university, semester, q, page, cursor, pageSize", desc: "Filterable published subjects" },
  { path: "/api/v1/subjects/{slug}", params: "slug", desc: "Single subject with resources, solved questions, and verified syllabus units" },
  { path: "/api/v1/resources", params: "kind, subject, programme, university, academicYear, unit, q, sort, page, cursor", desc: "Notes, papers, videos, and links" },
  { path: "/api/v1/resources/{slug}", params: "slug", desc: "Single resource with provenance, solutions, reviews, and linkStatus" },
  { path: "/api/v1/papers", params: "subject, programme, university, examYear, page, cursor", desc: "Previous-year question papers paired with mapped solutions" },
  { path: "/api/v1/questions", params: "subject, programme, marks, examYear, unitId, q, page, cursor", desc: "Solved exam questions with worked Markdown answers" },
  { path: "/api/v1/articles", params: "q, subject, author, sort, page, cursor", desc: "Published guides (verifiedBadge accounts weighted first)" },
  { path: "/api/v1/articles/{slug}", params: "slug", desc: "Article body, Markdown source, and approved public discussion comments" },
  { path: "/api/v1/profiles/{username}", params: "username", desc: "Public creator DP, bio, social links, articles, comments & reviews (zero PII)" },
  { path: "/api/v1/exams", params: "programme", desc: "Official IST exam sessions and scheduled papers across BCA & CBSE" },
  { path: "/api/v1/search", params: "q, programme, university, semester, subject", desc: "Structured multi-entity search across subjects, resources, articles, and creators" },
  { path: "/api/v1/skills", params: "—", desc: "Index of installable BlackStudy agent skills" },
  { path: "/api/v1/skills/{slug}", params: "slug, raw=1", desc: "Skill metadata JSON, or raw SKILL.md markdown when raw=1" },
] as const;

const CURL_QUICKSTART = `# 1. Read agent directory index
curl -fsSL https://blackstudy.pages.dev/llms.txt

# 2. Fetch article directly as YAML front-matter + Markdown
curl -fsSL https://blackstudy.pages.dev/articles/welcome/index.md

# 3. Call live Catalog MCP tool over Streamable HTTP JSON-RPC
curl -X POST https://blackstudy.pages.dev/mcp \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_catalog","arguments":{"query":"DBMS"}}}'`;

const MCP_RPC_EXAMPLE = `// Request: POST /mcp
{
  "jsonrpc": "2.0",
  "id": "example-1",
  "method": "tools/call",
  "params": {
    "name": "get_subject",
    "arguments": { "slug": "dbms" }
  }
}

// Response envelope (read-only, zero private fields)
{
  "jsonrpc": "2.0",
  "id": "example-1",
  "result": {
    "content": [{ "type": "text", "text": "{ ...subject, resources, syllabusUnits }" }],
    "isError": false
  }
}`;

const ENUMS_SPEC = [
  { field: "resources.kind", values: `"note" | "paper" | "video" | "resource"` },
  { field: "resources.status", values: `"published" | "pending" | "rejected"` },
  {
    field: "resources.verificationStatus",
    values: `"pending" | "link_verified" | "source_verified" | "academically_verified" | "needs_review" | "broken" | "archived"`,
  },
  { field: "resources.linkStatus", values: `"unknown" | "working" | "redirected" | "unavailable"` },
  { field: "users.role", values: `"member" | "trusted" | "banned"` },
  { field: "comments.targetType", values: `"article" | "review"` },
] as const;

interface SidebarTreeProps {
  sidebarQuery: string;
  onQueryChange: (value: string) => void;
  filteredSidebar: typeof MDN_SIDEBAR_GROUPS;
  activeId: string;
  onNavigate?: () => void;
}

function SidebarTree({
  sidebarQuery,
  onQueryChange,
  filteredSidebar,
  activeId,
  onNavigate,
}: SidebarTreeProps) {
  return (
    <div className="space-y-5">
      <label className="relative block">
        <span className="sr-only">Filter documentation topics</span>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#73737c]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={sidebarQuery}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Filter reference topics..."
          className="portal-mono min-h-[40px] w-full rounded-xl border border-white/10 bg-[#0e0e10] pl-9 pr-9 text-xs text-[#ededef] placeholder:text-[#73737c] focus:border-[#f36712] focus:outline-none"
        />
        {sidebarQuery ? (
          <button
            type="button"
            onClick={() => onQueryChange("")}
            aria-label="Clear filter"
            className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center text-[#73737c] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </label>

      <nav aria-label="Documentation Sections" className="space-y-5">
        {filteredSidebar.map((group) => (
          <div key={group.group} className="space-y-1.5">
            <p className="portal-mono px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#73737c]">
              {group.group}
            </p>
            <ul className="space-y-0.5 border-l border-white/10 pl-2">
              {group.items.map((item) => {
                const isActive = activeId === item.id;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={onNavigate}
                      className={`flex min-h-[36px] items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                        isActive
                          ? "border-l-2 border-[#f36712] bg-[#f36712]/12 font-semibold text-[#ff9352]"
                          : "text-[#a1a1a8] hover:bg-white/[0.04] hover:text-white"
                      }`}
                    >
                      <span className="truncate">{item.title}</span>
                      {item.badge ? (
                        <span className="portal-mono shrink-0 rounded bg-[#1c1c21] px-1.5 py-0.5 text-[9px] uppercase text-[#ff9352]">
                          {item.badge}
                        </span>
                      ) : null}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

export function MdnDocsShell() {
  const [sidebarQuery, setSidebarQuery] = useState("");
  const [toolQuery, setToolQuery] = useState("");
  const [activeId, setActiveId] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const tocListRef = useRef<HTMLUListElement>(null);
  const tocLinkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [tocBar, setTocBar] = useState({ top: 0, height: 0, ready: false });

  const syncTocBar = useCallback((targetId: string) => {
    const linkEl = tocLinkRefs.current[targetId];
    const listEl = tocListRef.current;
    if (!linkEl || !listEl) return;
    setTocBar({
      top: linkEl.offsetTop,
      height: linkEl.offsetHeight,
      ready: true,
    });
  }, []);

  useEffect(() => {
    syncTocBar(activeId);
  }, [activeId, syncTocBar]);

  useEffect(() => {
    const ids = MDN_SIDEBAR_GROUPS.flatMap((g) => g.items.map((i) => i.id));
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0 || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: "-90px 0px -65% 0px", threshold: 0 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const filteredSidebar = useMemo(() => {
    const q = sidebarQuery.trim().toLowerCase();
    if (!q) return MDN_SIDEBAR_GROUPS;
    return MDN_SIDEBAR_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.title.toLowerCase().includes(q) || group.group.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [sidebarQuery]);

  const filteredMcpTools = useMemo(() => {
    const q = toolQuery.trim().toLowerCase();
    if (!q) return LIVE_MCP_TOOLS;
    return LIVE_MCP_TOOLS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        JSON.stringify(t.sampleArgs).toLowerCase().includes(q)
    );
  }, [toolQuery]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8">
      {/* Mobile MDN Drawer Control */}
      <div className="mb-6 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileMenuOpen((o) => !o)}
          aria-expanded={mobileMenuOpen}
          className="flex min-h-[46px] w-full items-center justify-between rounded-xl border border-white/14 bg-[#0e0e10] px-4 py-2.5 text-sm font-medium text-white"
        >
          <span className="flex items-center gap-2">
            <BookOpenText className="h-4 w-4 text-[#f36712]" aria-hidden="true" />
            <span>Reference Contents</span>
          </span>
          <span className="portal-mono text-xs text-[#ff9352]">
            {mobileMenuOpen ? "Close" : "All 17 Sections"}
          </span>
        </button>

        {mobileMenuOpen ? (
          <div className="portal-drawer-in mt-2.5 rounded-xl border border-white/12 bg-[#0e0e10] p-4">
            <SidebarTree
              sidebarQuery={sidebarQuery}
              onQueryChange={setSidebarQuery}
              filteredSidebar={filteredSidebar}
              activeId={activeId}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-10 lg:flex-row">
        {/* LEFT MDN SIDEBAR (Desktop) */}
        <aside className="hidden w-[264px] shrink-0 lg:block">
          <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto pr-2">
            <SidebarTree
              sidebarQuery={sidebarQuery}
              onQueryChange={setSidebarQuery}
              filteredSidebar={filteredSidebar}
              activeId={activeId}
            />
          </div>
        </aside>

        {/* CENTER MDN REFERENCE MANUAL */}
        <article className="min-w-0 flex-1 space-y-12 pb-12">
          <header id="overview" className="scroll-mt-24 space-y-5 border-b border-white/10 pb-8">
            <nav
              aria-label="Reference Breadcrumb"
              className="portal-mono flex flex-wrap items-center gap-1.5 text-xs text-[#a1a1a8]"
            >
              <Link href="/developer" className="hover:text-[#ff9352]">
                Developers
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-[#73737c]" />
              <span>References</span>
              <ChevronRight className="h-3.5 w-3.5 text-[#73737c]" />
              <span className="text-[#ff9352]">BlackStudy Manual</span>
            </nav>

            <h1 className="portal-display text-3xl font-bold uppercase tracking-tight text-white sm:text-5xl">
              BlackStudy <span className="text-[#f36712]">Reference Manual</span>
            </h1>

            <p className="max-w-3xl text-base leading-relaxed text-[#c6c6ce]">
              Complete technical documentation for every BlackStudy page route, D1 SQLite table,
              public REST endpoint, Streamable HTTP MCP tool, verification state, comment threading
              rule, and server-side security boundary.
            </p>

            {/* Baseline compatibility card */}
            <div className="rounded-2xl border border-white/12 bg-[#0e0e10] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                <span className="portal-mono inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#ff9352]">
                  <span className="h-2 w-2 rounded-full bg-[#f36712]" />
                  Platform Architecture · Cloudflare Workers + D1
                </span>
                <span className="portal-mono text-[11px] text-[#73737c]">Updated Dec 2026</span>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <dt className="portal-mono text-[10px] uppercase tracking-wider text-[#73737c]">
                    Framework
                  </dt>
                  <dd className="mt-0.5 text-xs font-medium text-white">Next.js 16 + OpenNext</dd>
                </div>
                <div>
                  <dt className="portal-mono text-[10px] uppercase tracking-wider text-[#73737c]">
                    Database
                  </dt>
                  <dd className="mt-0.5 text-xs font-medium text-white">D1 SQLite (20 tables)</dd>
                </div>
                <div>
                  <dt className="portal-mono text-[10px] uppercase tracking-wider text-[#73737c]">
                    MCP Server
                  </dt>
                  <dd className="mt-0.5 text-xs font-medium text-[#ff9352]">
                    POST /mcp (18 tools)
                  </dd>
                </div>
                <div>
                  <dt className="portal-mono text-[10px] uppercase tracking-wider text-[#73737c]">
                    Access Rule
                  </dt>
                  <dd className="mt-0.5 text-xs font-medium text-white">Open Read · Auth Write</dd>
                </div>
              </dl>
            </div>
          </header>

          {/* 1. QUICKSTARTS */}
          <section id="quickstarts" className="scroll-mt-24 space-y-5">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
              Quickstarts: Students vs Agents
            </h2>
            <p className="text-sm leading-relaxed text-[#a1a1a8]">
              Public reading routes work without an account or API key. Authenticated features
              (publishing articles, uploading images, posting reviews, replying to threads) require
              an active <code className="portal-mono text-white">bs_user</code> session cookie.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#0e0e10] p-4 sm:p-5">
                <p className="portal-mono text-xs uppercase tracking-wider text-[#ff9352]">
                  For Students &amp; Contributors
                </p>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#c6c6ce]">
                  <li>
                    • Notes, papers, syllabi, IST exam schedules, and community articles load cleanly
                    without signup.
                  </li>
                  <li>
                    • Saving resources or articles stores into browser{" "}
                    <code className="portal-mono text-white">localStorage</code> (
                    <code className="portal-mono text-white">blackstudy.bookmarks.v1</code>) and
                    shows inside <code className="portal-mono text-white">/bookmarks</code>.
                  </li>
                  <li>
                    • Posting reviews, thread replies, or tutorials uses Google OAuth or email/password
                    on <code className="portal-mono text-white">/login</code>.
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl border border-[#f36712]/35 bg-[#12100f] p-4 sm:p-5">
                <p className="portal-mono text-xs uppercase tracking-wider text-[#ff9352]">
                  For Developers &amp; AI Agents
                </p>
                <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#c6c6ce]">
                  <li>
                    • Read <a href="/llms.txt" className="portal-mono text-white underline">/llms.txt</a>{" "}
                    and <a href="/openapi.json" className="portal-mono text-white underline">/openapi.json</a>{" "}
                    first for complete site discovery.
                  </li>
                  <li>
                    • Install the external skill:{" "}
                    <Link
                      href="/api/v1/skills/blackstudy-catalog?raw=1"
                      prefetch={false}
                      className="portal-mono text-[#ff9352] underline"
                    >
                      /api/v1/skills/blackstudy-catalog?raw=1
                    </Link>
                    .
                  </li>
                  <li>
                    • Fetch clean article Markdown via{" "}
                    <code className="portal-mono text-white">/articles/&lt;slug&gt;/index.md</code>{" "}
                    instead of parsing HTML.
                  </li>
                </ul>
              </div>
            </div>

            <PortalCodeBox label="Bootstrap Commands (cURL)" code={CURL_QUICKSTART} language="bash" />

            <MdnDomainInspector />
          </section>

          {/* 2. D1 SCHEMA */}
          <section id="d1-schema" className="scroll-mt-24 space-y-5 border-t border-white/10 pt-10">
            <div className="flex items-center gap-2.5">
              <Database className="h-5 w-5 text-[#f36712]" aria-hidden="true" />
              <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
                D1 Database Schema (20 Tables)
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-[#a1a1a8]">
              Declared in <code className="portal-mono text-white">src/db/schema.ts</code> with
              Drizzle ORM on Cloudflare D1 SQLite. All public serializers select explicit safe
              columns so sensitive user credentials never cross into public JSON responses.
            </p>

            <div className="space-y-5">
              {D1_SCHEMA_GROUPS.map((grp) => (
                <div
                  key={grp.domain}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e10]"
                >
                  <div className="border-b border-white/[0.08] bg-[#151518] px-4 py-2.5">
                    <h3 className="portal-mono text-xs font-semibold uppercase tracking-wider text-[#ff9352]">
                      {grp.domain} ({grp.tables.length})
                    </h3>
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {grp.tables.map((t) => (
                      <div
                        key={t.name}
                        className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[200px_1fr] sm:items-center sm:gap-3"
                      >
                        <code className="portal-mono text-xs font-semibold text-white">
                          {t.name}
                        </code>
                        <span className="text-xs leading-relaxed text-[#a1a1a8] sm:text-sm">
                          {t.role}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 3. PROVENANCE & ENUMS */}
          <section id="provenance" className="scroll-mt-24 space-y-5 border-t border-white/10 pt-10">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
              Provenance, Link Status &amp; Enums
            </h2>
            <p className="text-sm leading-relaxed text-[#a1a1a8]">
              Resources store attribution (<code className="portal-mono text-white">sourcePublisher</code>,{" "}
              <code className="portal-mono text-white">sourceAuthor</code>,{" "}
              <code className="portal-mono text-white">licence</code>), URL reachability (
              <code className="portal-mono text-white">linkStatus</code>), and human academic checks (
              <code className="portal-mono text-white">verificationStatus</code>) separately. A live
              HTTP 200 URL never implies syllabus accuracy.
            </p>

            <div className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e10]">
              {ENUMS_SPEC.map((e) => (
                <div key={e.field} className="space-y-1 px-4 py-3 sm:flex sm:items-center sm:gap-4 sm:space-y-0">
                  <code className="portal-mono block w-52 shrink-0 text-xs font-semibold text-[#ff9352]">
                    {e.field}
                  </code>
                  <code className="portal-mono block break-words text-xs text-[#d7d7de]">
                    {e.values}
                  </code>
                </div>
              ))}
            </div>

            <div className="rounded-xl border-l-4 border-[#f36712] bg-[#14110f] p-4 text-xs leading-relaxed text-[#d7d7de]">
              <strong className="portal-mono flex items-center gap-1.5 text-[#ff9352]">
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                NOTE ON SYLLABUS &amp; SITEMAP EXCLUSIONS:
              </strong>
              <p className="mt-1.5">
                Missing syllabi or unverified dates return empty arrays rather than approximations.
                Items marked <code className="portal-mono text-white">broken</code> or{" "}
                <code className="portal-mono text-white">archived</code> are automatically omitted from{" "}
                <code className="portal-mono text-white">/sitemap.xml</code>.
              </p>
            </div>
          </section>

          {/* 4. WEB ROUTES (Responsive Cards on Mobile + Table on Desktop) */}
          <section id="web-routes" className="scroll-mt-24 space-y-5 border-t border-white/10 pt-10">
            <div className="flex items-center gap-2.5">
              <Globe className="h-5 w-5 text-[#f36712]" aria-hidden="true" />
              <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
                Application Web Routes
              </h2>
            </div>

            {/* Mobile stacked cards */}
            <div className="space-y-2.5 md:hidden">
              {WEB_ROUTES_SPEC.map((r) => (
                <div
                  key={r.route}
                  className="space-y-2 rounded-xl border border-white/10 bg-[#0e0e10] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <code className="portal-mono text-xs font-semibold text-white">{r.route}</code>
                    <span className="portal-mono rounded-full border border-white/15 bg-black/50 px-2 py-0.5 text-[10px] text-[#ff9352]">
                      {r.access}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#a1a1a8]">{r.summary}</p>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e10] md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="portal-mono border-b border-white/10 bg-[#151518] text-[10px] uppercase tracking-wider text-[#a1a1a8]">
                    <th className="px-4 py-3">Route</th>
                    <th className="px-4 py-3">Access</th>
                    <th className="px-4 py-3">Area</th>
                    <th className="px-4 py-3">Behavior</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {WEB_ROUTES_SPEC.map((r) => (
                    <tr key={r.route} className="align-top hover:bg-white/[0.02]">
                      <td className="portal-mono px-4 py-3 font-semibold text-white">{r.route}</td>
                      <td className="portal-mono px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] ${
                            r.access.includes("Operator")
                              ? "border border-amber-400/40 bg-amber-500/15 text-amber-200"
                              : r.access.includes("Session") || r.access.includes("Auth")
                                ? "border border-[#f36712]/40 bg-[#f36712]/12 text-[#ff9352]"
                                : "border border-white/12 bg-black/50 text-[#c6c6ce]"
                          }`}
                        >
                          {r.access}
                        </span>
                      </td>
                      <td className="portal-mono px-4 py-3 text-[#73737c]">{r.section}</td>
                      <td className="px-4 py-3 text-[#a1a1a8]">{r.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 5. ERROR BOUNDARY */}
          <section id="error-boundary" className="scroll-mt-24 space-y-4 border-t border-white/10 pt-10">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
              Error &amp; 404 Robot Boundary
            </h2>
            <p className="text-sm leading-relaxed text-[#a1a1a8]">
              Missing URLs and unhandled boundary faults render{" "}
              <code className="portal-mono text-white">ErrorRobotScreen</code> (
              <code className="portal-mono text-white">src/components/error-robot-scene.tsx</code>)
              across <code className="portal-mono text-white">(site)/error.tsx</code>,{" "}
              <code className="portal-mono text-white">(site)/not-found.tsx</code>, and{" "}
              <code className="portal-mono text-white">app/not-found.tsx</code>.
            </p>
            <ul className="grid gap-3 text-xs leading-relaxed text-[#c6c6ce] sm:grid-cols-2">
              <li className="rounded-xl border border-white/10 bg-[#0e0e10] p-4">
                <strong className="text-white">Full-Screen Chrome Suppression:</strong> Renders{" "}
                <code className="portal-mono text-white">fixed inset-0 z-[70]</code> and sets{" "}
                <code className="portal-mono text-white">data-error-screen=&quot;true&quot;</code> on{" "}
                <code className="portal-mono text-white">&lt;html&gt;</code> so background rails,
                topbars, footers, and tab bars stay hidden.
              </li>
              <li className="rounded-xl border border-white/10 bg-[#0e0e10] p-4">
                <strong className="text-white">Glass Canvas + Recovery:</strong> Draws separate
                responsive shatter geometry on desktop (<code className="portal-mono text-white">1600x900</code>)
                vs mobile (<code className="portal-mono text-white">480x860</code>), locks robot arms
                to shoulder joints, and wires <code className="portal-mono text-white">Try again</code> +{" "}
                <code className="portal-mono text-white">Go home</code> (<code className="portal-mono text-white">/</code>).
              </li>
            </ul>
          </section>

          {/* 6. REST API V1 */}
          <section id="rest-api-v1" className="scroll-mt-24 space-y-5 border-t border-white/10 pt-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <FileCode2 className="h-5 w-5 text-[#f36712]" aria-hidden="true" />
                <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
                  Public REST API v1 ({REST_V1_ENDPOINTS.length} Routes)
                </h2>
              </div>
              <Link href="/api-docs" className="portal-mono text-xs text-[#ff9352] hover:underline">
                Try live in /api-docs -&gt;
              </Link>
            </div>

            <p className="text-sm leading-relaxed text-[#a1a1a8]">
              Every <code className="portal-mono text-white">/api/v1/*</code> handler uses{" "}
              <code className="portal-mono text-white">apiJson()</code> /{" "}
              <code className="portal-mono text-white">apiError()</code> from{" "}
              <code className="portal-mono text-white">src/lib/api/response.ts</code>: open CORS (
              <code className="portal-mono text-white">*</code>), edge cache headers (
              <code className="portal-mono text-white">max-age=60, s-maxage=300</code>), 120
              req/min/IP limit, success envelope <code className="portal-mono text-white">{`{ data, meta? }`}</code>,
              and error envelope <code className="portal-mono text-white">{`{ error: { code, message, details? } }`}</code>.
            </p>

            {/* Mobile stacked cards */}
            <div className="space-y-2.5 md:hidden">
              {REST_V1_ENDPOINTS.map((ep) => (
                <div
                  key={ep.path}
                  className="space-y-1.5 rounded-xl border border-white/10 bg-[#0e0e10] p-4"
                >
                  <code className="portal-mono block text-xs font-semibold text-[#ff9352]">
                    GET {ep.path}
                  </code>
                  <p className="text-xs leading-relaxed text-[#c6c6ce]">{ep.desc}</p>
                  <p className="portal-mono text-[11px] text-[#73737c]">
                    Params: <span className="text-[#a1a1a8]">{ep.params}</span>
                  </p>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e10] md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="portal-mono border-b border-white/10 bg-[#151518] text-[10px] uppercase tracking-wider text-[#a1a1a8]">
                    <th className="px-4 py-3">Endpoint</th>
                    <th className="px-4 py-3">Params</th>
                    <th className="px-4 py-3">Returns</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {REST_V1_ENDPOINTS.map((ep) => (
                    <tr key={ep.path} className="align-top hover:bg-white/[0.02]">
                      <td className="portal-mono px-4 py-3 font-semibold text-[#ff9352]">
                        GET {ep.path}
                      </td>
                      <td className="portal-mono px-4 py-3 text-white/80">{ep.params}</td>
                      <td className="px-4 py-3 text-[#a1a1a8]">{ep.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 7. INTERNAL / OPERATIONAL APIs */}
          <section id="internal-apis" className="scroll-mt-24 space-y-4 border-t border-white/10 pt-10">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
              App Operational APIs
            </h2>
            <div className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e10]">
              {INTERNAL_API_ROUTES.map((r) => (
                <div
                  key={r.path}
                  className="grid gap-1.5 px-4 py-3 text-xs sm:grid-cols-[90px_250px_1fr] sm:items-center"
                >
                  <span className="portal-mono font-semibold text-[#ff9352]">{r.method}</span>
                  <code className="portal-mono font-medium text-white">{r.path}</code>
                  <span className="text-[#a1a1a8]">{r.purpose}</span>
                </div>
              ))}
            </div>
          </section>

          {/* 8. MARKDOWN & FEEDS */}
          <section id="markdown-feeds" className="scroll-mt-24 space-y-4 border-t border-white/10 pt-10">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
              Markdown Articles, RSS &amp; /llms.txt
            </h2>
            <p className="text-sm leading-relaxed text-[#a1a1a8]">
              Because <code className="portal-mono text-white">articles.content</code> stores clean
              author Markdown as source of record, requesting{" "}
              <code className="portal-mono text-white">GET /articles/&lt;slug&gt;/index.md</code>{" "}
              returns exact YAML front-matter and raw Markdown without scraping rendered DOM HTML.
            </p>
            <div className="rounded-xl border border-white/10 bg-[#0e0e10] p-4 portal-mono text-xs leading-relaxed text-[#c6c6ce]">
              <div>content-type: text/markdown; charset=utf-8</div>
              <div>cache-control: public, max-age=0, s-maxage=300, stale-while-revalidate=600</div>
              <div>link: &lt;canonical-url&gt;; rel=&quot;canonical&quot;</div>
              <div>parser: AST sanitizer (src/lib/article-markdown.ts) blocks javascript:/data: links and raw HTML</div>
            </div>
          </section>

          {/* 9. LIVE MCP TOOLS */}
          <section id="live-mcp" className="scroll-mt-24 space-y-5 border-t border-white/10 pt-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Terminal className="h-5 w-5 text-[#f36712]" aria-hidden="true" />
                <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
                  Live POST /mcp ({LIVE_MCP_TOOLS.length} Tools)
                </h2>
              </div>
              <Link
                href="/developer#playground"
                className="portal-mono rounded-full border border-[#f36712]/50 bg-[#f36712]/12 px-3.5 py-1.5 text-xs text-[#ff9352] hover:border-[#f36712]"
              >
                Run in Live Playground -&gt;
              </Link>
            </div>

            <PortalCodeBox
              label="Streamable HTTP JSON-RPC 2.0 (2026-07-28 + 2025-11-25)"
              code={MCP_RPC_EXAMPLE}
              language="json"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="relative block min-w-[220px] flex-1 max-w-md">
                <span className="sr-only">Filter 12 live MCP tools</span>
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#73737c]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={toolQuery}
                  onChange={(e) => setToolQuery(e.target.value)}
                  placeholder="Filter /mcp tools..."
                  className="portal-mono min-h-[42px] w-full rounded-xl border border-white/12 bg-[#0e0e10] pl-10 pr-4 text-xs text-white placeholder:text-[#73737c] focus:border-[#f36712] focus:outline-none"
                />
              </label>
              <span className="portal-mono text-xs text-[#a1a1a8]">
                {filteredMcpTools.length} / {LIVE_MCP_TOOLS.length} tools
              </span>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {filteredMcpTools.map((tool) => (
                <div
                  key={tool.name}
                  className="rounded-2xl border border-white/10 bg-[#0e0e10] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <code className="portal-mono text-sm font-semibold text-[#ff9352]">
                      {tool.name}
                    </code>
                    <span className="portal-mono rounded-full bg-[#f36712]/15 px-2 py-0.5 text-[10px] text-[#ff9352]">
                      READ-ONLY
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#c6c6ce]">{tool.description}</p>
                  <p className="portal-mono mt-3 break-all rounded-lg border border-white/[0.08] bg-[#0a0a0b] px-2.5 py-1.5 text-[11px] text-[#a1a1a8]">
                    args: <span className="text-white">{JSON.stringify(tool.sampleArgs)}</span>
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 10. PRIVATE DIARY AND CREATOR MCP */}
          <section id="diary-mcp" className="scroll-mt-24 space-y-5 border-t border-white/10 pt-10">
            <div className="flex items-center gap-2.5">
              <BookOpenText className="h-5 w-5 text-[#f36712]" aria-hidden="true" />
              <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">Personal Diary &amp; MCP Access</h2>
            </div>
            <p className="max-w-3xl text-sm leading-relaxed text-[#a1a1a8]">The personal diary is account-private and separate from public articles. Creator MCP keeps streak metadata and diary page content behind separate controls.</p>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#0e0e10] p-4">
                <strong className="text-white"><code className="portal-mono text-[#ff9352]">get_my_diary_streak</code></strong>
                <p className="mt-2 text-xs leading-relaxed text-[#c6c6ce]">Returns current streak, personal best, today-written status and seven day marks only. It does not read page titles, bodies, tags, moods or media. This tool works while diary content sharing is off.</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0e0e10] p-4">
                <strong className="text-white">Diary content tools</strong>
                <p className="mt-2 text-xs leading-relaxed text-[#c6c6ce]"><code className="portal-mono text-[#ff9352]">diary_sharing_status</code>, <code className="portal-mono text-[#ff9352]">search_my_diary</code> and <code className="portal-mono text-[#ff9352]">create_my_diary_entry</code> need the owner to enable “Share with my personal AI friends” at <code className="portal-mono text-white">/settings/ai-access</code>. Turning it off blocks MCP reads and writes again.</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0e0e10] p-4">
                <strong className="text-white">Verification and co-writing</strong>
                <p className="mt-2 text-xs leading-relaxed text-[#c6c6ce]">Blue and yellow verification are administrator-assigned trust badges. A shared diary is a separate book; the invited friend must accept before they can read or add pages. It never turns the owner&apos;s private diary public or grants MCP access.</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0e0e10] p-4">
                <strong className="text-white">Profile identity and photos</strong>
                <p className="mt-2 text-xs leading-relaxed text-[#c6c6ce]">Gender and pronouns are optional public profile fields. Profile pictures are public profile media; users can leave identity fields blank and can change or remove their pictures from Edit profile.</p>
              </div>
            </div>
          </section>

          {/* 11. 3-TIER MCP ROADMAP */}
          <section id="mcp-tiers" className="scroll-mt-24 space-y-5 border-t border-white/10 pt-10">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
              3-Tier MCP Architecture
            </h2>

            {/* Mobile tier cards */}
            <div className="space-y-3 md:hidden">
              {MCP_TIERS.map((tier) => (
                <div
                  key={tier.id}
                  className="space-y-2 rounded-xl border border-white/10 bg-[#0e0e10] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white">{tier.name}</span>
                    <span className="portal-mono rounded-full border border-white/15 bg-black/50 px-2 py-0.5 text-[10px] text-[#ff9352]">
                      {tier.status}
                    </span>
                  </div>
                  <p className="portal-mono text-xs text-[#ff9352]">{tier.endpoint}</p>
                  <p className="text-xs text-[#a1a1a8]">Auth: {tier.auth}</p>
                  <p className="portal-mono text-[11px] text-[#73737c]">{tier.rateLimit}</p>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e10] md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="portal-mono border-b border-white/10 bg-[#151518] text-[10px] uppercase tracking-wider text-[#a1a1a8]">
                    <th className="px-4 py-3">Plane</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Endpoint</th>
                    <th className="px-4 py-3">Authentication</th>
                    <th className="px-4 py-3">Rate Limit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {MCP_TIERS.map((tier) => (
                    <tr key={tier.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3.5 font-semibold text-white">
                        <span className="inline-flex items-center gap-1.5">
                          {tier.id === "admin" ? (
                            <Lock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5 text-[#f36712]" aria-hidden="true" />
                          )}
                          {tier.name}
                        </span>
                      </td>
                      <td className="portal-mono px-4 py-3.5 text-[10px]">
                        <span
                          className={`rounded-full px-2 py-0.5 ${
                            tier.status === "LIVE NOW"
                              ? "bg-[#f36712] text-white font-semibold"
                              : tier.id === "admin"
                                ? "border border-amber-400/40 bg-amber-500/15 text-amber-200"
                                : "border border-white/15 bg-black/50 text-[#a1a1a8]"
                          }`}
                        >
                          {tier.status}
                        </span>
                      </td>
                      <td className="portal-mono px-4 py-3.5 text-[#ff9352]">{tier.endpoint}</td>
                      <td className="px-4 py-3.5 text-[#c6c6ce]">{tier.auth}</td>
                      <td className="portal-mono px-4 py-3.5 text-[#a1a1a8]">{tier.rateLimit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {AGENTIC_WORKFLOW_STAGES.map((st) => (
                <li
                  key={st.step}
                  className="rounded-xl border border-white/10 bg-[#0e0e10] p-3.5 text-xs"
                >
                  <span className="portal-mono text-[10px] font-bold text-[#ff9352]">
                    STAGE {st.step}
                  </span>
                  <p className="mt-1 font-semibold text-white">{st.phase}</p>
                  <p className="portal-mono mt-1 text-[10px] text-[#a1a1a8]">{st.endpoint}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* 11. VERIFIED ACCOUNT PERKS */}
          <section id="verified-perks" className="scroll-mt-24 space-y-4 border-t border-white/10 pt-10">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
              Verified Accounts &amp; Trust Signals
            </h2>
            <p className="text-sm leading-relaxed text-[#a1a1a8]">
              Accounts with <code className="portal-mono text-white">users.verifiedBadge = 1</code>{" "}
              (or <code className="portal-mono text-white">role = &quot;trusted&quot;</code>) receive
              ranking and publishing advantages while leaving all public reading free:
            </p>
            <div className="grid gap-3 text-xs leading-relaxed text-[#c6c6ce] sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#0e0e10] p-4">
                <strong className="text-white">Search &amp; Review Ranking:</strong> Sorted ahead of
                standard posts across <code className="portal-mono text-white">/api/search</code>,{" "}
                <code className="portal-mono text-white">listArticles</code>,{" "}
                <code className="portal-mono text-white">/reviews</code>,{" "}
                <code className="portal-mono text-white">/library/[slug]</code>, and top-level
                comments, marked by <code className="portal-mono text-white">VerifiedBadge</code>.
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0e0e10] p-4">
                <strong className="text-white">Publishing &amp; Rate Quotas:</strong> Verified
                creators publish immediately in <code className="portal-mono text-white">saveArticle</code>{" "}
                (skipping first-article review holds) with raised hourly budgets (40 articles/hr,
                60 thread replies/hr).
              </div>
            </div>
          </section>

          {/* 12. REDDIT DISCUSSIONS & BOOKMARKS */}
          <section id="discussions" className="scroll-mt-24 space-y-4 border-t border-white/10 pt-10">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
              Discussions, Reposts &amp; Local Bookmarks
            </h2>
            <ul className="space-y-2.5 text-sm leading-relaxed text-[#a1a1a8]">
              <li>
                • <strong className="text-white">Nested Comments Tree:</strong>{" "}
                <code className="portal-mono text-white">comments</code> supports{" "}
                <code className="portal-mono text-white">MAX_REPLY_DEPTH = 6</code> with circular
                student portrait DPs, <code className="portal-mono text-white">@username</code>,{" "}
                <code className="portal-mono text-white">OP</code>/<code className="portal-mono text-white">Verified</code>{" "}
                tags, and <strong className="text-white">Reply + Report ONLY</strong> (no upvotes,
                downvotes, likes, or dislikes).
              </li>
              <li>
                • <strong className="text-white">Auth Write Enforcement:</strong> Browsing never prompts
                login; submitting reviews or comments validates{" "}
                <code className="portal-mono text-white">USER_COOKIE = &quot;bs_user&quot;</code>{" "}
                (30-day session, PBKDF2-HMAC-SHA256 100k iterations), origin headers, and Turnstile.
              </li>
              <li>
                • <strong className="text-white">Reposts &amp; Local Bookmarks:</strong>{" "}
                <code className="portal-mono text-white">ArticleActionPills</code> exposes{" "}
                <code className="portal-mono text-white">Comments</code>,{" "}
                <code className="portal-mono text-white">Repost</code> (DB table{" "}
                <code className="portal-mono text-white">article_reposts</code> shown on{" "}
                <code className="portal-mono text-white">/u/[username]</code>),{" "}
                <code className="portal-mono text-white">Share</code>, and client-side{" "}
                <code className="portal-mono text-white">Save</code> (
                <code className="portal-mono text-white">blackstudy.bookmarks.v1</code> +{" "}
                <code className="portal-mono text-white">blackstudy.recent.v1</code> synced via event{" "}
                <code className="portal-mono text-white">blackstudy:shelf</code>).
              </li>
            </ul>
          </section>

          {/* 13. SECURITY VS SEO */}
          <section id="security-seo" className="scroll-mt-24 space-y-5 border-t border-white/10 pt-10">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#f36712]" aria-hidden="true" />
              <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
                Security Boundaries &amp; SEO Directives
              </h2>
            </div>

            <div className="rounded-xl border-l-4 border-amber-400 bg-[#17140d] p-4 text-xs leading-relaxed text-amber-100">
              <strong className="portal-mono flex items-center gap-1.5 text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                ROBOTS.TXT &amp; HIDDEN LINKS ARE SEO HINTS, NEVER SECURITY:
              </strong>
              <p className="mt-1.5 text-[#e6dcc3]">
                Public chrome omits <code className="portal-mono text-white">/admin</code> links and{" "}
                <code className="portal-mono text-white">robots.txt</code> +{" "}
                <code className="portal-mono text-white">noindex</code> keep operator pages out of
                search results. Real authorization runs server-side via{" "}
                <code className="portal-mono text-white">getAdminSession()</code> (HMAC-signed{" "}
                <code className="portal-mono text-white">bs_admin</code> cookie) and{" "}
                <code className="portal-mono text-white">assertSameOrigin()</code>.
              </p>
            </div>

            <div className="divide-y divide-white/[0.07] overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e10]">
              {SECURITY_LAYERS.map((s) => (
                <div
                  key={s.layer}
                  className="grid gap-1.5 px-4 py-3 text-xs sm:grid-cols-[210px_1fr_160px] sm:items-center"
                >
                  <span className="font-semibold text-white">{s.layer}</span>
                  <span className="text-[#a1a1a8]">{s.mechanism}</span>
                  <code className="portal-mono text-[11px] text-[#ff9352]">{s.file}</code>
                </div>
              ))}
            </div>
          </section>

          {/* 14. CRAWLERS */}
          <section id="crawlers" className="scroll-mt-24 space-y-5 border-t border-white/10 pt-10">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
              Crawler Policy Registry
            </h2>

            {/* Mobile cards */}
            <div className="space-y-2.5 md:hidden">
              {CRAWLER_REGISTRY.map((c) => (
                <div
                  key={c.userAgent}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0e0e10] p-3.5 text-xs"
                >
                  <div>
                    <code className="portal-mono font-semibold text-white">{c.userAgent}</code>
                    <p className="mt-0.5 text-[#a1a1a8]">
                      {c.owner} · {c.purpose}
                    </p>
                  </div>
                  <span className="portal-mono shrink-0 rounded-full bg-[#f36712]/15 px-2.5 py-0.5 text-[10px] uppercase text-[#ff9352]">
                    {c.policy === "env" ? "env opt-in" : c.policy}
                  </span>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e10] md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="portal-mono border-b border-white/10 bg-[#151518] text-[10px] uppercase tracking-wider text-[#a1a1a8]">
                    <th className="px-4 py-3">User-Agent</th>
                    <th className="px-4 py-3">Operator</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Policy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {CRAWLER_REGISTRY.map((c) => (
                    <tr key={c.userAgent}>
                      <td className="portal-mono px-4 py-2.5 font-semibold text-white">
                        {c.userAgent}
                      </td>
                      <td className="px-4 py-2.5 text-[#a1a1a8]">{c.owner}</td>
                      <td className="portal-mono px-4 py-2.5 text-[#a1a1a8]">{c.purpose}</td>
                      <td className="portal-mono px-4 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] uppercase ${
                            c.policy === "allow"
                              ? "bg-[#f36712]/18 text-[#ff9352]"
                              : "border border-white/15 bg-black/50 text-[#a1a1a8]"
                          }`}
                        >
                          {c.policy === "env" ? "env opt-in (disallow default)" : c.policy}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 15. UI SYSTEMS & SKILLS */}
          <section id="ui-skills" className="scroll-mt-24 space-y-5 border-t border-white/10 pt-10">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
              Visual Surfaces &amp; 16 Workspace Skills
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#0e0e10] p-4 text-xs leading-relaxed">
                <p className="portal-mono font-semibold text-white">
                  Main Reading Room (/, /library, /articles)
                </p>
                <p className="mt-1.5 text-[#a1a1a8]">
                  Editorial obsidian + acid lime (<code className="portal-mono text-white">#C8F169</code>),{" "}
                  <code className="portal-mono text-white">Source Serif 4</code> +{" "}
                  <code className="portal-mono text-white">IBM Plex Sans/Mono</code>, desktop icon
                  rail and mobile tab bar.
                </p>
              </div>
              <div className="rounded-2xl border border-[#f36712]/40 bg-[#120f0d] p-4 text-xs leading-relaxed">
                <p className="portal-mono font-semibold text-[#ff9352]">
                  Technical Portal (/developer, /docs, /api-docs)
                </p>
                <p className="mt-1.5 text-[#c6c6ce]">
                  Isolated carbon + orange (<code className="portal-mono text-white">#F36712</code>),{" "}
                  <code className="portal-mono text-white">Archivo</code> +{" "}
                  <code className="portal-mono text-white">Geist</code> +{" "}
                  <code className="portal-mono text-white">JetBrains Mono</code>, own topbar and footer.
                </p>
              </div>
            </div>

            <p className="text-sm text-[#a1a1a8]">
              External agents install{" "}
              <Link
                href="/api/v1/skills/blackstudy-catalog?raw=1"
                prefetch={false}
                className="portal-mono text-[#ff9352] underline"
              >
                blackstudy-catalog/SKILL.md
              </Link>
              ; contributors cloning the repo get all 16 playbooks below via{" "}
              <code className="portal-mono text-white">skills/*/SKILL.md</code>:
            </p>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {WORKSPACE_SKILLS.map((sk) => (
                <div
                  key={sk.id}
                  className="rounded-xl border border-white/[0.08] bg-[#0e0e10] px-4 py-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <code className="portal-mono font-semibold text-[#ff9352]">
                      skills/{sk.id}
                    </code>
                    <span className="portal-mono text-[10px] text-[#73737c]">{sk.category}</span>
                  </div>
                  <p className="mt-1 text-[#a1a1a8]">{sk.summary}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 16. FAQ */}
          <section id="faq" className="scroll-mt-24 space-y-5 border-t border-white/10 pt-10">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-3xl">
              Reference FAQ
            </h2>
            <div className="rounded-2xl border border-white/10 bg-[#0e0e10] px-4 py-1 sm:px-6">
              {DEV_FAQS.map((item) => (
                <details
                  key={item.q}
                  className="group border-b border-white/[0.07] last:border-b-0"
                >
                  <summary className="flex min-h-[54px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-medium text-white hover:text-[#ff9352]">
                    <span>{item.q}</span>
                    <span className="portal-mono text-lg text-[#f36712] group-open:rotate-45">+</span>
                  </summary>
                  <p className="pb-4 text-xs leading-relaxed text-[#a1a1a8]">{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#f36712]/35 bg-[#120f0d] p-5">
            <div>
              <p className="portal-mono text-[10px] uppercase tracking-wider text-[#ff9352]">
                Next Interactive Tool
              </p>
              <p className="mt-1 text-sm font-medium text-white">
                Execute live <code className="portal-mono text-[#ff9352]">POST /mcp</code> tools or
                grab the <code className="portal-mono text-white">blackstudy-catalog</code> skill
              </p>
            </div>
            <Link
              href="/developer"
              className="portal-orange-btn inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold"
            >
              <span>Open /developer</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* RIGHT MDN IN-THIS-ARTICLE RAIL (Desktop XL) */}
        <aside className="hidden w-[220px] shrink-0 xl:block">
          <div className="sticky top-20 space-y-6">
            <div className="space-y-2.5">
              <p className="portal-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#73737c]">
                In This Reference
              </p>
              <ul ref={tocListRef} className="relative space-y-1.5 border-l border-white/10 pl-3.5 text-xs">
                {tocBar.ready ? (
                  <li aria-hidden="true" className="pointer-events-none list-none">
                    <span
                      className="absolute -left-[1px] top-0 w-[2px] rounded-full bg-[#f36712] transition-[transform,height] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                      style={{
                        height: `${tocBar.height}px`,
                        transform: `translate3d(0, ${tocBar.top}px, 0)`,
                      }}
                    />
                  </li>
                ) : null}
                {[
                  { id: "overview", label: "Overview" },
                  { id: "quickstarts", label: "Quickstarts" },
                  { id: "d1-schema", label: "20 D1 Tables" },
                  { id: "provenance", label: "Enums & Provenance" },
                  { id: "web-routes", label: "Web Routes" },
                  { id: "error-boundary", label: "Error Boundary" },
                  { id: "rest-api-v1", label: "REST API v1" },
                  { id: "live-mcp", label: "12 Live /mcp Tools" },
                  { id: "diary-mcp", label: "Diary & MCP Access" },
                  { id: "mcp-tiers", label: "3-Tier MCP" },
                  { id: "verified-perks", label: "Verified Perks" },
                  { id: "discussions", label: "Reddit & Bookmarks" },
                  { id: "security-seo", label: "Security vs SEO" },
                  { id: "ui-skills", label: "UI & 16 Skills" },
                ].map((toc) => (
                  <li key={toc.id}>
                    <a
                      ref={(el) => {
                        tocLinkRefs.current[toc.id] = el;
                      }}
                      href={`#${toc.id}`}
                      className={`block py-0.5 transition-colors duration-150 ${
                        activeId === toc.id
                          ? "font-semibold text-[#ff9352]"
                          : "text-[#a1a1a8] hover:text-white"
                      }`}
                    >
                      {toc.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0e0e10] p-4 space-y-2">
              <p className="portal-mono text-[10px] uppercase tracking-[0.14em] text-[#ff9352]">
                Machine Files
              </p>
              <ul className="portal-mono space-y-1.5 text-[11px] text-[#a1a1a8]">
                <li>
                  <a href="/llms.txt" className="hover:text-white">
                    -&gt; /llms.txt
                  </a>
                </li>
                <li>
                  <a href="/openapi.json" className="hover:text-white">
                    -&gt; /openapi.json
                  </a>
                </li>
                <li>
                  <Link href="/api/v1/skills" prefetch={false} className="hover:text-white">
                    -&gt; /api/v1/skills
                  </Link>
                </li>
                <li>
                  <Link href="/mcp" prefetch={false} className="hover:text-white">
                    -&gt; POST /mcp
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
