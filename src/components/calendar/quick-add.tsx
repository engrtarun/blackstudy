import { Plus } from "lucide-react";
import { createCalendarItemAction } from "@/lib/actions/calendar";
import { CalendarItemFields } from "@/components/calendar/item-fields";
import { cn } from "@/lib/utils";

/** Native <details> keeps the add form zero-JS and still keyboard accessible. */
export function QuickAdd({
  today,
  month,
  className,
}: {
  today: string;
  month: string;
  className?: string;
}) {
  return (
    <details
      className={cn(
        "group rounded-xl border border-[var(--cal-card-line)] bg-[var(--cal-card)] shadow-[var(--cal-shadow)]",
        className,
      )}
      open={false}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--cal-ink)]">
          <span className="grid size-5 place-items-center rounded-full bg-[var(--cal-solid)] text-[var(--cal-solid-ink)]">
            <Plus className="size-3" aria-hidden />
          </span>
          Add reminder or habit
        </span>
        <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--cal-faint)] group-open:hidden">
          Open
        </span>
        <span className="hidden text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--cal-faint)] group-open:inline">
          Close
        </span>
      </summary>
      <form action={createCalendarItemAction} className="border-t border-[var(--cal-line-soft)] p-4">
        <input type="hidden" name="month" value={month} />
        <CalendarItemFields defaultDate={today} defaultKind="reminder" compact />
        <button
          type="submit"
          className="mt-3 inline-flex min-h-10 w-full items-center justify-center rounded-full bg-[var(--cal-solid)] px-4 text-sm font-semibold text-[var(--cal-solid-ink)] transition-colors hover:bg-[var(--cal-solid-hover)]"
        >
          Save to calendar
        </button>
      </form>
    </details>
  );
}
