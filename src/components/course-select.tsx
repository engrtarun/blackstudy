"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { courses, courseById, type CourseId } from "@/lib/courses";
import { setCourse, useCourseSelection } from "@/lib/course-selection";
import { cn } from "@/lib/utils";

/**
 * The course picker. `inline` sits inside the home headline and reads as a
 * word in the sentence — its root is a span, because a div inside the h1 is
 * invalid HTML and breaks hydration. `row` is the field-style version for the
 * More drawer and the sidebar. Both write the same stored choice, so the
 * headline, the drawer and the subject cards stay in step. Picking the course
 * that is already on clears it.
 *
 * While nothing is picked, the lime rule under the word pulses and the
 * chevron bobs on a loop — the slot keeps inviting a tap until the user
 * chooses, then both settle (no-preference only).
 */
export function CourseSelect({
  variant = "inline",
  className,
}: {
  variant?: "inline" | "row";
  className?: string;
}) {
  const selected = useCourseSelection();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLSpanElement>(null);
  const listId = useId();
  const selectedCourse = selected ? courseById.get(selected) : undefined;
  const awaiting = selected === null;

  // Close on outside press or Escape; Escape hands focus back to the trigger.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Keyboard entry lands on the first live option when the list opens.
  useEffect(() => {
    if (!open) return;
    const first = listRef.current?.querySelector<HTMLButtonElement>(
      "[role='option']:not([disabled])",
    );
    first?.focus();
  }, [open]);

  // The list hangs off the slot, but the slot can sit near the right edge of
  // a centred headline (common at 390px): clamp the open list inside the
  // viewport, and flip it above the slot when it would run past the bottom.
  useLayoutEffect(() => {
    if (!open || variant !== "inline") return;
    const menu = listRef.current;
    const root = rootRef.current;
    if (!menu || !root) return;
    const rootRect = root.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const margin = 12;
    let left = rootRect.left;
    if (left + menuRect.width > innerWidth - margin) {
      left = innerWidth - margin - menuRect.width;
    }
    if (left < margin) left = margin;
    menu.style.left = `${left - rootRect.left}px`;
    if (menuRect.bottom > innerHeight - margin) {
      menu.style.top = `${-(menuRect.height + 8)}px`;
    }
  }, [open, variant]);

  const choose = (id: CourseId | null) => {
    // Clicking the course that is already on clears it: the headline goes back
    // to its plain wording and the cards fall back to the default set.
    setCourse(id !== null && id === selected ? null : id);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onListKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>("[role='option']:not([disabled])") ?? [],
    );
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      event.key === "ArrowDown"
        ? items[(index + 1) % items.length]
        : items[(index - 1 + items.length) % items.length];
    next?.focus();
  };

  const label = variant === "inline" ? (selectedCourse?.label ?? "course") : (selectedCourse?.label ?? "All subjects");

  // The veil lives in a portal (the headline's transform would otherwise make
  // it a fixed-position containing block), and this flag lifts the headline
  // host above it via CSS, so only the open list reads as sharp.
  useEffect(() => {
    if (variant !== "inline") return;
    if (open) document.documentElement.dataset.courseMenu = "open";
    else delete document.documentElement.dataset.courseMenu;
    return () => {
      delete document.documentElement.dataset.courseMenu;
    };
  }, [open, variant]);

  return (
    <>
      {open && variant === "inline"
        ? createPortal(
            <span
              aria-hidden
              className="fixed inset-0 z-[45] bg-ink/55 backdrop-blur-[3px]"
            />,
            document.body,
          )
        : null}
      <span
        ref={rootRef}
        className={cn(
          variant === "inline" ? "relative inline-block" : "relative block",
          className,
        )}
      >
        <button
          ref={triggerRef}
          type="button"
          data-course-slot={variant === "inline" ? "" : undefined}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          onClick={() => setOpen((value) => !value)}
          className={cn(
            "group inline-flex items-center gap-1.5 rounded-full border border-line font-sans transition-colors hover:border-lime/45",
            variant === "inline"
              ? "course-slot min-h-10 max-w-full px-2.5 text-left sm:px-3"
              : "w-full justify-between bg-forest px-4 py-2.5 text-sm text-paper",
          )}
        >
          <span
            key={variant === "inline" ? (selected ?? "course") : undefined}
            className={cn(
              "whitespace-nowrap",
              variant === "inline" && "course-word font-semibold tracking-[-0.02em]",
            )}
          >
            {label}
          </span>
          <ChevronDown
            className={cn(
              "shrink-0",
              variant === "inline"
                ? cn("course-chevron size-[0.3em] text-lime", awaiting && "course-chevron-loop")
                : "size-4 text-muted",
            )}
            aria-hidden
          />
          {variant === "inline" ? (
            <span
              aria-hidden
              key={`rule-${selected ?? "course"}`}
              className={cn("course-rule", awaiting && "course-rule-loop")}
            />
          ) : null}
        </button>

        {open ? (
          <span
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label="Course"
            aria-orientation="vertical"
            onKeyDown={onListKeyDown}
            className={cn(
              "course-menu absolute z-50 block rounded-lg border border-line bg-card/95 p-1 font-sans shadow-2xl backdrop-blur-md",
              variant === "inline"
                ? "left-0 top-[calc(100%+8px)] w-max min-w-[13.5rem] max-w-[calc(100vw-2.5rem)]"
                : "inset-x-0 top-[calc(100%+6px)] w-full",
            )}
          >
            <Option label="All subjects" active={selected === null} onSelect={() => choose(null)} />
            {courses.map((course) => (
              <Option
                key={course.id}
                label={course.label}
                active={selected === course.id}
                soon={course.status === "soon"}
                onSelect={() => choose(course.id)}
              />
            ))}
          </span>
        ) : null}
      </span>
    </>
  );
}

function Option({
  label,
  active,
  soon = false,
  onSelect,
}: {
  label: string;
  active: boolean;
  soon?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      disabled={soon}
      onClick={onSelect}
      className={cn(
        "flex min-h-12 w-full items-center justify-between gap-3 rounded-md px-3.5 text-left text-sm transition-colors",
        soon
          ? "cursor-not-allowed text-muted"
          : cn("hover:bg-forest", active ? "text-lime" : "text-paper"),
      )}
    >
      <span>{label}</span>
      {active ? <Check className="size-4 shrink-0" aria-hidden /> : null}
      {soon ? <span className="label">Coming soon</span> : null}
    </button>
  );
}
