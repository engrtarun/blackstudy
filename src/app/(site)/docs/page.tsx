import { JsonLd } from "@/components/seo/json-ld";
import { MdnDocsShell } from "@/components/portal/mdn-docs-shell";
import { PortalShell } from "@/components/portal/portal-shell";
import { breadcrumbJsonLd, jsonLdGraph, webPageJsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({
  title: "MDN Reference · Complete BlackStudy Architecture & API Manual",
  description:
    "MDN-style technical manual for BlackStudy: all 20 D1 tables, public routes, REST API v1, 18 live POST /mcp tools, verified perks, Reddit discussions, security & SEO boundaries. Updated 11 December 2026.",
  path: "/docs",
  keywords: [
    "BlackStudy Reference Docs",
    "MDN style developer docs",
    "BlackStudy D1 Schema",
    "BlackStudy REST API v1",
    "BlackStudy MCP Tools",
  ],
});

export default function DocsPage() {
  const schema = jsonLdGraph([
    webPageJsonLd({
      name: "BlackStudy Reference · Complete Platform Manual",
      description:
        "Comprehensive MDN-style manual covering routes, 20 D1 tables, REST APIs, MCP tools, trust mechanics, and security boundaries.",
      path: "/docs",
      about: "BlackStudy Developer and Agent Reference",
    }),
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Docs", path: "/docs" },
    ]),
  ]);

  return (
    <PortalShell activeRoute="docs">
      <JsonLd data={schema} />
      <MdnDocsShell />
    </PortalShell>
  );
}
