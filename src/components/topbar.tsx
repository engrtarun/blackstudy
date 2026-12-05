"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Search } from "lucide-react";
import { AiButton } from "@/components/ai-button";
import { SearchLauncher } from "@/components/search-dialog";
import { buttonStyles } from "@/components/ui/button";
import { sectionLabel } from "@/lib/nav";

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
      className="rise flex h-9 w-28 shrink-0 items-center gap-2 rounded-full border border-line bg-forest/60 px-3 transition-colors focus-within:border-lime/60 sm:w-60"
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

export function Topbar() {
  const pathname = usePathname();
  // Start hidden: the server cannot know whether a page search field exists.
  // The first measurement decides, so two fields are never painted together.
  // The stored pathname keeps a compact field from a previous route out of
  // the first frame after navigation.
  const [pageSearch, setPageSearch] = useState({ path: pathname, visible: true });
  const showCompact = pageSearch.path === pathname && !pageSearch.visible;

  // One rule for every page: the compact field exists only while no other
  // search field is on screen. This covers the hero, the library list filter
  // and any future page-level search. A field is "on screen" even while it
  // slides under the translucent bar, so the swap waits until the page field
  // is fully above the viewport — otherwise both read as search boxes.
  useEffect(() => {
    let frame = 0;

    const measure = () => {
      frame = 0;
      // A modal search is its own frame. Keep the compact field out of it so
      // the dialog is the only search affordance while it is open.
      if (document.querySelector('dialog[aria-label="Search the library"][open]')) {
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
    <header className="sticky top-0 z-30 border-b border-line bg-ink/85 backdrop-blur-md">
      <div className="flex h-14 items-center gap-3 px-4 md:px-8">
        <p className="label flex items-center gap-2 text-paper">
          <Link
            href="/"
            className="wordmark -my-2 py-2 transition-colors hover:text-lime"
          >
            BlackStudy
          </Link>
          <span aria-hidden className="hidden text-line sm:inline">
            /
          </span>
          <span className="hidden text-muted sm:inline">
            {sectionLabel(pathname)}
          </span>
        </p>
        <div className="ml-auto flex items-center gap-2">
          {showCompact ? <CompactSearch /> : null}
          {/* The old search launcher is now the AI shortcut — the reference
              glass button lives in its own component (five colour orbs —
              Indian flag + site accents — drifting behind a frosted pill).
              Shown at every width and at every scroll position: it used to
              hide behind the compact search field on phones, which made it
              vanish on scroll. The compact field itself yields instead
              (narrower on phones), search survives on "/" and in More. */}
          <AiButton />
          {/* Keeps the search dialog and its "/" shortcut alive, invisibly. */}
          <SearchLauncher shortcut className="hidden" />
          <Link href="/contribute" className={buttonStyles({ size: "sm", className: "hidden sm:inline-flex" })}>
            Share a link
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </header>
  );
}
