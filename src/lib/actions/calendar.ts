"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createCalendarItemRecord,
  deleteCalendarItemRecord,
  getOwnedCalendarItem,
  setCalendarItemCheck,
  updateCalendarItemRecord,
} from "@/db/calendar-queries";
import {
  isIsoDateKey,
  itemOccursOn,
  normalizeCalendarKind,
  normalizeCalendarNotes,
  normalizeCalendarRepeat,
  normalizeCalendarTitle,
  normalizeClockTime,
  type CalendarItemInput,
} from "@/lib/calendar-items";
import { getCurrentUser } from "@/lib/auth";
import { dayKey } from "@/lib/diary-streak";
import { assertSameOrigin } from "@/lib/security";

/**
 * Owner-scoped calendar forms. Every action re-checks the session, rejects a
 * cross-site post and filters by `userId` in SQL, so a crafted form id can
 * never edit somebody else's reminder.
 */

function returnMonth(value: FormDataEntryValue | null, fallback: string) {
  const text = String(value ?? "").trim();
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(text) ? text : fallback;
}

function defaultMonth() {
  // IST month, not the server's UTC month: the two differ for the first
  // 5½ hours of every month and that is exactly when a redirect could land
  // the reader on the wrong calendar month.
  return dayKey(new Date()).slice(0, 7);
}

function backToCalendar(month: string, notice: string): never {
  redirect(`/calendar?month=${month}&${notice}=1`);
}

function errorBack(month: string, error: string): never {
  redirect(`/calendar?month=${month}&error=${error}`);
}

function readInput(formData: FormData): CalendarItemInput | { error: string } {
  const title = normalizeCalendarTitle(formData.get("title"));
  const itemDate = String(formData.get("itemDate") ?? "").trim();
  if (!title) return { error: "title" };
  if (!isIsoDateKey(itemDate)) return { error: "date" };

  const rawStart = String(formData.get("startTime") ?? "").trim();
  const rawEnd = String(formData.get("endTime") ?? "").trim();
  const startTime = normalizeClockTime(rawStart);
  const endTime = normalizeClockTime(rawEnd);
  if (rawStart && !startTime) return { error: "time" };
  if (rawEnd && !endTime) return { error: "time" };
  if (endTime && !startTime) return { error: "time" };
  if (startTime && endTime && endTime <= startTime) return { error: "time" };

  return {
    title,
    notes: normalizeCalendarNotes(formData.get("notes")),
    kind: normalizeCalendarKind(formData.get("kind")),
    itemDate,
    startTime,
    endTime,
    repeat: normalizeCalendarRepeat(formData.get("repeat")),
  };
}

export async function createCalendarItemAction(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/calendar?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/calendar");

  const input = readInput(formData);
  const submittedMonth = returnMonth(
    String(formData.get("itemDate") ?? "").slice(0, 7),
    defaultMonth(),
  );
  if ("error" in input) {
    errorBack(submittedMonth, input.error);
  }
  await createCalendarItemRecord(user.id, input);
  revalidatePath("/calendar");
  revalidatePath("/diary/calendar");
  backToCalendar(input.itemDate.slice(0, 7), "saved");
}

export async function updateCalendarItemAction(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/calendar?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/calendar");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) errorBack(defaultMonth(), "missing");

  const input = readInput(formData);
  if ("error" in input) {
    const existing = await getOwnedCalendarItem(user.id, id);
    errorBack(
      existing ? existing.itemDate.slice(0, 7) : defaultMonth(),
      input.error,
    );
  }
  const updated = await updateCalendarItemRecord(user.id, id, input);
  if (!updated) errorBack(defaultMonth(), "missing");
  revalidatePath("/calendar");
  revalidatePath("/diary/calendar");
  backToCalendar(updated.itemDate.slice(0, 7), "updated");
}

export async function deleteCalendarItemAction(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/calendar?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/calendar");
  const id = String(formData.get("id") ?? "").trim();
  const month = returnMonth(formData.get("month"), defaultMonth());
  if (id) await deleteCalendarItemRecord(user.id, id);
  revalidatePath("/calendar");
  revalidatePath("/diary/calendar");
  backToCalendar(month, "deleted");
}

export async function toggleCalendarItemAction(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/calendar?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/calendar");
  const itemId = String(formData.get("itemId") ?? "").trim();
  const rawDate = String(formData.get("date") ?? "").trim();
  if (!itemId || !isIsoDateKey(rawDate)) return;
  const item = await getOwnedCalendarItem(user.id, itemId);
  if (!item || !itemOccursOn(item, rawDate)) return;
  const checked = String(formData.get("checked") ?? "") === "1";
  await setCalendarItemCheck(user.id, itemId, rawDate, checked);
  revalidatePath("/calendar");
}
