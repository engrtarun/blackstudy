"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, FileText, Home, LayoutGrid, Menu, type LucideIcon } from "lucide-react";
import { MobileMenu } from "@/components/mobile-menu";
import { cn } from "@/lib/utils";

const tabs: { href: string; label: string; icon: LucideIcon; exact?: boolean }[] = [
  { href: "/", label: "Home", icon: Home, exact: true },
  { href: "/library", label: "Library", icon: LayoutGrid },
  { href: "/exams", label: "Exams", icon: CalendarDays },
  { href: "/articles", label: "Articles", icon: FileText },
];

/**
 * Phone-only thumb navigation. The hamburger drawer keeps the secondary
 * links; these four plus "More" cover every primary page switch, so no
 * one has to reach for the top-left corner mid-scroll.
 */
export function BottomTabBar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className="mx-auto flex max-w-lg">
          {tabs.map((tab) => {
            const active = tab.exact
              ? pathname === tab.href
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <li key={tab.href} className="flex-1">
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-12 flex-col items-center justify-center gap-1 px-1 py-2 text-[0.6875rem] font-medium transition-colors",
                    active ? "text-lime" : "text-muted hover:text-paper",
                  )}
                >
                  <tab.icon className="size-4.5" aria-hidden />
                  {tab.label}
                </Link>
              </li>
            );
          })}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="More navigation"
              className="flex min-h-12 w-full flex-col items-center justify-center gap-1 px-1 py-2 text-[0.6875rem] font-medium text-muted transition-colors hover:text-paper"
            >
              <Menu className="size-4.5" aria-hidden />
              More
            </button>
          </li>
        </ul>
      </nav>
      <MobileMenu open={open} onClose={() => setOpen(false)} />
    </>
  );
}
