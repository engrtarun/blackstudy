"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/feed", label: "Feed hero" },
  { href: "/admin/contributions", label: "Contributions" },
  { href: "/admin/articles", label: "Articles" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/integrations", label: "Integrations" },
  { href: "/admin/access", label: "Access" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/resources", label: "Resources" },
  { href: "/admin/subjects", label: "Subjects" },
  { href: "/admin/exams", label: "Exams" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/seo", label: "Search" },
  { href: "/admin/ops", label: "Ops" },
  { href: "/admin/audit", label: "Audit" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="-mx-1 flex max-w-full gap-1 overflow-x-auto px-1">
      {links.map((link) => {
        const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 border-b-2 px-2.5 py-2 text-xs transition-colors",
              active
                ? "border-lime text-lime"
                : "border-transparent text-muted hover:text-paper",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
