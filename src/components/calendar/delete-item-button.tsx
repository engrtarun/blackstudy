"use client";

import { Trash2 } from "lucide-react";
import { deleteCalendarItemAction } from "@/lib/actions/calendar";

/** Icon-only delete with the same native confirm the diary uses. */
export function DeleteCalendarItemButton({
  id,
  month,
  title,
}: {
  id: string;
  month: string;
  title: string;
}) {
  return (
    <form action={deleteCalendarItemAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="month" value={month} />
      <button
        type="submit"
        aria-label={`Delete ${title}`}
        onClick={(event) => {
          if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) {
            event.preventDefault();
          }
        }}
        className="rounded-md border border-transparent p-1.5 text-[var(--cal-faint)] transition-colors hover:border-[var(--cal-line-soft)] hover:text-[var(--cal-danger)]"
      >
        <Trash2 className="size-3.5" aria-hidden />
      </button>
    </form>
  );
}
