"use client";

import { useEffect, useState } from "react";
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
      <details className="mb-7 rounded-lg border border-line bg-forest/40 px-4 py-3 xl:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium text-paper">
          <span className="inline-flex items-center gap-2">
            <ListTree className="size-4 text-lime" aria-hidden />
            In this article ({headings.length} sections)
          </span>
          <ChevronDown className="size-4 text-muted" aria-hidden />
        </summary>
        <nav aria-label="Table of contents" className="mt-3 border-t border-line pt-3">
          <ul className="space-y-1.5">
            {headings.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={cn(
                    "block rounded-sm py-1 text-sm transition-colors hover:text-lime",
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
    <aside aria-label="On this page" className="hidden xl:block">
      <div className="sticky top-24 border-l border-line pl-5">
        <p className="eyebrow mb-3">On this page</p>
        <ul className="space-y-2 text-sm">
          {headings.map((item) => {
            const active = activeId === item.id;
            return (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={cn(
                    "block leading-snug transition-colors",
                    item.level === 3 ? "pl-3 text-xs" : "",
                    active ? "font-medium text-lime" : "text-muted hover:text-paper",
                  )}
                >
                  {item.text}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
