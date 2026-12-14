"use server";

import { and, eq, inArray, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { creatorMcpAudit, diaryAiSharing, diaryBookSettings, diaryEntries, sharedDiaryBooks, sharedDiaryEntries, users } from "@/db/schema";
import { parseDiaryMediaLinks } from "@/lib/diary-media";
import { normalizeDiaryVisibility } from "@/lib/diary-visibility";
import { getCurrentUser } from "@/lib/auth";
import { requireDiaryUnlocked } from "@/lib/diary-access";
import { assertSameOrigin } from "@/lib/security";
import { bytesToBase64, detectImageMime } from "@/lib/media-storage";

const MAX_DIARY_COVER_BYTES = 900 * 1024;

/**
 * Diary forms live in three places: /diary, /articles and the owner's /u
 * profile. Only those internal paths may be used as a return target.
 */
function diaryReturnPath(value: FormDataEntryValue | null, fallback = "/diary") {
  const path = String(value ?? "").trim();
  if (path === "/articles" || path === "/diary") return path;
  if (path.startsWith("/diary/")) return path;
  if (/^\/u\/[a-z0-9_-]+$/i.test(path)) return path;
  return fallback;
}

function redirectAfterDiaryChange(path: string, notice: "saved" | "deleted"): never {
  if (path === "/articles") redirect(`/articles?diary=${notice}#diary`);
  if (path.startsWith("/u/")) redirect(`${path}?tab=diary&${notice}=1`);
  redirect(`/diary?${notice}=1`);
}

export async function saveDiaryBook(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  if (!user.hasPassword) redirect("/start?next=/diary");
  await requireDiaryUnlocked(user.id, "/diary#diary-cover");

  const title = String(formData.get("bookTitle") ?? "My Diary").trim().slice(0, 80) || "My Diary";
  const file = formData.get("cover");
  let coverMimeType: string | null = null;
  let coverDataBase64: string | null = null;
  if (file instanceof File && file.size > 0) {
    // Keep the complete multipart Server Action request under Next's 1 MB default.
    if (file.size > MAX_DIARY_COVER_BYTES) redirect("/diary?coverError=size");
    const bytes = new Uint8Array(await file.arrayBuffer());
    coverMimeType = detectImageMime(bytes);
    if (!coverMimeType) redirect("/diary?coverError=type");
    coverDataBase64 = bytesToBase64(bytes);
  }

  const now = new Date().toISOString();
  const values = {
    userId: user.id,
    title,
    coverMimeType: formData.get("removeCover") === "1" ? null : coverMimeType,
    coverDataBase64: formData.get("removeCover") === "1" ? null : coverDataBase64,
    updatedAt: now,
  };
  await (await getDb()).insert(diaryBookSettings).values(values).onConflictDoUpdate({
    target: diaryBookSettings.userId,
    set: {
      title,
      updatedAt: now,
      ...(formData.get("removeCover") === "1" ? { coverMimeType: null, coverDataBase64: null } : {}),
      ...(coverDataBase64 ? { coverMimeType, coverDataBase64 } : {}),
    },
  });
  revalidatePath("/diary");
  redirect("/diary?bookSaved=1");
}

export async function saveDiaryEntry(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  if (!user.hasPassword) redirect("/start?next=/diary");
  await requireDiaryUnlocked(user.id, "/diary/new");

  const returnTo = diaryReturnPath(formData.get("next"));
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim().slice(0, 160);
  const body = String(formData.get("body") ?? "").trim();
  const moodValue = String(formData.get("mood") ?? "");
  const mood = ["great", "good", "okay", "low", "tough"].includes(moodValue) ? moodValue : null;
  const tags = String(formData.get("tags") ?? "").split(",").map((tag) => tag.trim().slice(0, 32)).filter(Boolean).slice(0, 8);
  const mediaLinks = parseDiaryMediaLinks(String(formData.get("mediaLinks") ?? ""));
  const visibility = normalizeDiaryVisibility(formData.get("visibility"));
  const requestedStatus = formData.get("status") === "draft" ? "draft" : "sealed";
  if (!body || body.length > 20000) redirect("/diary/new?error=body");

  const db = await getDb();
  const now = new Date().toISOString();

  // A page number is minted once, at seal time. Deleting a page leaves its
  // number behind as a restorable gap instead of shifting every later page.
  const nextNumber = sql`(SELECT COALESCE(MAX(${diaryEntries.pageNumber}), 0) + 1 FROM ${diaryEntries} WHERE ${diaryEntries.userId} = ${user.id})`;

  if (id) {
    const [existing] = await db
      .select({ status: diaryEntries.status })
      .from(diaryEntries)
      .where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)))
      .limit(1);
    if (!existing) redirectAfterDiaryChange(returnTo, "saved");

    const sealNow = requestedStatus === "sealed" && existing.status === "draft";
    await db
      .update(diaryEntries)
      .set({
        title,
        body,
        mood,
        tags: JSON.stringify(tags),
        mediaLinks: JSON.stringify(mediaLinks),
        visibility,
        updatedAt: now,
        ...(sealNow ? { status: "sealed" as const, pageNumber: nextNumber } : {}),
      })
      .where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)));
  } else {
    await db.insert(diaryEntries).values({
      id: crypto.randomUUID(),
      userId: user.id,
      title,
      body,
      mood,
      tags: JSON.stringify(tags),
      mediaLinks: JSON.stringify(mediaLinks),
      visibility,
      status: requestedStatus,
      pageNumber: requestedStatus === "sealed" ? nextNumber : null,
      entryDate: now,
      createdAt: now,
      updatedAt: now,
    });
  }
  revalidatePath("/diary");
  revalidatePath(returnTo);
  redirectAfterDiaryChange(returnTo, "saved");
}

