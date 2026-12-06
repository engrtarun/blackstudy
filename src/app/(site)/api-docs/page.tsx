import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Braces, Radio, ShieldCheck } from "lucide-react";
import { JsonLd } from "@/components/seo/json-ld";
import { Eyebrow } from "@/components/ui/section";
import { breadcrumbJsonLd, jsonLdGraph, webPageJsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Public API and MCP",
  description:
    "Read-only JSON API, OpenAPI 3.1 document, RSS feed and MCP endpoint for BlackStudy. No key, no writes, no personal data.",
  path: "/api-docs",
});

const endpoints = [
  {
    method: "GET",
    path: "/api/v1",
    description: "Index of every endpoint and machine-readable entry point.",
  },
  {
    method: "GET",
    path: "/api/v1/programmes",
    description: "Programmes with subject/resource counts. Includes curated CBSE Class 12.",
  },
  {
    method: "GET",
    path: "/api/v1/universities",
    description: "Universities and boards, with programme and subject counts.",
  },
  {
    method: "GET",
    path: "/api/v1/subjects",
    description: "Subjects. Filters: programme, university, semester, q, page, pageSize.",
  },
  {
    method: "GET",
    path: "/api/v1/subjects/{slug}",
    description: "One subject with published material and syllabus units.",
  },
  {
    method: "GET",
    path: "/api/v1/resources",
    description:
      "Notes, papers, videos, references. Filters: kind, subject, programme, university, academicYear, q, sort, page.",
  },
  {
    method: "GET",
    path: "/api/v1/resources/{slug}",
    description: "One resource with provenance, licence, verification and link status.",
  },
  {
    method: "GET",
    path: "/api/v1/articles",
    description: "Published articles. Filters: q, subject, author, sort, page.",
  },
  {
    method: "GET",
    path: "/api/v1/articles/{slug}",
    description: "One article, including its Markdown source.",
  },
  {
    method: "GET",
    path: "/api/v1/profiles/{username}",
    description: "Public profile: bio, links and published articles. Never email or phone.",
  },
  {
    method: "GET",
    path: "/api/v1/exams",
    description: "Exam sessions and papers in IST, from official date sheets.",
  },
  {
    method: "GET",
    path: "/api/v1/search?q=dbms",
    description: "Grouped search across subjects, resources, articles and creators.",
  },
];

const mcpTools = [
  "search_catalog",
  "list_programmes",
  "list_universities",
  "list_subjects",
  "get_subject",
  "get_syllabus",
  "get_question_papers",
  "get_resource",
  "list_articles",
  "get_article",
  "get_exam_schedule",
  "get_site_index",
];

