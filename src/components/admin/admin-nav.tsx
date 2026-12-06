"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Overview", exact: true },
  { href: "/admin/contributions", label: "Contributions" },
  { href: "/admin/articles", label: "Articles" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/resources", label: "Resources" },
  { href: "/admin/subjects", label: "Subjects" },
  { href: "/admin/exams", label: "Exams" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/seo", label: "Search" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex flex-wrap gap-1">
      {links.map((link) => {
        const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-sm px-3 py-1.5 text-xs transition-colors",
              active ? "bg-card text-lime" : "text-muted hover:text-paper",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