/**
 * Tearing a page out keeps its number and its gap. Drafts have no number, so
 * they can go immediately; sealed pages stay restorable for 30 days.
 */
export async function tearOutDiaryEntry(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  await requireDiaryUnlocked(user.id, "/diary");
  const returnTo = diaryReturnPath(formData.get("next"));
  const id = String(formData.get("id") ?? "").trim();
  if (!id) redirectAfterDiaryChange(returnTo, "deleted");
  const db = await getDb();
  const [existing] = await db
    .select({ status: diaryEntries.status })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)))
    .limit(1);
  if (!existing) redirectAfterDiaryChange(returnTo, "deleted");
  if (existing.status === "draft") {
    await db.delete(diaryEntries).where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)));
  } else {
    const now = new Date().toISOString();
    await db
      .update(diaryEntries)
      .set({ status: "torn", tornAt: now, updatedAt: now })
      .where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)));
  }
  revalidatePath("/diary");
  revalidatePath(returnTo);
  redirectAfterDiaryChange(returnTo, "deleted");
}

export async function restoreDiaryEntry(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  await requireDiaryUnlocked(user.id, "/diary");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) redirect("/diary?restore=missing");
  const db = await getDb();
  const [existing] = await db
    .select({ status: diaryEntries.status, tornAt: diaryEntries.tornAt, pageNumber: diaryEntries.pageNumber })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)))
    .limit(1);
  if (!existing || existing.status !== "torn") redirect("/diary?restore=missing");
  const tornAt = existing.tornAt ? Date.parse(existing.tornAt) : 0;
  if (!tornAt || Date.now() - tornAt > 30 * 86_400_000) redirect("/diary?restore=expired");

  // The number was reserved while the page was out. If an older arrangement
  // already reused it, the page returns at the end instead of colliding.
  let pageNumber = existing.pageNumber ?? null;
  if (pageNumber !== null) {
    const [taken] = await db
      .select({ id: diaryEntries.id })
      .from(diaryEntries)
      .where(
        and(
          eq(diaryEntries.userId, user.id),
          eq(diaryEntries.status, "sealed"),
          eq(diaryEntries.pageNumber, pageNumber),
        ),
      )
      .limit(1);
    if (taken) pageNumber = null;
  }
  if (pageNumber === null) {
    const [highest] = await db
      .select({ value: sql<number>`coalesce(max(${diaryEntries.pageNumber}), 0)` })
      .from(diaryEntries)
      .where(eq(diaryEntries.userId, user.id));
    pageNumber = Number(highest?.value ?? 0) + 1;
  }

  await db
    .update(diaryEntries)
    .set({ status: "sealed", tornAt: null, pageNumber, updatedAt: new Date().toISOString() })
    .where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)));
  revalidatePath("/diary");
  redirect("/diary?restore=1");
}

export async function purgeDiaryEntry(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  await requireDiaryUnlocked(user.id, "/diary");
  const id = String(formData.get("id") ?? "").trim();
  if (!id) redirect("/diary");
  const db = await getDb();
  const [existing] = await db
    .select({ status: diaryEntries.status, tornAt: diaryEntries.tornAt })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)))
    .limit(1);
  if (!existing) redirect("/diary");
  const tornAt = existing.tornAt ? Date.parse(existing.tornAt) : 0;
  const expired = !tornAt || Date.now() - tornAt > 30 * 86_400_000;
  if (existing.status !== "torn" || !expired) redirect("/diary?restore=tooSoon");
  await db.delete(diaryEntries).where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)));
  revalidatePath("/diary");
  redirect("/diary?restore=purged");
}

