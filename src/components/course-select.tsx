"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import {
  courses as defaultCourses,
  resolveCourseLabel,
  type Course,
  type CourseId,
} from "@/lib/courses";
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
  availableCourses,
}: {
  variant?: "inline" | "row";
  className?: string;
  availableCourses?: Course[];
}) {
  const courseList = availableCourses && availableCourses.length > 0 ? availableCourses : defaultCourses;
  const selected = useCourseSelection();
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; minWidth: number } | null>(null);
  const rootRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLSpanElement>(null);
  const listId = useId();
  const selectedLabel = selected
    ? (courseList.find((c) => c.id === selected)?.label ?? resolveCourseLabel(selected))
    : undefined;
  const awaiting = selected === null;

  // Close on outside press or Escape; Escape hands focus back to the trigger.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !listRef.current?.contains(target)) {
        setOpen(false);
      }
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

  // Position the portaled inline menu cleanly relative to the trigger so @container
  // or section stacking contexts never trap the menu beneath the focus backdrop.
  useLayoutEffect(() => {
    if (!open || variant !== "inline") return;

    const place = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const menuRect = listRef.current?.getBoundingClientRect();
      const menuWidth = menuRect?.width || Math.max(220, rect.width);
      const menuHeight = menuRect?.height || 290;
      const margin = 12;

      let left = rect.left;
      if (left + menuWidth > innerWidth - margin) {
        left = innerWidth - margin - menuWidth;
      }
      if (left < margin) left = margin;

      let top = rect.bottom + 8;
      if (top + menuHeight > innerHeight - margin && rect.top - menuHeight - 8 >= margin) {
        top = rect.top - menuHeight - 8;
      }

      setMenuPos({ top, left, minWidth: Math.max(216, Math.round(rect.width)) });
    };

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, { passive: true, capture: true });
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, { capture: true });
    };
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

  const label = variant === "inline" ? (selectedLabel ?? "course") : (selectedLabel ?? "All subjects");

  useEffect(() => {
    if (variant !== "inline") return;
    if (open) document.documentElement.dataset.courseMenu = "open";
    else delete document.documentElement.dataset.courseMenu;
    return () => {
      delete document.documentElement.dataset.courseMenu;
    };
  }, [open, variant]);

  const menuElement = (
    <span
      ref={listRef}
      id={listId}
      role="listbox"
      aria-label="Course"
      aria-orientation="vertical"
      onKeyDown={onListKeyDown}
      style={
        variant === "inline" && menuPos
          ? {
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              minWidth: `${menuPos.minWidth}px`,
            }
          : undefined
      }
      className={cn(
        "course-menu block rounded-lg border border-line bg-card p-1 font-sans shadow-2xl",
        variant === "inline"
          ? "fixed z-[55] w-max max-w-[calc(100vw-1.5rem)]"
          : "absolute inset-x-0 top-[calc(100%+6px)] z-50 w-full",
      )}
    >
      <Option label="All subjects" active={selected === null} onSelect={() => choose(null)} />
      {courseList.map((course) => (
        <Option
          key={course.id}
          label={course.label}
          active={selected === course.id}
          soon={course.status === "soon"}
          onSelect={() => choose(course.id)}
        />
      ))}
    </span>
  );

  return (
    <>
      {open && variant === "inline"
        ? createPortal(
            <>
              <span
                aria-hidden
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className="fixed inset-0 z-[45] bg-ink/45 backdrop-blur-[1px]"
              />
              {menuElement}
            </>,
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

        {open && variant === "row" ? menuElement : null}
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
