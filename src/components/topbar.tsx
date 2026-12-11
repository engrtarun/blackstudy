"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, Search } from "lucide-react";
import { AiButton } from "@/components/ai-button";
import { MobileMenu } from "@/components/mobile-menu";
import { SearchLauncher } from "@/components/search-dialog";
import { LiquidThemeToggle } from "@/components/theme/liquid-theme-toggle";
import { TopbarAccountActions } from "@/components/user-account-menu";
import { Wordmark } from "@/components/wordmark";
import { sectionLabel } from "@/lib/nav";
import { cn } from "@/lib/utils";

/**
 * Sticky search fallback. Exactly one search field may be on screen at a
 * time: while the page's own field is visible (the home hero, the library
 * list filter, …) the bar stays quiet; once it is fully gone, this compact
 * field takes its place. Plain GET form, so it works without JavaScript.
 */
function CompactSearch() {
  const inputId = useId();
  return (
    <form
      method="get"
      action="/library"
      role="search"
      aria-label="Search the library"
      className="rise flex h-9 w-[64px] shrink-0 items-center gap-1 rounded-full border border-line bg-forest/60 px-2 transition-colors focus-within:border-lime/60 sm:w-60 sm:gap-2 sm:px-3"
    >
      <Search className="size-3.5 shrink-0 text-muted" aria-hidden />
      <label htmlFor={inputId} className="sr-only">
        Search the library
      </label>
      <input
        id={inputId}
        type="search"
        name="q"
        maxLength={80}
        placeholder="Search"
        className="min-w-0 flex-1 bg-transparent text-sm text-paper outline-none placeholder:text-muted"
      />
    </form>
  );
}

export function Topbar({
  railVisible = true,
}: {
  railVisible?: boolean;
}) {
  const pathname = usePathname();
  // Start hidden: the server cannot know whether a page search field exists.
  // The first measurement decides, so two fields are never painted together.
  // The stored pathname keeps a compact field from a previous route out of
  // the first frame after navigation.
  const [pageSearch, setPageSearch] = useState({ path: pathname, visible: true });
  const [menuOpen, setMenuOpen] = useState(false);
  // /feed morphs its chrome: a flush gradient bar over the billboard at the
  // top, then a floating glass pill once the wall scrolls under it.
  const [scrolled, setScrolled] = useState(false);
  const showCompact = pageSearch.path === pathname && !pageSearch.visible;
  // The theme switch joins the topbar only on the home page and public
  // profiles. It is a desktop control; the wrapper + CSS guard keep it off
  // phones entirely.
  const showThemeToggle =
    pathname === "/" || pathname === "/u" || pathname.startsWith("/u/");

  // One rule for every page: the compact field exists only while no other
  // search field is on screen. This covers the hero, the library list filter
  // and any future page-level search. A field is "on screen" even while it
  // slides under the translucent bar, so the swap waits until the page field
  // is fully above the viewport — otherwise both read as search boxes.
  useEffect(() => {
    let frame = 0;

    const measure = () => {
      frame = 0;
      setScrolled(window.scrollY > 12);
      // A modal search is its own frame. Keep the compact field out of it so
      // the dialog is the only search affordance while it is open.
      if (document.querySelector('dialog[aria-label^="Search"][open]')) {
        setPageSearch((current) =>
          current.path === pathname && current.visible
            ? current
            : { path: pathname, visible: true },
        );
        return;
      }
      const fields = document.querySelectorAll<HTMLElement>(
        'input[type="search"], form[role="search"] input',
      );
      let visible = false;
      for (const field of fields) {
        if (field.closest("header, dialog, [aria-hidden='true']")) continue;
        const style = window.getComputedStyle(field);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const rect = field.getBoundingClientRect();
        if (
          rect.width > 1 &&
          rect.height > 1 &&
          rect.bottom > 0 &&
          rect.top < window.innerHeight
        ) {
          visible = true;
          break;
        }
      }
      setPageSearch((current) =>
        current.path === pathname && current.visible === visible
          ? current
          : { path: pathname, visible },
      );
    };

    const schedule = () => {
      if (frame === 0) frame = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // Library filters and empty states mount/unmount their field after load.
    const mutations = new MutationObserver(schedule);
    mutations.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "hidden", "aria-hidden", "open"],
    });
    return () => {
      if (frame !== 0) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      mutations.disconnect();
    };
  }, [pathname]);

  return (
    <header
      data-scrolled={scrolled ? "true" : "false"}
      className="site-topbar sticky top-0 z-30 w-full max-w-full overflow-x-clip border-b border-line bg-ink/85 backdrop-blur-md"
    >
      <div className="flex h-14 min-w-0 items-center gap-2 px-3 sm:gap-3 sm:px-4 md:px-8">
        <p className="label flex items-center gap-2 text-paper">
          <Link
            href="/"
            className="wordmark -my-2 inline-flex items-center py-2 transition-colors hover:text-lime"
          >
            <Wordmark className="block h-[27px] w-auto" />
          </Link>
          {pathname !== "/" ? (
            <>
              <span aria-hidden className="hidden text-line sm:inline">
                /
              </span>
              <span className="hidden text-muted sm:inline">
                {sectionLabel(pathname)}
              </span>
            </>
          ) : null}
        </p>

        {!railVisible ? (
          <nav aria-label="Quick navigation" className="ml-3 hidden items-center gap-1 lg:flex">
            {[
              { href: "/", label: "Home", exact: true },
              { href: "/feed", label: "Feed" },
              { href: "/articles", label: "Articles" },
              { href: "/subjects", label: "Subjects" },
            ].map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-sm px-2.5 py-1 text-xs transition-colors",
                    active
                      ? "bg-card text-lime"
                      : "text-muted hover:text-paper",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        ) : null}
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {showCompact ? <CompactSearch /> : null}
          {showThemeToggle ? (
            <span className="hidden lg:inline-flex">
              <LiquidThemeToggle />
            </span>
          ) : null}
          {/* The old search launcher is now the AI shortcut — the reference
              glass button lives in its own component (five colour orbs —
              Indian flag + site accents — drifting behind a frosted pill).
              It opens the subscription page now, not Duck.ai. Shown at every
              width and at every scroll position: it used to hide behind the
              compact search field on phones, which made it vanish on scroll.
              The compact field itself yields instead (narrower on phones). */}
          <AiButton href="/subscription" external={false} />
          {/* Keeps the search dialog and its "/" shortcut alive, invisibly. */}
          <SearchLauncher shortcut className="hidden" />
          <TopbarAccountActions />
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="More navigation"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-forest/70 text-paper transition-colors hover:border-lime/60 hover:text-lime lg:hidden"
          >
            <Menu className="size-4" aria-hidden />
          </button>
        </div>
      </div>
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </header>
  );
}