function parseOrder(value: FormDataEntryValue | null): string[] {
  try {
    const parsed = JSON.parse(String(value ?? "[]"));
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id));
  } catch {
    return [];
  }
}

/**
 * Explicit arranging is the only thing that renumbers pages. Moves happen in
 * two passes (negative placeholders, then final numbers) so the unique index
 * never sees a duplicate mid-shuffle.
 */
export async function reorderDiaryPages(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  await requireDiaryUnlocked(user.id, "/diary");
  const order = parseOrder(formData.get("order"));
  if (!order.length) redirect("/diary?arrange=empty");

  const db = await getDb();
  const rows = await db
    .select({ id: diaryEntries.id, status: diaryEntries.status, pageNumber: diaryEntries.pageNumber })
    .from(diaryEntries)
    .where(
      and(
        eq(diaryEntries.userId, user.id),
        inArray(diaryEntries.status, ["sealed", "torn"]),
      ),
    );
  const sealed = rows.filter((row) => row.status === "sealed");
  const owned = new Set(sealed.map((row) => row.id));
  if (sealed.length !== order.length || order.some((id) => !owned.has(id))) {
    redirect("/diary?arrange=stale");
  }

  // A torn page keeps its number as a reserved slot, so renumbering walks past
  // those gaps instead of handing the same number to two pages.
  const reserved = new Set(
    rows
      .filter((row) => row.status === "torn" && typeof row.pageNumber === "number")
      .map((row) => row.pageNumber as number),
  );
  let next = 0;
  const assigned = order.map((id) => {
    do {
      next += 1;
    } while (reserved.has(next));
    return { id, pageNumber: next };
  });

  const updates = assigned.map((item) =>
    db
      .update(diaryEntries)
      .set({ pageNumber: item.pageNumber, updatedAt: new Date().toISOString() })
      .where(and(eq(diaryEntries.id, item.id), eq(diaryEntries.userId, user.id))),
  );

  await db.batch([
    db
      .update(diaryEntries)
      .set({ pageNumber: sql`-${diaryEntries.pageNumber}` })
      .where(and(eq(diaryEntries.userId, user.id), eq(diaryEntries.status, "sealed"))),
    ...updates,
  ]);
  revalidatePath("/diary");
  redirect("/diary?arrange=1");
}

export async function setDiaryAiSharing(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/settings/ai-access?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/ai-access");
  const enabled = formData.get("enabled") === "1" ? 1 : 0;
  const db = await getDb();
  const now = new Date().toISOString();
  await db.insert(diaryAiSharing).values({ userId: user.id, enabled, updatedAt: now })
    .onConflictDoUpdate({ target: diaryAiSharing.userId, set: { enabled, updatedAt: now } });
  await db.insert(creatorMcpAudit).values({
    id: crypto.randomUUID(), userId: user.id, tokenId: null,
    event: enabled ? "diary_shared" : "diary_unshared",
    detail: "Owner changed diary sharing setting", createdAt: now,
  }).catch(() => undefined);
  revalidatePath("/settings/ai-access");
  revalidatePath("/diary");
  redirect("/settings/ai-access?saved=1");
}

export async function inviteToSharedDiary(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?share=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  if (!user.hasPassword) redirect("/start?next=/diary");
  if (!user.verifiedBadge && !user.yellowBadge) redirect("/diary?share=badge");

  const username = String(formData.get("username") ?? "").trim().replace(/^@/, "").toLowerCase();
  const title = String(formData.get("title") ?? "Our Diary").trim().slice(0, 80) || "Our Diary";
  if (!/^[a-z0-9_-]{3,30}$/.test(username)) redirect("/diary?share=user");
  const db = await getDb();
  const [invitee] = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
  if (!invitee || invitee.id === user.id) redirect("/diary?share=user");
  const [existing] = await db.select({ id: sharedDiaryBooks.id }).from(sharedDiaryBooks).where(and(
    eq(sharedDiaryBooks.ownerUserId, user.id), eq(sharedDiaryBooks.invitedUserId, invitee.id),
    or(eq(sharedDiaryBooks.status, "pending"), eq(sharedDiaryBooks.status, "accepted"))!,
  )).limit(1);
  if (existing) redirect("/diary?share=exists");
  const now = new Date().toISOString();
  await db.insert(sharedDiaryBooks).values({ id: crypto.randomUUID(), ownerUserId: user.id, invitedUserId: invitee.id, title, status: "pending", createdAt: now, updatedAt: now });
  revalidatePath("/diary");
  redirect("/diary?share=sent");
}

