import { SiteFooter } from "@/components/site-footer";
import { SiteSidebar } from "@/components/site-sidebar";
import { Topbar } from "@/components/topbar";
import { BottomTabBar } from "@/components/bottom-tab-bar";

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-lime focus:px-4 focus:py-2 focus:text-sm focus:text-ink"
      >
        Skip to content
      </a>
      <SiteSidebar />
      {/* pb-14 clears the fixed bottom tab bar on phones */}
      <div className="flex min-h-dvh min-w-0 flex-col pb-14 lg:pb-0">
        <Topbar />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </div>
      <BottomTabBar />
    </div>
  );
}
