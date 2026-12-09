"use client";

import { Trash2 } from "lucide-react";
import { deleteDiaryEntry } from "@/lib/actions/diary";

export function DeleteDiaryEntryButton({
  id,
  next = "/diary",
  compact = false,
}: {
  id: string;
  next?: string;
  compact?: boolean;
}) {
  return (
    <form action={deleteDiaryEntry}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="next" value={next} />
      <button
        type="submit"
        onClick={(event) => {
          if (!window.confirm("Delete this diary page? This cannot be undone.")) {
            event.preventDefault();
          }
        }}
        className={
          compact
            ? "inline-flex min-h-9 items-center gap-1.5 rounded-sm border border-line px-2.5 text-xs text-muted transition-colors hover:border-[#f0b4a6] hover:text-[#f0b4a6]"
            : "inline-flex min-h-10 items-center gap-2 rounded-sm border border-line px-3 text-sm text-muted hover:border-[#f0b4a6] hover:text-[#f0b4a6]"
        }
      >
        <Trash2 className={compact ? "size-3.5" : "size-4"} aria-hidden />
        Delete{compact ? "" : " page"}
      </button>
    </form>
  );
}
