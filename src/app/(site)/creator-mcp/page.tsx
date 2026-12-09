import Link from "next/link";
import Image from "next/image";
import { JsonLd } from "@/components/seo/json-ld";
import { CreatorMcpHub } from "@/components/creator/creator-mcp-hub";
import { Eyebrow } from "@/components/ui/section";
import { breadcrumbJsonLd, jsonLdGraph, webPageJsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { siteBase } from "@/lib/seo/site";

export const metadata = pageMetadata({
  title: "Creator MCP — write from your AI",
  description:
    "Connect Gemini, ChatGPT, Claude Code, Grok or any MCP client to your BlackStudy account. Draft, edit and publish study guides without opening the site.",
  path: "/creator-mcp",
  keywords: ["BlackStudy Creator MCP", "Gemini MCP", "MCP writing", "student authoring"],
});

export default function CreatorMcpPage() {
  const schema = jsonLdGraph([
    webPageJsonLd({
      name: "BlackStudy Creator MCP",
      description:
        "Authenticated MCP endpoint for drafting and publishing BlackStudy articles from an AI client.",
      path: "/creator-mcp",
      about: "BlackStudy Creator MCP",
    }),
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Creator MCP", path: "/creator-mcp" },
    ]),
  ]);

  return (
    <>
      <JsonLd data={schema} />

      <section className="border-b border-line px-5 pb-10 pt-8 md:px-10 md:pb-14 md:pt-10">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-center gap-3">
            <Image
              src="/creator-mcp/blackstudy-icon-128.png"
              alt="BlackStudy Creator app icon"
              width={44}
              height={44}
              className="rounded-[11px] border border-line"
              priority
            />
            <div>
              <p className="font-mono text-[11px] tracking-[0.04em] text-paper">
                BlackStudy Creator
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-muted">
                MCP server · Gemini, ChatGPT, Claude, Grok
              </p>
            </div>
          </div>

          <Eyebrow className="mt-6">Creator MCP · Tier 01</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-paper md:text-6xl">
            Your AI writes. BlackStudy publishes.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Connect Gemini, ChatGPT, Claude Code, Grok or any MCP client to your account. It
            drafts in your voice, you approve once, and every save still goes through the same
            editor, quota and moderation as the website.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#gemini"
              className="inline-flex min-h-[40px] items-center rounded-sm bg-lime px-4 py-2 text-sm font-medium text-ink transition hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
            >
              Start with Gemini
            </a>
            <a
              href="#token"
              className="inline-flex min-h-[40px] items-center rounded-sm border border-line px-4 py-2 text-sm font-medium text-paper transition hover:border-paper/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
            >
              Generate a token
            </a>
            <Link
              href="/developer"
              className="text-sm text-muted underline underline-offset-4 transition hover:text-paper"
            >
              Read-only catalog MCP
            </Link>
          </div>
        </div>
      </section>

      <CreatorMcpHub endpoint={`${siteBase()}/mcp/creator`} />
    </>
  );
}
