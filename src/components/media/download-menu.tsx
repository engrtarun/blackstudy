"use client";

import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { ChevronDown, Download, ExternalLink } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DownloadTarget } from "@/lib/video-download/target";

export type DownloadMenuProps = {
  targets: DownloadTarget[];
  label?: string;
  className?: string;
};

/**
 * One button, two downloader choices. The menu opens upward over the player
 * and closes on outside click or Escape. Each item is a plain link: no popup
 * blocker, no async state to get stuck.
 *
 * The trigger is an anchor to the first provider, so the href is real: open in
 * a new tab, middle-click and pre-hydration clicks all work. With JS, a plain
 * left click opens the menu instead of navigating.
 */
export function DownloadMenu({
  targets,
  label = "Download video",
  className,
}: DownloadMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLAnchorElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    menuRef.current
      ?.querySelector<HTMLAnchorElement>("[role='menuitem']")
      ?.focus();

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (targets.length === 0) return null;

  if (targets.length === 1) {
    const target = targets[0];
    return (
      <a
        href={target.href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          buttonStyles({
            variant: "outline",
            size: "sm",
            className: "min-h-10",
          }),
          className,
        )}
      >
        <ExternalLink className="size-3.5" aria-hidden />
        {target.label || label}
      </a>
    );
  }

  return (
    <div ref={rootRef} className={cn("relative inline-flex", className)}>
      <a
        ref={triggerRef}
        href={targets[0].href}
        target="_blank"
        rel="noopener noreferrer"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event: MouseEvent<HTMLAnchorElement>) => {
          if (
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          ) {
            return;
          }
          event.preventDefault();
          setOpen((value) => !value);
        }}
        className={cn(
          buttonStyles({
            variant: "outline",
            size: "sm",
            className: "min-h-10",
          }),
          open && "border-lime/60",
        )}
      >
        <Download className="size-3.5" aria-hidden />
        {label}
        <ChevronDown
          className={cn(
            "size-3.5 transition-transform duration-150",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </a>

      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Choose a downloader"
          className="absolute bottom-full left-0 z-50 mb-2 w-72 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-lg border border-line bg-forest shadow-2xl"
        >
          <p className="border-b border-line px-3 py-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
            Choose a downloader
          </p>
          {targets.map((target) => (
            <a
              key={target.id}
              role="menuitem"
              href={target.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="flex items-start gap-3 border-b border-line/60 px-3 py-3 last:border-b-0 hover:bg-ink/60 focus:bg-ink/60 focus:outline-none"
            >
              <ExternalLink
                className="mt-0.5 size-4 shrink-0 text-lime"
                aria-hidden
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium text-paper">
                  {target.label}
                </span>
                {target.hint ? (
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                    {target.hint}
                  </span>
                ) : null}
              </span>
            </a>
          ))}
          <p className="border-t border-line bg-ink/40 px-3 py-2 text-[11px] leading-relaxed text-muted">
            Third-party site. Use an ad blocker; never sign in there.
          </p>
        </div>
      ) : null}
    </div>
  );
}
