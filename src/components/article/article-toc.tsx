"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { ChevronDown, ListTree } from "lucide-react";
import type { ArticleHeading } from "@/lib/article-toc";
import { cn } from "@/lib/utils";

export function ArticleToc({
  headings,
  variant,
}: {
  headings: ArticleHeading[];
  variant: "desktop" | "mobile";
}) {
  const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? "");

  useEffect(() => {
    if (headings.length < 2) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: "-72px 0px -65% 0px", threshold: 0.1 },
    );

    for (const h of headings) {
      const el = document.getElementById(h.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [headings]);

  if (headings.length < 2) return null;

  if (variant === "mobile") {
    return (
      <details className="article-panel mb-7 rounded-lg border px-4 py-3 xl:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-paper">
          <span className="inline-flex items-center gap-2">
            <ListTree
              className="size-4"
              style={{ color: "var(--article-accent, var(--color-lime))" }}
              aria-hidden
            />
            In this article ({headings.length} sections)
          </span>
          <ChevronDown className="size-4 text-muted" aria-hidden />
        </summary>
        <nav aria-label="Table of contents" className="mt-3 border-t border-paper/10 pt-3">
          <ul className="space-y-1.5">
            {headings.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={cn(
                    "block rounded-sm py-1 text-sm transition-colors hover:text-[var(--article-accent,var(--color-lime))]",
                    item.level === 3 ? "pl-4 text-muted" : "text-paper/90",
                  )}
                >
                  {item.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </details>
    );
  }

  return (
    <aside aria-label="On this page" className="hidden xl:block border-l border-paper/12 pl-5">
      <p className="eyebrow mb-3">On this page</p>
      <ul className="space-y-2 text-sm">
        {headings.map((item) => {
          const active = activeId === item.id;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                style={active ? { color: "var(--article-accent, var(--color-lime))" } : undefined}
                className={cn(
                  "block leading-snug transition-colors",
                  item.level === 3 ? "pl-3 text-xs" : "",
                  active ? "font-medium" : "text-muted hover:text-paper",
                )}
              >
                {item.text}
              </a>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

// The renderer computes headings once per doc; the inline `:::toc` block reads
// them from this provider so tiptap-renderer can stay a Server Component.
const HeadingsContext = createContext<ArticleHeading[]>([]);

export function ArticleHeadingsProvider({
  headings,
  children,
}: {
  headings: ArticleHeading[];
  children: React.ReactNode;
}) {
  return <HeadingsContext.Provider value={headings}>{children}</HeadingsContext.Provider>;
}

export function InlineToc() {
  const headings = useContext(HeadingsContext);
  if (headings.length < 2) return null;
  return (
    <nav
      aria-label="Table of contents"
      className="article-panel my-6 rounded-lg border px-4 py-3.5"
    >
      <p className="eyebrow mb-3">In this article</p>
      <ul className="space-y-1.5">
        {headings.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className={
                item.level === 3
                  ? "block rounded-sm py-1 pl-4 text-sm text-muted transition-colors hover:text-[var(--article-accent,var(--color-lime))]"
                  : "block rounded-sm py-1 text-sm text-paper/90 transition-colors hover:text-[var(--article-accent,var(--color-lime))]"
              }
            >
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