export default function ApiDocsPage() {
  const jsonLd = jsonLdGraph([
    webPageJsonLd({
      name: "BlackStudy public API",
      description: "Read-only JSON API, OpenAPI document and MCP endpoint.",
      path: "/api-docs",
    }),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "API docs", path: "/api-docs" },
    ]),
  ]);

  return (
    <>
      <JsonLd data={jsonLd} />

      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>For agents</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl tracking-[-0.02em] text-paper md:text-6xl">
            The library, without the page.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Every public study page has a JSON equivalent. The API is read-only, needs no
            key, and never returns email addresses, phone numbers, passwords or session
            data. Search engines and AI agents are welcome; writes stay behind the signed-in
            app.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/openapi.json"
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-lime/40 bg-lime/10 px-4 text-sm text-lime hover:bg-lime/15"
            >
              <Braces className="size-4" aria-hidden />
              OpenAPI 3.1
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
            <Link
              href="/llms.txt"
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-4 text-sm text-muted hover:border-paper/40 hover:text-paper"
            >
              <Radio className="size-4" aria-hidden />
              llms.txt
            </Link>
            <Link
              href="/feed.xml"
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line px-4 text-sm text-muted hover:border-paper/40 hover:text-paper"
            >
              RSS feed
            </Link>
          </div>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-12">
            <div>
              <h2 className="font-serif text-2xl text-paper">Base URL and rules</h2>
              <dl className="mt-4 grid gap-px border border-line bg-line sm:grid-cols-2">
                {[
                  { term: "Base", detail: "https://blackstudy.pages.dev/api/v1" },
                  { term: "Auth", detail: "None. Public, read-only." },
                  { term: "Limit", detail: "120 requests/minute per IP on data endpoints." },
                  { term: "Format", detail: "JSON; articles also text/markdown." },
                  { term: "Success", detail: "{ data, meta }" },
                  { term: "Error", detail: "{ error: { code, message, details? } }" },
                ].map((row) => (
                  <div key={row.term} className="bg-ink p-4">
                    <dt className="label text-muted">{row.term}</dt>
                    <dd className="mt-1 font-mono text-sm text-paper">{row.detail}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div>
              <h2 className="font-serif text-2xl text-paper">Endpoints</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-muted">
                      <th className="py-2 pr-4 font-medium">Method</th>
                      <th className="py-2 pr-4 font-medium">Path</th>
                      <th className="py-2 font-medium">What it returns</th>
                    </tr>
                  </thead>
                  <tbody>
                    {endpoints.map((endpoint) => (
                      <tr key={endpoint.path} className="border-b border-line/60 align-top">
                        <td className="py-2.5 pr-4 font-mono text-xs text-lime">{endpoint.method}</td>
                        <td className="py-2.5 pr-4 font-mono text-xs text-paper">{endpoint.path}</td>
                        <td className="py-2.5 text-muted">{endpoint.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h2 className="font-serif text-2xl text-paper">Example</h2>
              <pre className="mt-3 overflow-x-auto rounded-lg border border-line bg-forest/50 p-4 text-xs leading-relaxed text-paper">
                <code>{`curl "https://blackstudy.pages.dev/api/v1/resources?kind=paper&subject=dbms&pageSize=5"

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
}`}</code>
              </pre>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                The example above shows the shape, not a guarantee that this exact row exists.
                Read the returned provenance instead of assuming a document is official.
              </p>
            </div>

            <div>
              <h2 className="font-serif text-2xl text-paper">MCP</h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                The MCP server uses Streamable HTTP and JSON-RPC 2.0. It is stateless and
                read-only. Point a client at:
              </p>
              <pre className="mt-3 overflow-x-auto rounded-lg border border-line bg-forest/50 p-4 text-xs leading-relaxed text-paper">
                <code>{`{
  "mcpServers": {
    "blackstudy": {
      "type": "http",
      "url": "https://blackstudy.pages.dev/mcp"
    }
  }
}`}</code>
              </pre>
              <p className="mt-3 text-sm text-muted">Tools:</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {mcpTools.map((tool) => (
                  <li
                    key={tool}
                    className="rounded-full border border-line px-2.5 py-1 font-mono text-xs text-muted"
                  >
                    {tool}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <aside className="space-y-6">
            <div className="rounded-lg border border-line bg-forest/40 p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-lime" aria-hidden />
                <h2 className="font-serif text-lg text-paper">Privacy by construction</h2>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                The profile query selects only public bio, links and published work. Email,
                phone, password hashes, sessions and notification settings are not part of
                the API schema.
              </p>
            </div>

            <div className="rounded-lg border border-line bg-forest/40 p-5">
              <h2 className="font-serif text-lg text-paper">Other machine formats</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {[
                  { href: "/sitemap.xml", label: "Sitemap" },
                  { href: "/robots.txt", label: "Crawler policy" },
                  { href: "/feed.xml", label: "RSS 2.0" },
                  { href: "/llms.txt", label: "llms.txt" },
                  { href: "/openapi.json", label: "OpenAPI 3.1" },
                ].map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-8 items-center gap-1.5 text-muted hover:text-lime"
                    >
                      <span className="font-mono text-xs">{item.href}</span>
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
