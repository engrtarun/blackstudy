"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { SiteSidebar } from "@/components/site-sidebar";
import { Topbar } from "@/components/topbar";
import { SiteFooter } from "@/components/site-footer";
import { BottomTabBar } from "@/components/bottom-tab-bar";

/**
 * Renders the Instagram-style slim 72px desktop icon rail on all primary and
 * editorial routes while keeping /login and /signup centered full-width.
 * Mobile viewports (< 1024px) retain the sticky Topbar and BottomTabBar.
 */
export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAuthPage = pathname === "/login" || pathname === "/signup";
  const railVisible = !isAuthPage;

  return (
    <div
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

      {/* pb-14 clears the fixed bottom tab bar on phones */}
      <div className="flex min-h-dvh min-w-0 flex-col pb-14 lg:pb-0">
        <Topbar railVisible={railVisible} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </div>

      <BottomTabBar />
    </div>
  );
}
