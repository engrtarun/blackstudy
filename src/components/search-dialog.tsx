"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";

const quickLinks = [
  { label: "Semester 3", href: "/library?semester=3" },
  { label: "Previous-year papers", href: "/papers" },
  { label: "Notes", href: "/notes" },
  { label: "Videos", href: "/videos" },
];

export function SearchDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => inputRef.current?.focus());
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim().slice(0, 80);
    onClose();
    router.push(term ? `/library?q=${encodeURIComponent(term)}` : "/library");
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      aria-label="Search the library"
      className="w-[min(92vw,42rem)] rounded-lg border border-line bg-forest p-0 text-paper shadow-2xl backdrop:bg-ink/80 backdrop:backdrop-blur-sm"
    >
      <form onSubmit={submit} className="border-b border-line p-4">
        <div className="flex items-center gap-3">
          <Search className="size-4 text-muted" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={80}
            placeholder="Search titles, topics, chapters…"
            aria-label="Search query"
            className="h-10 min-w-0 flex-1 bg-transparent text-base text-paper outline-none placeholder:text-muted/70"
          />
          <button
            type="submit"
            className="label inline-flex h-8 items-center gap-1.5 rounded-sm bg-lime px-3 text-ink"
          >
            Search
            <ArrowRight className="size-3.5" aria-hidden />
          </button>
        </div>
      </form>
      <div className="p-3">
        <p className="label px-3 py-2 text-muted">Jump to</p>
        <ul>
          {quickLinks.map((link) => (
            <li key={link.href}>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push(link.href);
                }}
                className="flex w-full items-center justify-between rounded-sm px-3 py-2.5 text-left text-sm text-muted transition-colors hover:bg-card hover:text-paper"
              >
                {link.label}
                <ArrowRight className="size-3.5 opacity-50" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 border-t border-line px-3 pt-3 text-xs text-muted/70">
          Press <kbd className="font-mono text-paper">Esc</kbd> to close. Search matches titles,
          descriptions, chapters, tags, and subject names.
        </p>
      </div>
    </dialog>
  );
}

export function SearchLauncher({
  shortcut = false,
  className,
}: {
  shortcut?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!shortcut) return;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;
      if (typing) return;
      if (event.key === "/" || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")) {
        event.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shortcut]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search the library"
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-sm border border-line px-3 text-muted transition-colors hover:border-paper/40 hover:text-paper",
          className,
        )}
      >
        <Search className="size-4" aria-hidden />
        <span className="label hidden md:inline">Search</span>
        {shortcut ? (
          <kbd className="ml-2 hidden rounded-xs border border-line bg-card px-1.5 py-0.5 font-mono text-[0.625rem] text-muted md:inline">
            /
          </kbd>
        ) : null}
      </button>
      <SearchDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}
