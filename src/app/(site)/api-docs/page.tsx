import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Braces, Radio, ShieldCheck } from "lucide-react";
import { JsonLd } from "@/components/seo/json-ld";
import { PortalApiExplorer } from "@/components/portal/portal-api-explorer";
import { PortalCodeBox, PortalHatchBand } from "@/components/portal/portal-motion";
import { PortalShell } from "@/components/portal/portal-shell";
import { LIVE_MCP_TOOLS } from "@/lib/developer-architecture";
import { breadcrumbJsonLd, jsonLdGraph, webPageJsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "REST API v1 & MCP · BlackStudy Developers",
  description:
    "Read-only JSON API, OpenAPI 3.1 schema, Markdown feeds, downloadable agent skills, and Streamable HTTP MCP endpoint for BlackStudy. No API key, no writes, zero personal data.",
  path: "/api-docs",
});

const REST_ENDPOINTS = [
  {
    method: "GET",
    path: "/api/v1",
    params: "None",
    description: "Index of every v1 endpoint, rate limits, formats, and machine links.",
  },
  {
    method: "GET",
    path: "/api/v1/programmes",
    params: "None",
    description: "Indexed academic programmes with subject and resource counts (includes curated CBSE).",
  },
  {
    method: "GET",
    path: "/api/v1/universities",
    params: "None",
    description: "Universities and school boards with programme and subject counts.",
  },
  {
    method: "GET",
    path: "/api/v1/subjects",
    params: "programme, university, semester, q, page, cursor, pageSize",
    description: "Subjects filterable by course, board/university, semester, and query.",
  },
  {
    method: "GET",
    path: "/api/v1/subjects/{slug}",
    params: "slug (path)",
    description: "One subject with notes/papers/videos, solved questions, and verified syllabus units.",
  },
  {
    method: "GET",
    path: "/api/v1/resources",
    params: "kind, subject, programme, university, academicYear, unit, q, sort, page, cursor",
    description: "Published notes, previous-year papers, video lectures, and reference links.",
  },
  {
    method: "GET",
    path: "/api/v1/resources/{slug}",
    params: "slug (path)",
    description: "Single study resource with provenance metadata, paper solutions, reviews, and link status.",
  },
  {
    method: "GET",
    path: "/api/v1/papers",
    params: "subject, programme, university, examYear, page, cursor",
    description: "Previous-year question papers paired with mapped marking schemes & worked solutions.",
  },
  {
    method: "GET",
    path: "/api/v1/questions",
    params: "subject, programme, marks, examYear, unitId, q, page, cursor",
    description: "Solved university questions with step-by-step worked Markdown answers.",
  },
  {
    method: "GET",
    path: "/api/v1/articles",
    params: "q, subject, author, sort, page, cursor",
    description: "Published community tutorials and study guides (verified authors weighted first).",
  },
  {
    method: "GET",
    path: "/api/v1/articles/{slug}",
    params: "slug (path)",
    description: "One published article including its Markdown source, author profile, and public comments.",
  },
  {
    method: "GET",
    path: "/api/v1/profiles/{username}",
    params: "username (path)",
    description: "Public creator DP, bio, social links, articles, approved comments, and reviews. Zero PII.",
  },
  {
    method: "GET",
    path: "/api/v1/exams",
    params: "programme",
    description: "Official IST exam timetable sessions and papers across BCA and CBSE boards.",
  },
  {
    method: "GET",
    path: "/api/v1/search",
    params: "q, programme, university, semester, subject",
    description: "Structured search across subjects, resources, articles, and public creators.",
  },
  {
    method: "GET",
    path: "/api/v1/skills",
    params: "None",
    description: "Machine-readable index of installable BlackStudy agent skills (JSON + raw links).",
  },
  {
    method: "GET",
    path: "/api/v1/skills/{slug}",
    params: "slug (path), raw=1",
    description: "Returns skill metadata JSON, or raw text/markdown SKILL.md when raw=1.",
  },
];

const EXAMPLE_CURL_RESPONSE = `curl "https://blackstudy.pages.dev/api/v1/resources?kind=paper&subject=dbms&pageSize=5"

{
  "data": [
    {
      "slug": "dbms-2024-paper",
      "kind": "paper",
      "title": "DBMS previous-year paper, 2024",
      "provenance": {
        "verificationStatus": "source_verified",
        "sourcePublisher": "Example University"
      }
    }
  ],
  "meta": { "total": 1, "page": 1, "pageCount": 1, "pageSize": 5 }
}`;

