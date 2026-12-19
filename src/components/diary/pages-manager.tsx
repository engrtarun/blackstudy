"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  LayoutList,
  ListOrdered,
  Save,
  Scissors,
  Undo2,
} from "lucide-react";
import { reorderDiaryPages } from "@/lib/actions/diary";
import { cn } from "@/lib/utils";

export type DiaryPageItem = {
  id: string;
  title: string;
  pageNumber: number | null;
  entryDate: string;
  mood: string | null;
  tags: string[];
  excerpt: string;
  visibility: string;
};

function shortDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(
    new Date(value),
  );
}

/**
 * Reading list and arrange mode share one component so the order the owner
 * drags is the order they just read. Only sealed pages are renumbered; drafts
 * wait for a number and torn pages keep theirs.
 */
export function DiaryPagesManager({
  items,
  tornNumbers,
  canArrange,
}: {
  items: DiaryPageItem[];
  tornNumbers: number[];
  canArrange: boolean;
}) {
  const [mode, setMode] = useState<"read" | "arrange">("read");
  const sealed = useMemo(() => items.filter((item) => item.pageNumber !== null), [items]);
  const drafts = useMemo(() => items.filter((item) => item.pageNumber === null), [items]);
  const readingOrder = useMemo(
    () => [...sealed].sort((a, b) => (a.pageNumber ?? 0) - (b.pageNumber ?? 0)),
    [sealed],
  );
  const [order, setOrder] = useState<string[]>(readingOrder.map((item) => item.id));
  const [history, setHistory] = useState<string[][]>([]);
  const dragStart = useRef<string[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dragging, setDragging] = useState<string | null>(null);
  const byId = useMemo(() => new Map(sealed.map((item) => [item.id, item])), [sealed]);
  const torn = useMemo(() => new Set(tornNumbers), [tornNumbers]);

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function apply(next: string[]) {
    if (next === order) return;
    setHistory((current) => [...current.slice(-19), order]);
    setOrder(next);
  }

  function move(id: string, delta: number) {
    const index = order.indexOf(id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    apply(next);
  }

  function moveSelected(position: "top" | "bottom") {
    if (!selected.size) return;
    const picked = order.filter((id) => selected.has(id));
    const rest = order.filter((id) => !selected.has(id));
    apply(position === "top" ? [...picked, ...rest] : [...rest, ...picked]);
  }

  function dragOver(targetId: string) {
    if (!dragging || dragging === targetId) return;
    setOrder((current) => {
      const from = current.indexOf(dragging);
      const to = current.indexOf(targetId);
      if (from < 0 || to < 0) return current;
      const next = [...current];
      next.splice(from, 1);
      next.splice(to, 0, dragging);
      return next;
    });
  }

  function endDrag() {
    if (dragStart.current && dragStart.current.join() !== order.join()) {
      setHistory((current) => [...current.slice(-19), dragStart.current as string[]]);
    }
    dragStart.current = null;
    setDragging(null);
  }

  return (
    <section aria-label="Pages in your diary" className="mt-8 overflow-hidden rounded-[10px] border border-line bg-card">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line bg-forest/60 px-5 py-4 md:px-6">
        <div>
          <p className="eyebrow">Inside the book</p>
          <h2 className="mt-1 font-serif text-2xl text-paper">
            {items.length} {items.length === 1 ? "page" : "pages"}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {drafts.length
              ? `${sealed.length} sealed · ${drafts.length} draft${drafts.length === 1 ? "" : "s"}`
              : "Page numbers stay put until you arrange them on purpose."}
          </p>
        </div>
        {canArrange && sealed.length > 1 ? (
          <div className="flex rounded-full border border-line bg-ink/30 p-1" role="tablist" aria-label="Page view">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "read"}
              onClick={() => setMode("read")}
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs transition-colors",
                mode === "read" ? "bg-[#ff5624] text-white" : "text-muted hover:text-paper",
              )}
            >
              <LayoutList className="size-3.5" aria-hidden />
              Read
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "arrange"}
              onClick={() => setMode("arrange")}
              className={cn(
                "inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs transition-colors",
                mode === "arrange" ? "bg-[#ff5624] text-white" : "text-muted hover:text-paper",
              )}
            >
              <ListOrdered className="size-3.5" aria-hidden />
              Arrange
            </button>
          </div>
        ) : null}
      </div>

      {mode === "read" ? (
        <div className="divide-y divide-line px-5 md:px-6">
          {tornNumbers.filter((number) => number > (sealed[0]?.pageNumber ?? 0)).length ? (
            <p className="flex items-center gap-2 border-b border-dashed border-line/70 py-2 font-mono text-[10px] uppercase tracking-wider text-muted">
              <Scissors className="size-3" aria-hidden />
              {tornNumbers.filter((number) => number > (sealed[0]?.pageNumber ?? 0)).length === 1
                ? `Page ${Math.max(...tornNumbers)} torn out`
                : `Pages ${tornNumbers
                    .filter((number) => number > (sealed[0]?.pageNumber ?? 0))
                    .sort((a, b) => a - b)
                    .join(", ")} torn out`}
            </p>
          ) : null}
          {sealed.map((entry, index) => {
            const previous = sealed[index - 1];
            const gapNumbers: number[] = [];
            if (previous?.pageNumber && entry.pageNumber) {
              for (let n = previous.pageNumber - 1; n > entry.pageNumber; n -= 1) {
                if (torn.has(n)) gapNumbers.push(n);
              }
            }
            return (
              <div key={entry.id}>
                {gapNumbers.length ? (
                  <p className="flex items-center gap-2 border-b border-dashed border-line/70 py-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                    <Scissors className="size-3" aria-hidden />
                    {gapNumbers.length === 1
                      ? `Page ${gapNumbers[0]} torn out`
                      : `Pages ${gapNumbers.join(", ")} torn out`}
                  </p>
                ) : null}
                <article className="py-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-mono text-xs text-[#ff5624]">
                      Page {entry.pageNumber} · {shortDate(entry.entryDate)}
                    </p>
                    <Link
                      href={`/diary/${entry.id}`}
                      className="text-xs text-muted underline underline-offset-4 hover:text-paper"
                    >
                      Open page
                    </Link>
                  </div>
                  <h3 className="mt-2 font-serif text-2xl text-paper">
                    {entry.title || "Untitled page"}
                    {entry.visibility === "friends" ? (
                      <span className="ml-2 align-middle font-sans text-[11px] font-medium text-[#ff5624]">
                        Friends
                      </span>
                    ) : null}
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-muted">
                    {entry.excerpt}
                  </p>
                  {entry.mood || entry.tags.length ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {entry.mood ? (
                        <span className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">
                          Mood: {entry.mood}
                        </span>
                      ) : null}
                      {entry.tags.map((tag) => (
                        <span key={tag} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </article>
              </div>
            );
          })}
          {drafts.length ? (
            <div className="py-5">
              <p className="eyebrow">Drafts · no number yet</p>
              <div className="mt-3 grid gap-2">
                {drafts.map((entry) => (
                  <Link
                    key={entry.id}
                    href={`/diary/${entry.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-line bg-forest/40 px-3 py-2.5 transition-colors hover:border-[#ff5624]/50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-paper">
                        {entry.title || "Untitled draft"}
                      </span>
                      <span className="block text-[11px] text-muted">{shortDate(entry.entryDate)}</span>
                    </span>
                    <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[10px] uppercase tracking-wider text-muted">
                      Draft
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
          {!items.length ? (
            <p className="py-12 text-center text-sm text-muted">
              Your diary is ready when you are.
            </p>
          ) : null}
        </div>
      ) : (
        <form action={reorderDiaryPages} className="px-4 py-4 md:px-6">
          <input type="hidden" name="order" value={JSON.stringify(order)} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">
              Page 1 is at the top. Drag a page, use the arrows, or tick several and move them
              together.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => moveSelected("top")}
                disabled={!selected.size}
                className="min-h-9 rounded-sm border border-line px-3 text-xs text-paper disabled:opacity-40"
              >
                Move to top
              </button>
              <button
                type="button"
                onClick={() => moveSelected("bottom")}
                disabled={!selected.size}
                className="min-h-9 rounded-sm border border-line px-3 text-xs text-paper disabled:opacity-40"
              >
                Move to bottom
              </button>
              <button
                type="button"
                onClick={() => {
                  const previous = history.at(-1);
                  if (!previous) return;
                  setOrder(previous);
                  setHistory((current) => current.slice(0, -1));
                }}
                disabled={!history.length}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-sm border border-line px-3 text-xs text-paper disabled:opacity-40"
              >
                <Undo2 className="size-3.5" aria-hidden />
                Undo
              </button>
            </div>
          </div>

          <ol className="mt-4 divide-y divide-line rounded-lg border border-line bg-forest/30">
            {order.map((id, index) => {
              const entry = byId.get(id);
              if (!entry) return null;
              const checked = selected.has(id);
              return (
                <li
                  key={id}
                  draggable
                  onDragStart={() => {
                    dragStart.current = order;
                    setDragging(id);
                  }}
                  onDragEnd={endDrag}
                  onDragOver={(event) => {
                    event.preventDefault();
                    dragOver(id);
                  }}
                  className={cn(
                    "flex flex-wrap items-center gap-3 px-3 py-3 transition-colors md:flex-nowrap",
                    dragging === id ? "bg-[#ff5624]/10" : "hover:bg-paper/[0.02]",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggle(id)}
                    aria-pressed={checked}
                    aria-label={`Select page ${entry.pageNumber}`}
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded border",
                      checked ? "border-[#ff5624] bg-[#ff5624] text-white" : "border-line text-transparent",
                    )}
                  >
                    <Check className="size-3.5" aria-hidden />
                  </button>
                  <span className="cursor-grab text-muted active:cursor-grabbing" aria-hidden="true">
                    <GripVertical className="size-4" />
                  </span>
                  <span className="w-14 shrink-0 font-mono text-[11px] text-[#ff5624]">
                    Page {entry.pageNumber}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm text-paper">
                    {entry.title || "Untitled page"}
                  </span>
                  <span className="hidden shrink-0 text-[11px] text-muted sm:block">
                    {shortDate(entry.entryDate)}
                  </span>
                  <span className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => move(id, -1)}
                      disabled={index === 0}
                      aria-label={`Move page ${entry.pageNumber} up`}
                      className="grid size-8 place-items-center rounded border border-line text-muted hover:text-paper disabled:opacity-30"
                    >
                      <ArrowUp className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(id, 1)}
                      disabled={index === order.length - 1}
                      aria-label={`Move page ${entry.pageNumber} down`}
                      className="grid size-8 place-items-center rounded border border-line text-muted hover:text-paper disabled:opacity-30"
                    >
                      <ArrowDown className="size-3.5" aria-hidden />
                    </button>
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] leading-5 text-muted">
              Saving renumbers sealed pages in this order. Torn pages keep their reserved numbers.
            </p>
            <button className="inline-flex min-h-10 items-center gap-2 rounded-sm bg-[#ff5624] px-4 text-sm font-semibold text-ink">
              <Save className="size-4" aria-hidden />
              Save arrangement
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
