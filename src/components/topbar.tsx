"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu } from "lucide-react";
import { MobileMenu } from "@/components/mobile-menu";
import { SearchLauncher } from "@/components/search-dialog";
import { buttonStyles } from "@/components/ui/button";
import { sectionLabel } from "@/lib/nav";

export function Topbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-ink/85 backdrop-blur-md">
      <div className="flex h-14 items-center gap-3 px-4 md:px-8">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="rounded-sm border border-line p-2 text-muted hover:text-paper lg:hidden"
        >
          <Menu className="size-4" aria-hidden />
        </button>
        <p className="label hidden items-center gap-2 text-muted sm:flex">
          <span className="text-paper">BlackStudy</span>
          <span aria-hidden className="text-line">/</span>
          <span>{sectionLabel(pathname)}</span>
        </p>
        <div className="ml-auto flex items-center gap-2">
          <SearchLauncher shortcut />
          <Link href="/contribute" className={buttonStyles({ size: "sm", className: "hidden sm:inline-flex" })}>
            Contribute
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
      <MobileMenu open={open} onClose={() => setOpen(false)} />
    </header>
  );
}