export default function ApiDocsPage() {
  const jsonLd = jsonLdGraph([
    webPageJsonLd({
      name: "BlackStudy Public REST API & MCP",
      description: "Read-only JSON API v1, OpenAPI 3.1 schema, Markdown feeds, and live MCP server.",
      path: "/api-docs",
      lastModified: "2026-12-06",
      about: "Educational study archive API",
    }),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "Developers", path: "/developer" },
      { name: "REST API", path: "/api-docs" },
    ]),
  ]);

  return (
    <PortalShell activeRoute="api-docs">
      <JsonLd data={jsonLd} />

      <section className="px-4 pb-10 pt-8 sm:px-8 sm:pb-12 sm:pt-12">
        <div className="mx-auto max-w-7xl space-y-5">
          <p className="portal-mono text-xs uppercase tracking-[0.14em] text-[#ff9352]">
            BlackStudy · REST API v1 &amp; OpenAPI
          </p>
          <h1 className="portal-display max-w-3xl text-3xl font-bold uppercase leading-[1.02] text-white sm:text-5xl">
            The study library, <span className="text-[#f36712]">as clean JSON.</span>
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-[#a1a1a8]">
            Every public study page has a CORS-open JSON equivalent. Reads require no API key and
            never expose email addresses, phone numbers, password hashes, or session cookies.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <a
              href="/openapi.json"
              className="portal-orange-btn inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold"
            >
              <Braces className="h-4 w-4" aria-hidden="true" />
              <span>OpenAPI 3.1 JSON</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <a
              href="/llms.txt"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/14 bg-[#141417] px-5 py-2 text-sm font-medium text-[#ededef] hover:border-[#f36712]/60 hover:text-white"
            >
              <Radio className="h-4 w-4 text-[#ff9352]" aria-hidden="true" />
              <span>/llms.txt</span>
            </a>
            <Link
              href="/docs"
              className="inline-flex min-h-[44px] items-center rounded-full border border-white/14 bg-[#141417] px-5 py-2 text-sm font-medium text-[#ededef] hover:border-white/35"
            >
              Full Reference Manual
            </Link>
          </div>
        </div>
      </section>

      <PortalHatchBand label="API Rules & Live Explorer" badge="120 req/min · CORS *" />

      <section className="px-4 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-12">
            {/* Live Interactive GET Explorer */}
            <PortalApiExplorer />

            {/* Contract Rules */}
            <div className="space-y-4">
              <h2 className="portal-display text-2xl font-bold uppercase text-white">
                Base Contract &amp; Response Shapes
              </h2>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { term: "Base URL", detail: "https://blackstudy.pages.dev/api/v1" },
                  { term: "Authentication", detail: "None for reads; writes require signed-in session" },
                  { term: "Rate Limit", detail: "120 requests/minute per IP on /api/v1/*" },
                  { term: "Formats", detail: "application/json; articles also text/markdown" },
                  { term: "Success Envelope", detail: "{ data, meta? }" },
                  { term: "Error Envelope", detail: "{ error: { code, message, details? } }" },
                ].map((row) => (
                  <div
                    key={row.term}
                    className="rounded-xl border border-white/10 bg-[#0e0e10] p-4"
                  >
                    <dt className="portal-mono text-[11px] uppercase tracking-wider text-[#73737c]">
                      {row.term}
                    </dt>
                    <dd className="portal-mono mt-1.5 text-xs text-white">{row.detail}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Responsive Endpoint Reference: cards on mobile, full table on md+ */}
            <div className="space-y-4">
              <h2 className="portal-display text-2xl font-bold uppercase text-white">
                Endpoints ({REST_ENDPOINTS.length})
              </h2>

              {/* Mobile card layout (zero horizontal clipping at 390px) */}
              <div className="space-y-3 md:hidden">
                {REST_ENDPOINTS.map((ep) => (
                  <div
                    key={ep.path}
                    className="rounded-xl border border-white/10 bg-[#0e0e10] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <code className="portal-mono text-xs font-semibold text-[#ff9352]">
                        {ep.path}
                      </code>
                      <span className="portal-mono rounded bg-[#f36712]/15 px-2 py-0.5 text-[10px] font-semibold text-[#ff9352]">
                        {ep.method}
                      </span>
                    </div>
                    <p className="text-sm text-[#c6c6ce]">{ep.description}</p>
                    <p className="portal-mono text-[11px] text-[#73737c]">
                      Params: <span className="text-[#a1a1a8]">{ep.params}</span>
                    </p>
                  </div>
                ))}
              </div>

              {/* Desktop structured table */}
              <div className="hidden overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e10] md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="portal-mono border-b border-white/10 bg-[#151518] text-[10px] uppercase tracking-wider text-[#a1a1a8]">
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3">Path</th>
                      <th className="px-4 py-3">Parameters</th>
                      <th className="px-4 py-3">Returns</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {REST_ENDPOINTS.map((ep) => (
                      <tr key={ep.path} className="align-top hover:bg-white/[0.02]">
                        <td className="portal-mono px-4 py-3 font-semibold text-[#ff9352]">
                          {ep.method}
                        </td>
                        <td className="portal-mono px-4 py-3 font-semibold text-white">
                          {ep.path}
                        </td>
                        <td className="portal-mono px-4 py-3 text-[#a1a1a8]">{ep.params}</td>
                        <td className="px-4 py-3 text-[#c6c6ce]">{ep.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Example Shape */}
            <div className="space-y-3">
              <h2 className="portal-display text-2xl font-bold uppercase text-white">
                Example Request &amp; Response Shape
              </h2>
              <PortalCodeBox
                label="GET /api/v1/resources?kind=paper&subject=dbms&pageSize=5"
                code={EXAMPLE_CURL_RESPONSE}
                language="json"
              />
              <p className="text-sm leading-relaxed text-[#a1a1a8]">
                Always inspect returned <code className="portal-mono text-white">provenance</code>{" "}
                fields rather than assuming every submitted link matches a specific university.
              </p>
            </div>

            {/* Live MCP summary */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="portal-display text-2xl font-bold uppercase text-white">
                  Streamable HTTP MCP
                </h2>
                <Link
                  href="/developer#playground"
                  className="portal-mono text-xs text-[#ff9352] hover:underline"
                >
                  Open Live MCP Runner -&gt;
                </Link>
              </div>
              <p className="text-sm text-[#a1a1a8]">
                Endpoint <code className="portal-mono text-white">POST /mcp</code> serves 18
                stateless read-only tools over JSON-RPC 2.0. It also publishes the
                BlackStudy paper viewer as an MCP Apps resource
                (<code className="portal-mono text-white">ui://blackstudy/paper-viewer</code>),
                so clients that render app UIs can show the original exam scans.
              </p>
              <ul className="flex flex-wrap gap-2">
                {LIVE_MCP_TOOLS.map((tool) => (
                  <li
                    key={tool.name}
                    className="portal-mono rounded-full border border-white/12 bg-[#0e0e10] px-3 py-1 text-xs text-[#ededef]"
                  >
                    {tool.name}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Sidebar */}
          <aside className="space-y-5">
            <div className="rounded-2xl border border-[#f36712]/35 bg-[#120f0d] p-5 space-y-2.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#f36712]" aria-hidden="true" />
                <h2 className="portal-display text-base font-bold uppercase text-white">
                  Privacy by Schema
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-[#c6c6ce]">
                Public endpoints query public catalog columns and public creator fields only. Email
                addresses, phone numbers, password hashes, and session IDs are excluded at query
                level.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0e0e10] p-5 space-y-3">
              <h2 className="portal-display text-base font-bold uppercase text-white">
                Related Endpoints
              </h2>
              <ul className="space-y-2 text-sm">
                {[
                  { href: "/developer", label: "Developer Workbench & Skills" },
                  { href: "/docs", label: "MDN Reference Manual" },
                  { href: "/sitemap.xml", label: "XML Sitemap" },
                  { href: "/robots.txt", label: "Crawler Policy" },
                  { href: "/feed.xml", label: "RSS 2.0 Feed" },
                  { href: "/llms.txt", label: "llms.txt Index" },
                  { href: "/openapi.json", label: "OpenAPI 3.1 Spec" },
                ].map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs text-[#a1a1a8] hover:bg-white/[0.04] hover:text-[#ff9352]"
                    >
                      <span>{item.label}</span>
                      <span className="portal-mono text-[11px] text-white/70">{item.href}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </PortalShell>
  );
}
