"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, FileText, Home, LayoutGrid, User } from "lucide-react";
import { useAuthUser } from "@/components/user-account-menu";
import { AvatarCycle } from "@/components/ui/avatar-cycle";
import { cn, initials } from "@/lib/utils";

type TabId = "home" | "feed" | "articles" | "exams" | "profile";

// Library left the phone dock when Feed took its slot. These routes no longer
// own a tab, so the spotlight stays off instead of lighting Home for them.
const LIBRARY_PATHS = [
  "/library",
  "/notes",
  "/papers",
  "/videos",
  "/resources",
  "/subjects",
  "/courses",
];
const PROFILE_PATHS = ["/u/", "/dashboard", "/write", "/login", "/signup", "/accounts"];

function resolveActiveTab(pathname: string, username?: string): TabId | null {
  // The calendar is an immersive route; the dock offers a way out but no tab
  // owns it, so don't mark Home active and swallow the Home tap into a scroll.
  if (pathname === "/calendar") return null;
  if (pathname === "/") return "home";
  if (pathname === "/feed") return "feed";
  if (LIBRARY_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  if (pathname === "/articles" || pathname.startsWith("/articles/")) return "articles";
  if (pathname === "/exams" || pathname.startsWith("/exams/")) return "exams";
  if (
    (username && pathname.startsWith(`/u/${username}`)) ||
    PROFILE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  ) {
    return "profile";
  }
  return "home";
}

// Preserves last spotlight index across remounts so even layout reloads slide
// cleanly from the previous tab instead of snapping immediately.
let lastDockIndex: number | null = null;

/**
 * Phone-only floating pill navigation bar using the exact Lucide SVG set from
 * desktop SiteSidebar (Home, LayoutGrid, FileText, ClipboardCheck + circular
 * Profile DP). Uses optimistic tap targeting + 260ms ease-out translate3d inside
 * the 5-column list so the spotlight cone glides immediately on tap.
 */
export function BottomTabBar() {
  const pathname = usePathname();
  const user = useAuthUser();

  const routeTab = resolveActiveTab(pathname, user?.username);
  // The calendar is the only route whose dock floats over a pale blue sheet;
  // give its icons a crisper edge there without touching the rest of the site.
  const isCalendarDock = pathname === "/calendar";
  const profileHref = user ? `/u/${user.username}` : "/login";
  const unreadCount = user?.unreadNotifications ?? 0;

  const items: { id: TabId; href: string; label: string }[] = [
    { id: "home", href: "/", label: "Home" },
    { id: "feed", href: "/feed", label: "Feed" },
    { id: "articles", href: "/articles", label: "Articles" },
    { id: "exams", href: "/exams", label: "Exams" },
    { id: "profile", href: profileHref, label: user ? `Profile (@${user.username})` : "Profile" },
  ];

  const [optimisticSelection, setOptimisticSelection] = useState<{
    tab: TabId;
    path: string;
  } | null>(null);
  const activeTab =
    optimisticSelection && optimisticSelection.path === pathname
      ? optimisticSelection.tab
      : routeTab;
  const targetIndex = activeTab
    ? Math.max(
        0,
        items.findIndex((i) => i.id === activeTab),
      )
    : 0;

  // If component remounted (e.g., cross-layout jump), begin from lastDockIndex
  // then animate smoothly on the next frame to targetIndex.
  const [renderedIndex, setRenderedIndex] = useState<number>(() =>
    lastDockIndex !== null ? lastDockIndex : targetIndex,
  );

  // Safety fallback if a tap navigation gets cancelled before pathname changes.
  useEffect(() => {
    if (!optimisticSelection) return;
    const id = window.setTimeout(() => setOptimisticSelection(null), 2400);
    return () => window.clearTimeout(id);
  }, [optimisticSelection]);

  useEffect(() => {
    if (renderedIndex === targetIndex) {
      lastDockIndex = targetIndex;
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      setRenderedIndex(targetIndex);
      lastDockIndex = targetIndex;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [renderedIndex, targetIndex]);

  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div
        data-calendar-dock={isCalendarDock ? "" : undefined}
        className="pointer-events-auto relative mx-auto flex h-[60px] w-full max-w-[440px] items-center overflow-hidden rounded-full border border-white/[0.14] bg-[#131714]/90 px-2.5 backdrop-blur-xl shadow-[0_16px_36px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.07)]"
      >
        <ul className="relative flex h-full w-full items-center">
          {/* Exact 1/5 width sliding carrier synced on tap + GPU translate3d */}
          {activeTab !== null ? (
            <li
              aria-hidden="true"
              className="bs-dock-spotlight-track pointer-events-none absolute inset-y-0 left-0 z-[1] flex w-1/5 list-none justify-center"
              style={{ transform: `translate3d(${renderedIndex * 100}%, 0, 0)` }}
            >
              <div className="relative h-full w-[84px] shrink-0">
                <span className="bs-dock-spotlight-beam absolute inset-0" />
                <span className="absolute left-1/2 top-0 h-[4px] w-[34px] -translate-x-1/2 rounded-b-[4px] bg-lime shadow-[0_2px_10px_rgba(200,241,105,0.72)]" />
              </div>
            </li>
          ) : null}

          {items.map((item) => {
            const active = item.id === activeTab;
            const iconProps = {
              className: isCalendarDock ? "size-[22px]" : "size-[21px]",
              strokeWidth: isCalendarDock
                ? active
                  ? 2.35
                  : 2.05
                : active
                  ? 2.15
                  : 1.85,
              vectorEffect: "non-scaling-stroke" as const,
              "aria-hidden": true as const,
            };
            const tabContent = (
              <>
                <span className="sr-only">{item.label}</span>

                <span
                  className={cn(
                    "bs-dock-icon inline-flex items-center justify-center transition-transform duration-200 ease-out motion-reduce:transition-none",
                    active && "bs-dock-icon-active",
                  )}
                >
                  {item.id === "home" ? <Home {...iconProps} /> : null}
                  {item.id === "feed" ? <LayoutGrid {...iconProps} /> : null}
                  {item.id === "articles" ? <FileText {...iconProps} /> : null}
                  {item.id === "exams" ? <ClipboardCheck {...iconProps} /> : null}

                  {item.id === "profile" ? (
                    user ? (
                      <span
                        className={cn(
                          "relative flex size-[26px] items-center justify-center rounded-full transition-shadow",
                          active ? "ring-2 ring-lime ring-offset-2 ring-offset-[#131714]" : isCalendarDock ? "ring-1 ring-paper/60" : "ring-1 ring-paper/45",
                        )}
                      >
                        {user.avatarUrl ? (
                          <AvatarCycle src={user.avatarUrl} secondarySrc={user.avatarUrlSecondary} alt={user.name} className="size-full rounded-full" />
                        ) : (
                          <span className="flex size-full items-center justify-center rounded-full bg-forest font-mono text-[0.62rem] font-semibold text-lime">{initials(user.name)}</span>
                        )}
                        {unreadCount > 0 ? <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-[#131714] bg-lime" /> : null}
                      </span>
                    ) : (
                      <span className={cn("flex size-[26px] items-center justify-center rounded-full border transition-colors", active ? "border-lime bg-lime/15 text-lime" : "border-paper/45 text-paper/75")}>
                        <User
                          className={isCalendarDock ? "size-[17px]" : "size-4"}
                          strokeWidth={
                            isCalendarDock
                              ? active
                                ? 2.35
                                : 2.05
                              : active
                                ? 2.15
                                : 1.85
                          }
                          aria-hidden="true"
                        />
                      </span>
                    )
                  ) : null}
                </span>
              </>
            );

            return (
              <li key={item.id} className="relative z-[2] h-full flex-1">
                <Link
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    title={item.label}
                    onPointerDown={() => {
                      if (item.id !== activeTab) setOptimisticSelection({ tab: item.id, path: pathname });
                    }}
                    onClick={(e) => {
                      if (item.id === routeTab && window.scrollY > 40) {
                        e.preventDefault();
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }
                    }}
                    className={cn("flex h-full w-full items-center justify-center transition-colors duration-200 active:[&>span]:scale-[0.88] motion-reduce:active:[&>span]:scale-100", active ? "text-lime" : isCalendarDock ? "text-paper/90 hover:text-paper" : "text-paper/75 hover:text-paper")}
                  >
                    {tabContent}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
