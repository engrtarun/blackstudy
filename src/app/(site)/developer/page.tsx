import Link from "next/link";
import { ArrowUpRight, ShieldAlert } from "lucide-react";
import { JsonLd } from "@/components/seo/json-ld";
import {
  PortalHatchBand,
  PortalReveal,
  SpotlightBentoCard,
} from "@/components/portal/portal-motion";
import { PortalMcpWorkbench } from "@/components/portal/portal-mcp-workbench";
import { PortalShell } from "@/components/portal/portal-shell";
import { PortalSkillsPlugins } from "@/components/portal/portal-skills-plugins";
import { AGENTIC_WORKFLOW_STAGES, DEV_FAQS } from "@/lib/developer-architecture";
import { breadcrumbJsonLd, jsonLdGraph, webPageJsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({
  title: "Developers · MCP Server, REST API & Agent Skills",
  description:
    "Connect AI agents and apps to BlackStudy via live POST /mcp (12 read-only tools), REST /api/v1, downloadable blackstudy-catalog SKILL.md, and MDN reference docs.",
  path: "/developer",
  keywords: [
    "BlackStudy Developers",
    "BlackStudy MCP",
    "OpenAPI 3.1",
    "llms.txt",
    "Agent Skills",
  ],
});

export default function DeveloperPage() {
  const schema = jsonLdGraph([
    webPageJsonLd({
      name: "BlackStudy Developers",
      description:
        "Interactive MCP playground, 5-stage agent discovery pipeline, downloadable SKILL.md installers, and REST API tools.",
      path: "/developer",
      about: "BlackStudy Developer and Agent Platform",
    }),
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Developers", path: "/developer" },
    ]),
  ]);

  return (
    <PortalShell activeRoute="developer">
      <JsonLd data={schema} />

      <PortalMcpWorkbench />

      <section id="agentic-workflow" className="px-4 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-4xl">
                <span className="text-[#f36712]">5-Stage</span> Agent Pipeline
              </h2>
              <p className="text-sm text-[#a1a1a8]">
                Standard request order from crawler policy through tool execution.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href="/docs"
                className="portal-mono inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#f36712]/50 bg-[#f36712]/12 px-4 py-1.5 text-xs text-[#ff9352] hover:border-[#f36712]"
              >
                <span>Open Reference Manual</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/api-docs"
                className="portal-mono inline-flex min-h-[40px] items-center rounded-full border border-white/12 bg-[#141417] px-4 py-1.5 text-xs text-[#ededef] hover:border-white/30"
              >
                REST API v1 -&gt;
              </Link>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
            {AGENTIC_WORKFLOW_STAGES.map((stage, idx) => (
              <PortalReveal key={stage.step} delayMs={idx * 45}>
                <SpotlightBentoCard className="h-full p-4">
                  <span className="portal-mono inline-flex rounded-md border border-[#f36712]/45 bg-[#f36712]/12 px-2 py-0.5 text-xs font-bold text-[#ff9352]">
                    {stage.step}
                  </span>
                  <h3 className="portal-display mt-3 text-base font-bold uppercase text-white">
                    {stage.phase}
                  </h3>
                  <p className="portal-mono mt-1 text-[11px] text-[#ff9352]">{stage.endpoint}</p>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#a1a1a8]">{stage.summary}</p>
                </SpotlightBentoCard>
              </PortalReveal>
            ))}
          </div>

          <SpotlightBentoCard accent="amber" className="p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
                <div className="space-y-1">
                  <h3 className="portal-mono text-xs font-semibold uppercase tracking-wider text-amber-200">
                    Security Boundary Note
                  </h3>
                  <p className="max-w-3xl text-sm leading-relaxed text-[#d7d7de]">
                    Hiding <code className="portal-mono text-white">/admin</code> links from public
                    navigation and adding <code className="portal-mono text-white">robots.txt</code>{" "}
                    Disallow + <code className="portal-mono text-white">noindex</code> only control
                    search engines. Server access still checks{" "}
                    <code className="portal-mono text-white">getAdminSession()</code> HMAC tokens
                    and <code className="portal-mono text-white">assertSameOrigin()</code>.
                  </p>
                </div>
              </div>
              <Link
                href="/docs#security-seo"
                className="portal-mono inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/60 px-4 py-2 text-xs text-white hover:border-[#f36712]/60"
              >
                Security Docs -&gt;
              </Link>
            </div>
          </SpotlightBentoCard>
        </div>
      </section>

      <PortalHatchBand label="03 · Skills Installer & MCP Client Configs" badge="/api/v1/skills" />

      <section id="skills-plugins" className="px-4 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="max-w-2xl space-y-2">
            <h2 className="portal-display text-2xl font-bold uppercase text-white sm:text-4xl">
              <span className="text-[#f36712]">Skills</span> &amp; Client Configs
            </h2>
            <p className="text-sm text-[#a1a1a8]">
              Copy, curl, or download the external <code className="portal-mono text-white">blackstudy-catalog</code>{" "}
              skill, or inspect repo contributor playbooks.
            </p>
          </div>

          <PortalSkillsPlugins />
        </div>
      </section>

      <PortalHatchBand label="04 · Developer FAQ" badge="Quick Answers" />

      <section id="faq" className="px-4 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-4xl space-y-6">
          <h2 className="portal-display text-center text-2xl font-bold uppercase text-white sm:text-4xl">
            <span className="text-[#f36712]">Questions,</span> answered
          </h2>

          <div className="rounded-2xl border border-white/10 bg-[#0e0e10] px-4 py-1 sm:px-7">
            {DEV_FAQS.map((item, idx) => (
              <details
                key={item.q}
                open={idx === 0}
                className="group border-b border-white/[0.08] last:border-b-0"
              >
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-left text-sm font-medium text-[#ededef] hover:text-[#ff9352] sm:text-base">
                  <span>{item.q}</span>
                  <span
                    aria-hidden="true"
                    className="portal-mono shrink-0 text-xl leading-none text-[#f36712] group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="pb-4 text-sm leading-relaxed text-[#a1a1a8]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </PortalShell>
  );
}
