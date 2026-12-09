"use client";

import { usePathname } from "next/navigation";
import { isPortalPath } from "@/lib/portal-routes";
import { cn } from "@/lib/utils";
import { SiteSidebar } from "@/components/site-sidebar";
import { Topbar } from "@/components/topbar";
import { SiteFooter } from "@/components/site-footer";
import { BottomTabBar } from "@/components/bottom-tab-bar";

/**
 * Renders the Instagram-style slim 72px desktop icon rail on all primary and
 * editorial routes while keeping /login and /signup centered full-width.
 * /subscription is the exception: a standalone plan-selection window with no
 * rail, topbar, footer or tab bar, like the reference modal.
 * Developer, API, and Docs routes (/developer, /devloper, /docs, /api-docs)
 * bypass the main BlackStudy chrome so PortalShell can render its isolated
 * orange technical layout, fonts, header, and footer.
 */
export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPortal = isPortalPath(pathname);

  if (isPortal) {
    return (
      <div data-portal-root="" className="min-h-dvh">
        {children}
      </div>
    );
  }

  if (pathname === "/subscription") {
    return (
      <div data-site-root="" className="min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-lime focus:px-4 focus:py-2 focus:text-sm focus:text-ink"
        >
          Skip to content
        </a>
        <main id="main" className="min-h-dvh">
          {children}
        </main>
      </div>
    );
  }

  const isAuthPage = pathname === "/login" || pathname === "/signup";
  const railVisible = !isAuthPage;

  return (
    <div
      data-site-root=""
      className={cn(
        "min-h-dvh",
        railVisible && "lg:grid lg:grid-cols-[72px_minmax(0,1fr)]",
      )}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-lime focus:px-4 focus:py-2 focus:text-sm focus:text-ink"
      >
        Skip to content
      </a>

      <SiteSidebar visible={railVisible} />

      {/* Keep the footer wordmark close to the dock while clearing its safe area. */}
      <div className="flex min-h-dvh min-w-0 flex-col pb-[calc(4rem_+_max(1rem,_env(safe-area-inset-bottom)))] lg:pb-0">
        <Topbar railVisible={railVisible} />
        <main id="main" className="flex-1">
          {children}
        </main>
        {!isAuthPage ? <SiteFooter /> : null}
      </div>

      <BottomTabBar />
    </div>
  );
}
