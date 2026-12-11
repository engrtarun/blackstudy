"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { NavLinks } from "@/components/nav-links";
import { SearchLauncher } from "@/components/search-dialog";
import { CourseSelect } from "@/components/course-select";
import { SidebarAccountBox } from "@/components/user-account-menu";
import { Wordmark } from "@/components/wordmark";
import { communityNav, projectNav } from "@/lib/nav";

// Primary page switches live in the bottom tab bar; the drawer keeps
// everything else (including Saved bookmarks) so it stays one short scroll.
const drawerNav = [{ href: "/calendar", label: "Calendar" }, ...communityNav];

export function MobileMenu({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const previousPath = useRef(pathname);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Account switching is a server action, so the drawer does not get a click
  // handler on the switch form. Close it once the route actually changes.
  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    onClose();
  }, [pathname, onClose]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label="Site menu"
      className="ml-0 mr-auto h-dvh max-h-none w-[min(88vw,22rem)] border-r border-line bg-forest p-0 text-paper backdrop:bg-ink/80 backdrop:backdrop-blur-sm"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <Link href="/" onClick={onClose} className="wordmark inline-flex items-center">
            <Wordmark className="block h-[24px] w-auto" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="rounded-sm border border-line p-2 text-muted hover:text-paper"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mb-6">
            <SearchLauncher className="w-full justify-start" />
          </div>
          <div className="mb-6">
            <p className="eyebrow mb-2 px-3">Course</p>
            <CourseSelect variant="row" />
          </div>
          <p className="eyebrow mb-2 px-3">Community</p>
          <NavLinks items={drawerNav} onNavigate={onClose} />
          <p className="eyebrow mb-2 mt-7 px-3">Project</p>
          <NavLinks items={projectNav} onNavigate={onClose} />
        </div>
        <div className="space-y-4 border-t border-line px-5 py-4">
          <SidebarAccountBox onNavigate={onClose} />
          <div className="flex flex-wrap items-center gap-4 border-t border-line pt-3">
            <Link href="/developer" onClick={onClose} className="inline-flex min-h-10 items-center text-sm text-lime hover:text-paper">
              Developer
            </Link>
            <Link href="/docs" onClick={onClose} className="inline-flex min-h-10 items-center text-sm text-muted hover:text-paper">
              Docs
            </Link>
          </div>
        </div>
      </div>
    </dialog>
  );
}
