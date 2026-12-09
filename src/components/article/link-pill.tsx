"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Globe } from "lucide-react";
import { parseInline, sanitizeLinkHref } from "@/lib/article-markdown";

const HOST_LABELS: Record<string, string> = {
  "youtube.com": "YouTube",
  "m.youtube.com": "YouTube",
  "youtu.be": "YouTube",
  "github.com": "GitHub",
  "docs.python.org": "Python Docs",
  "en.wikipedia.org": "Wikipedia",
  "nptel.ac.in": "NPTEL",
  "archive.nptel.ac.in": "NPTEL",
  "geeksforgeeks.org": "GFG",
  "leetcode.com": "LeetCode",
  "developer.mozilla.org": "MDN",
  "x.com": "X",
  "twitter.com": "X",
  "linkedin.com": "LinkedIn",
  "medium.com": "Medium",
  "reddit.com": "Reddit",
};

function compactUrlDisplay(href: string): { host: string; label: string } {
  try {
    const parsed = new URL(href);
    const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
    const path = `${parsed.pathname === "/" ? "" : parsed.pathname}${parsed.search}`.replace(/\/$/, "");
    const combined = path ? `${host}${path}` : HOST_LABELS[host] ?? host;
    const label = combined.length > 38 ? `${combined.slice(0, 35)}…` : combined;
    return { host, label };
  } catch {
    return { host: "", label: href.slice(0, 38) };
  }
}

function FaviconBadge({ host, external }: { host: string; external: boolean }) {
  const [failed, setFailed] = useState(false);

  if (!external) {
    return (
      <BookOpen
        className="size-3.5 shrink-0"
        style={{ color: "var(--article-accent, var(--color-lime))" }}
        aria-hidden
      />
    );
  }

  if (!host || failed) {
    return (
      <Globe
        className="size-3.5 shrink-0 text-muted"
        aria-hidden
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`}
      alt=""
      width={14}
      height={14}
      loading="lazy"
      onError={() => setFailed(true)}
      className="size-3.5 shrink-0 rounded-[3px] object-contain"
    />
  );
}

/**
 * YouTube-description-inspired favicon link pill with crisp site icon,
 * shortened bare URLs, and safe fallback icon when offline or blocked.
 */
export function EditorialLinkPill({
  href,
  external,
  children,
  rawLabel,
}: {
  href: string;
  external: boolean;
  children: React.ReactNode;
  rawLabel?: string;
}) {
  const pillClass =
    "mx-0.5 inline-flex max-w-full items-center gap-1.5 rounded-full border border-paper/15 bg-card/85 px-2.5 py-0.5 align-baseline font-sans text-[0.86em] font-medium leading-snug text-paper no-underline transition-colors hover:border-[var(--article-accent,var(--color-lime))]/55 hover:bg-card";

  if (!external) {
    return (
      <Link href={href} className={pillClass} style={{ color: "var(--color-paper)" }}>
        <FaviconBadge host="" external={false} />
        <span className="truncate">{children}</span>
      </Link>
    );
  }

  const { host, label } = compactUrlDisplay(href);
  const isBareUrlText = rawLabel ? /^https?:\/\//i.test(rawLabel.trim()) : false;
  const brandHint = HOST_LABELS[host];

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      title={href}
      className={pillClass}
      style={{ color: "var(--color-paper)" }}
    >
      <FaviconBadge host={host} external />
      <span className="truncate">{isBareUrlText ? label : children}</span>
      {!isBareUrlText && (brandHint || host) ? (
        <span className="hidden font-mono text-[10px] font-normal text-muted sm:inline">
          · {brandHint ?? host}
        </span>
      ) : null}
      <ArrowUpRight
        className="size-3 shrink-0 opacity-75"
        style={{ color: "var(--article-accent, var(--color-lime))" }}
        aria-hidden
      />
    </a>
  );
}

/**
 * Renders an article summary/description string with any pasted `https://` URLs
 * or Markdown links automatically upgraded into YouTube-style favicon pills.
 */
export function SummaryWithLinkPills({ text }: { text: string }) {
  const inline = parseInline(text);
  return (
    <>
      {inline.map((node, idx) => {
        if (node.type === "link") {
          const valid = sanitizeLinkHref(node.href);
          if (!valid) return <span key={idx}>{node.label}</span>;
          return (
            <EditorialLinkPill
              key={idx}
              href={valid.href}
              external={valid.external}
              rawLabel={node.label}
            >
              {node.label}
            </EditorialLinkPill>
          );
        }
        if (node.type === "strong") {
          return <strong key={idx}>{node.children.map((c) => (c.type === "text" ? c.value : "")).join("")}</strong>;
        }
        if (node.type === "em") {
          return <em key={idx}>{node.children.map((c) => (c.type === "text" ? c.value : "")).join("")}</em>;
        }
        if (node.type === "code") {
          return (
            <code key={idx} className="rounded bg-card px-1.5 py-0.5 font-mono text-[0.88em]">
              {node.value}
            </code>
          );
        }
        if (node.type === "text") {
          return <span key={idx}>{node.value}</span>;
        }
        return null;
      })}
    </>
  );
}
