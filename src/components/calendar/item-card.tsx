import {
  Bell,
  CalendarDays,
  CheckSquare,
  Pencil,
  Repeat,
} from "lucide-react";
import {
  CALENDAR_KIND_LABELS,
  CALENDAR_REPEAT_LABELS,
  formatTimeRange,
  type CalendarItem,
  type CalendarKind,
} from "@/lib/calendar-items";
import { updateCalendarItemAction } from "@/lib/actions/calendar";
import { DeleteCalendarItemButton } from "@/components/calendar/delete-item-button";
import { CalendarItemFields } from "@/components/calendar/item-fields";
import { cn } from "@/lib/utils";

const KIND_ICONS: Record<CalendarKind, typeof Bell> = {
  event: CalendarDays,
  reminder: Bell,
  habit: Repeat,
  task: CheckSquare,
};

const KIND_ACCENTS: Record<CalendarKind, { bar: string; icon: string }> = {
  event: { bar: "bg-[var(--cal-danger)]", icon: "text-[var(--cal-danger)]" },
  reminder: { bar: "bg-[#3f6fbf]", icon: "text-[#3f6fbf]" },
  habit: { bar: "bg-[#5c7a46]", icon: "text-[#5c7a46]" },
  task: { bar: "bg-[#b1761f]", icon: "text-[#b1761f]" },
};

/** One owned item with an inline edit form and a guarded delete. */
export function CalendarItemCard({
  item,
  date,
  month,
  checked = false,
  className,
}: {
  item: CalendarItem;
  date: string;
  month: string;
  checked?: boolean;
  className?: string;
}) {
  const Icon = KIND_ICONS[item.kind];
  const accent = KIND_ACCENTS[item.kind];
  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-xl border border-[var(--cal-card-line)] bg-[var(--cal-card)] px-3 py-2.5 pl-4 shadow-[var(--cal-shadow)]",
        checked && "opacity-70",
        className,
      )}
    >
      <span aria-hidden className={cn("absolute inset-y-0 left-0 w-[3px]", accent.bar)} />
      <div className="flex items-start gap-3">
        <span className="mt-0.5 w-[4.5rem] shrink-0 font-mono text-[10px] leading-4 text-[var(--cal-muted)]">
          {formatTimeRange(item)}
        </span>
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "flex items-center gap-1.5 text-sm font-medium text-[var(--cal-ink)]",
              checked && "line-through decoration-[var(--cal-muted)]",
            )}
          >
            <Icon className={cn("size-3.5 shrink-0", accent.icon)} aria-hidden />
            <span className="truncate">{item.title}</span>
          </p>
          {item.notes ? (
            <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-[var(--cal-muted)]">{item.notes}</p>
          ) : null}
          <p className="mt-1 text-[10px] uppercase tracking-wide text-[var(--cal-muted)]">
            {CALENDAR_KIND_LABELS[item.kind]}
            {item.repeat !== "none" ? ` · ${CALENDAR_REPEAT_LABELS[item.repeat]}` : ""}
            {checked ? " · done" : ""}
          </p>

          <details className="mt-1.5">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-[var(--cal-muted)] transition-colors hover:text-[var(--cal-danger)] [&::-webkit-details-marker]:hidden">
              <Pencil className="size-3" aria-hidden />
              Edit
            </summary>
            <form
              action={updateCalendarItemAction}
              className="mt-2 rounded-lg border border-[var(--cal-card-line)] bg-[var(--cal-soft)] p-3"
            >
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="month" value={month} />
              <CalendarItemFields item={item} defaultDate={date} compact />
              <button
                type="submit"
                className="mt-2 inline-flex min-h-9 items-center justify-center rounded-full bg-[var(--cal-solid)] px-3.5 text-xs font-semibold text-[var(--cal-solid-ink)] transition-colors hover:bg-[var(--cal-solid-hover)]"
              >
                Update item
              </button>
            </form>
          </details>
        </div>
        <DeleteCalendarItemButton id={item.id} month={month} title={item.title} />
      </div>
    </article>
  );
}
