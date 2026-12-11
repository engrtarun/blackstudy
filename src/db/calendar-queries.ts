import { and, asc, eq, gte, inArray, isNotNull, lte, ne, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { articles, calendarItemChecks, calendarItems } from "@/db/schema";
import type { CalendarItem, CalendarItemInput } from "@/lib/calendar-items";
import type { ScheduledArticleRow } from "@/lib/calendar-articles";

export type { CalendarItemInput } from "@/lib/calendar-items";

/**
 * Items that can appear inside [from, to]: one-off rows in the range plus any
 * repeating row that started on or before the range ends. Recurrence itself is
 * expanded in `calendar-items.ts`, never in SQL.
 */
export async function listCalendarItems(
  userId: string,
  from: string,
  to: string,
): Promise<CalendarItem[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(calendarItems)
    .where(
      and(
        eq(calendarItems.userId, userId),
        or(
          and(
            eq(calendarItems.repeat, "none"),
            gte(calendarItems.itemDate, from),
            lte(calendarItems.itemDate, to),
          ),
          and(ne(calendarItems.repeat, "none"), lte(calendarItems.itemDate, to)),
        ),
      ),
    )
    .orderBy(asc(calendarItems.itemDate), asc(sql`coalesce(${calendarItems.startTime}, '99:99')`))
    .limit(500);
  return rows.map(toCalendarItem);
}

export async function getOwnedCalendarItem(
  userId: string,
  id: string,
): Promise<CalendarItem | null> {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(calendarItems)
    .where(and(eq(calendarItems.id, id), eq(calendarItems.userId, userId)))
    .limit(1);
  return row ? toCalendarItem(row) : null;
}

export async function createCalendarItemRecord(
  userId: string,
  input: CalendarItemInput,
): Promise<CalendarItem> {
  const db = await getDb();
  const now = new Date().toISOString();
  const [row] = await db
    .insert(calendarItems)
    .values({
      id: crypto.randomUUID(),
      userId,
      title: input.title,
      notes: input.notes ?? "",
      kind: input.kind,
      itemDate: input.itemDate,
      startTime: input.startTime ?? null,
      endTime: input.endTime ?? null,
      repeat: input.repeat,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return toCalendarItem(row);
}

export async function updateCalendarItemRecord(
  userId: string,
  id: string,
  input: CalendarItemInput,
): Promise<CalendarItem | null> {
  const db = await getDb();
  const [row] = await db
    .update(calendarItems)
    .set({
      title: input.title,
      notes: input.notes ?? "",
      kind: input.kind,
      itemDate: input.itemDate,
      startTime: input.startTime ?? null,
      endTime: input.endTime ?? null,
      repeat: input.repeat,
      updatedAt: new Date().toISOString(),
    })
    .where(and(eq(calendarItems.id, id), eq(calendarItems.userId, userId)))
    .returning();
  return row ? toCalendarItem(row) : null;
}

export async function deleteCalendarItemRecord(
  userId: string,
  id: string,
): Promise<boolean> {
  const db = await getDb();
  const rows = await db
    .delete(calendarItems)
    .where(and(eq(calendarItems.id, id), eq(calendarItems.userId, userId)))
    .returning({ id: calendarItems.id });
  return rows.length > 0;
}

export type CalendarCheck = { itemId: string; checkDate: string };

export async function listCalendarChecks(
  userId: string,
  from: string,
  to: string,
): Promise<CalendarCheck[]> {
  const db = await getDb();
  return db
    .select({ itemId: calendarItemChecks.itemId, checkDate: calendarItemChecks.checkDate })
    .from(calendarItemChecks)
    .where(
      and(
        eq(calendarItemChecks.userId, userId),
        gte(calendarItemChecks.checkDate, from),
        lte(calendarItemChecks.checkDate, to),
      ),
    )
    .limit(2000);
}

export async function setCalendarItemCheck(
  userId: string,
  itemId: string,
  checkDate: string,
  checked: boolean,
): Promise<boolean> {
  const db = await getDb();
  if (checked) {
    await db
      .insert(calendarItemChecks)
      .values({
        itemId,
        userId,
        checkDate,
        createdAt: new Date().toISOString(),
      })
      .onConflictDoNothing();
    return true;
  }
  await db
    .delete(calendarItemChecks)
    .where(
      and(
        eq(calendarItemChecks.itemId, itemId),
        eq(calendarItemChecks.userId, userId),
        eq(calendarItemChecks.checkDate, checkDate),
      ),
    );
  return false;
}

/** Scheduled article slots that fall inside an inclusive UTC window. */
export async function listScheduledArticlesForUser(
  userId: string,
  fromIso: string,
  toIso: string,
): Promise<ScheduledArticleRow[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      status: articles.status,
      scheduledFor: articles.scheduledFor,
    })
    .from(articles)
    .where(
      and(
        eq(articles.authorId, userId),
        inArray(articles.status, ["scheduled", "pending"]),
        isNotNull(articles.scheduledFor),
        gte(articles.scheduledFor, fromIso),
        lte(articles.scheduledFor, toIso),
      ),
    )
    .orderBy(asc(articles.scheduledFor))
    .limit(100);
  return rows
    .filter(
      (row): row is ScheduledArticleRow =>
        row.scheduledFor !== null &&
        (row.status === "scheduled" || row.status === "pending"),
    )
    .map((row) => ({ ...row, scheduledFor: row.scheduledFor as string }));
}

function toCalendarItem(row: typeof calendarItems.$inferSelect): CalendarItem {
  return {
    id: row.id,
    title: row.title,
    notes: row.notes,
    kind: row.kind,
    itemDate: row.itemDate,
    startTime: row.startTime,
    endTime: row.endTime,
    repeat: row.repeat,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
