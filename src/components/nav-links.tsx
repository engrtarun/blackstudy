"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/lib/nav";

export function NavLinks({
  items,
  onNavigate,
  className,
}: {
  items: NavItem[];
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <ul className={cn("space-y-0.5", className)}>
      {items.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex items-center justify-between rounded-sm border-l-2 py-1.5 pl-3 pr-2 text-[0.875rem] transition-colors",
                active
                  ? "border-lime bg-card text-paper"
                  : "border-transparent text-muted hover:border-line hover:bg-card/60 hover:text-paper",
              )}
            >
              <span>{item.label}</span>
              {active ? (
                <span aria-hidden className="size-1 rounded-full bg-lime" />
              ) : (
                <span
                  aria-hidden
                  className="font-mono text-[0.625rem] text-line opacity-0 transition-opacity group-hover:opacity-100"
                >
                  →
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
