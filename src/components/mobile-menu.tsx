"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { NavLinks } from "@/components/nav-links";
import { SearchLauncher } from "@/components/search-dialog";
import { catalogNav, communityNav, projectNav, semesterLinks } from "@/lib/nav";

export function MobileMenu({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label="Site menu"
      className="ml-0 mr-auto h-dvh max-h-none w-[min(88vw,22rem)] border-r border-line bg-forest p-0 text-paper backdrop:bg-ink/80 backdrop:backdrop-blur-sm"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <Link href="/" onClick={onClose} className="font-serif text-xl tracking-tight">
            BlackStudy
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
          <p className="label mb-2 px-3 text-muted/70">Catalog</p>
          <NavLinks items={catalogNav} onNavigate={onClose} />
          <p className="label mb-2 mt-7 px-3 text-muted/70">Community</p>
          <NavLinks items={communityNav} onNavigate={onClose} />
          <p className="label mb-2 mt-7 px-3 text-muted/70">Project</p>
          <NavLinks items={projectNav} onNavigate={onClose} />
          <div className="mt-8 border-t border-line pt-5">
            <p className="label mb-3 px-3 text-muted/70">Semesters</p>
            <div className="grid grid-cols-3 gap-2 px-1">
              {semesterLinks.map((semester) => (
                <Link
                  key={semester}
                  href={`/library?semester=${semester}`}
                  onClick={onClose}
                  className="rounded-sm border border-line px-2 py-2 text-center font-mono text-xs text-muted hover:border-paper/40 hover:text-paper"
                >
                  {String(semester).padStart(2, "0")}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <div className="border-t border-line px-5 py-4">
          <Link href="/admin" onClick={onClose} className="label text-muted hover:text-paper">
            Admin
          </Link>
        </div>
      </div>
    </dialog>
  );
}
