"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Keyboard, X } from "lucide-react";

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["/"], label: "Focus search" },
  { keys: ["?"], label: "Toggle keyboard shortcuts" },
  { keys: ["j", "k"], label: "Scroll down / up" },
  { keys: ["t"], label: "Scroll to top" },
  { keys: ["g", "h"], label: "Go to Home" },
  { keys: ["g", "f"], label: "Go to Feed" },
  { keys: ["g", "a"], label: "Go to Articles" },
  { keys: ["g", "e"], label: "Go to Exams" },
  { keys: ["g", "c"], label: "Go to Calendar" },
  { keys: ["g", "v"], label: "Go to Your activity" },
  { keys: ["g", "r"], label: "Go to Report a problem" },
  { keys: ["g", "w"], label: "Write new article" },
];

const GO_MAP: Record<string, string> = {
  h: "/",
  f: "/feed",
  a: "/articles",
  e: "/exams",
  c: "/calendar",
  v: "/activity",
  r: "/report",
  w: "/write",
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

/**
 * YouTube & Firefox inspired global keyboard shortcuts: `/` focuses search,
 * `j`/`k` scroll, `g` + letter navigates quickly, and `?` opens this legend.
 */
export function GlobalShortcuts() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const gPendingRef = useRef(false);
  const gTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const clearG = () => {
      gPendingRef.current = false;
      if (gTimerRef.current !== null) {
        window.clearTimeout(gTimerRef.current);
        gTimerRef.current = null;
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === "Escape") {
        setOpen(false);
        clearG();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        return;
      }

      if (isEditableTarget(event.target)) return;

      // Second key after `g`
      if (gPendingRef.current) {
        const dest = GO_MAP[event.key.toLowerCase()];
        clearG();
        if (dest) {
          event.preventDefault();
          router.push(dest);
        }
        return;
      }

      if (event.key === "?") {
        event.preventDefault();
        setOpen((prev) => !prev);
        return;
      }

      if (event.key === "/") {
        const searchInput = document.querySelector<HTMLInputElement>(
          'input[type="search"]:not([disabled]), input[name="q"]:not([disabled])',
        );
        event.preventDefault();
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        } else {
          router.push("/articles");
        }
        return;
      }

      if (event.key === "g") {
        gPendingRef.current = true;
        gTimerRef.current = window.setTimeout(clearG, 1200);
        return;
      }

      if (event.key === "j") {
        window.scrollBy({ top: 320, behavior: "smooth" });
      } else if (event.key === "k") {
        window.scrollBy({ top: -320, behavior: "smooth" });
      } else if (event.key === "t") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearG();
    };
  }, [router]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Close shortcuts"
        onClick={() => setOpen(false)}
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
      />
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-line bg-[#111512] text-paper shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-2">
            <Keyboard className="size-4 text-lime" aria-hidden />
            <h2 id="shortcuts-dialog-title" className="text-sm font-bold">
              Keyboard shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close shortcuts"
            className="grid size-7 place-items-center rounded-md text-muted hover:bg-card hover:text-paper"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <ul className="max-h-[70vh] divide-y divide-line overflow-y-auto px-5 py-2">
          {SHORTCUTS.map((item) => (
            <li
              key={item.label}
              className="flex items-center justify-between gap-3 py-2.5 text-xs"
            >
              <span className="text-paper/85">{item.label}</span>
              <span className="flex items-center gap-1">
                {item.keys.map((key) => (
                  <kbd
                    key={key}
                    className="rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-lime"
                  >
                    {key}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
