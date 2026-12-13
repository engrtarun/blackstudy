import Link from "next/link";
import { cn } from "@/lib/utils";

// Phone catalogue tabs, mirroring the Prime app's pill strip. They are real
// destination links (the same top-level routes as the desktop quick nav), not
// in-page filters, so the strip never dead-ends.
const TABS = [
  { href: "/feed", label: "Feed" },
  { href: "/articles", label: "Articles" },
  { href: "/subjects", label: "Subjects" },
  { href: "/library", label: "Library" },
  { href: "/exams", label: "Exams" },
  { href: "/courses", label: "Programmes" },
];

/**
 * Phone-only tab strip under the custom top bar. It sits above the billboard
 * and scrolls away with it — the top bar and bottom dock keep owning the
 * persistent chrome. Hidden at lg+, where the desktop quick nav takes over.
 */
export function FeedMobileTabs() {
  return (
    <nav aria-label="Feed sections" className="lg:hidden">
      <div className="flex snap-x gap-2 overflow-x-auto px-[var(--feed-gutter)] pb-3 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((tab) => {
          const active = tab.href === "/feed";
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 snap-start rounded-full px-3.5 py-1.5 text-[0.82rem] font-semibold transition-colors",
                active
                  ? "bg-lime text-black"
                  : "bg-white/10 text-white/85 hover:bg-white/15 hover:text-white",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