export async function respondToSharedDiaryInvite(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?share=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  const id = String(formData.get("id") ?? "").trim();
  const response = String(formData.get("response") ?? "");
  if (!id || !["accept", "decline"].includes(response)) redirect("/diary");
  const db = await getDb();
  const now = new Date().toISOString();
  await db.update(sharedDiaryBooks).set({ status: response === "accept" ? "accepted" : "declined", acceptedAt: response === "accept" ? now : null, updatedAt: now })
    .where(and(eq(sharedDiaryBooks.id, id), eq(sharedDiaryBooks.invitedUserId, user.id), eq(sharedDiaryBooks.status, "pending")));
  revalidatePath("/diary");
  redirect(response === "accept" ? `/diary/shared/${id}` : "/diary?share=declined");
}

export async function revokeSharedDiary(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?share=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  const id = String(formData.get("id") ?? "").trim();
  const db = await getDb();
  await db.update(sharedDiaryBooks).set({ status: "revoked", updatedAt: new Date().toISOString() })
    .where(and(eq(sharedDiaryBooks.id, id), eq(sharedDiaryBooks.ownerUserId, user.id), or(eq(sharedDiaryBooks.status, "pending"), eq(sharedDiaryBooks.status, "accepted"))!));
  revalidatePath("/diary");
  revalidatePath(`/diary/shared/${id}`);
  redirect("/diary?share=revoked");
}

export async function saveSharedDiaryPage(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?share=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  const bookId = String(formData.get("bookId") ?? "").trim();
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim().slice(0, 160);
  const body = String(formData.get("body") ?? "").trim();
  const moodValue = String(formData.get("mood") ?? "");
  const mood = ["great", "good", "okay", "low", "tough"].includes(moodValue) ? moodValue : null;
  const tags = String(formData.get("tags") ?? "").split(",").map((tag) => tag.trim().slice(0, 32)).filter(Boolean).slice(0, 8);
  const mediaLinks = parseDiaryMediaLinks(String(formData.get("mediaLinks") ?? ""));
  if (!bookId || !body || body.length > 20_000) redirect(`/diary/shared/${bookId}?error=body`);
  const db = await getDb();
  const [book] = await db.select({ id: sharedDiaryBooks.id }).from(sharedDiaryBooks).where(and(
    eq(sharedDiaryBooks.id, bookId), eq(sharedDiaryBooks.status, "accepted"),
    or(eq(sharedDiaryBooks.ownerUserId, user.id), eq(sharedDiaryBooks.invitedUserId, user.id))!,
  )).limit(1);
  if (!book) redirect("/diary?share=unavailable");
  const now = new Date().toISOString();
  if (id) {
    await db.update(sharedDiaryEntries).set({ title, body, mood, tags: JSON.stringify(tags), mediaLinks: JSON.stringify(mediaLinks), updatedAt: now })
      .where(and(eq(sharedDiaryEntries.id, id), eq(sharedDiaryEntries.bookId, bookId), eq(sharedDiaryEntries.authorUserId, user.id)));
  } else {
    await db.insert(sharedDiaryEntries).values({ id: crypto.randomUUID(), bookId, authorUserId: user.id, title, body, mood, tags: JSON.stringify(tags), mediaLinks: JSON.stringify(mediaLinks), entryDate: now, createdAt: now, updatedAt: now });
  }
  revalidatePath("/diary");
  revalidatePath(`/diary/shared/${bookId}`);
  redirect(`/diary/shared/${bookId}?saved=1`);
}

export async function deleteSharedDiaryPage(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?share=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  const id = String(formData.get("id") ?? "").trim();
  const bookId = String(formData.get("bookId") ?? "").trim();
  const db = await getDb();
  await db.delete(sharedDiaryEntries).where(and(eq(sharedDiaryEntries.id, id), eq(sharedDiaryEntries.bookId, bookId), eq(sharedDiaryEntries.authorUserId, user.id)));
  revalidatePath(`/diary/shared/${bookId}`);
  redirect(`/diary/shared/${bookId}?deleted=1`);
}
