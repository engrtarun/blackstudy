"use server";

import { and, eq, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { creatorMcpAudit, diaryAiSharing, diaryBookSettings, diaryEntries, sharedDiaryBooks, sharedDiaryEntries, users } from "@/db/schema";
import { parseDiaryMediaLinks } from "@/lib/diary-media";
import { normalizeDiaryVisibility } from "@/lib/diary-visibility";
import { getCurrentUser } from "@/lib/auth";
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

  const returnTo = diaryReturnPath(formData.get("next"));
  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim().slice(0, 160);
  const body = String(formData.get("body") ?? "").trim();
  const moodValue = String(formData.get("mood") ?? "");
  const mood = ["great", "good", "okay", "low", "tough"].includes(moodValue) ? moodValue : null;
  const tags = String(formData.get("tags") ?? "").split(",").map((tag) => tag.trim().slice(0, 32)).filter(Boolean).slice(0, 8);
  const mediaLinks = parseDiaryMediaLinks(String(formData.get("mediaLinks") ?? ""));
  const visibility = normalizeDiaryVisibility(formData.get("visibility"));
  if (!body || body.length > 20000) redirect("/diary/new?error=body");

  const db = await getDb();
  const now = new Date().toISOString();
  if (id) {
    await db.update(diaryEntries).set({ title, body, mood, tags: JSON.stringify(tags), mediaLinks: JSON.stringify(mediaLinks), visibility, updatedAt: now })
      .where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)));
  } else {
    await db.insert(diaryEntries).values({
      id: crypto.randomUUID(), userId: user.id, title, body, mood, tags: JSON.stringify(tags), mediaLinks: JSON.stringify(mediaLinks), visibility,
      entryDate: now, createdAt: now, updatedAt: now,
    });
  }
  revalidatePath("/diary");
  revalidatePath(returnTo);
  redirectAfterDiaryChange(returnTo, "saved");
}

export async function deleteDiaryEntry(formData: FormData) {
  if (!(await assertSameOrigin())) redirect("/diary?error=origin");
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  const returnTo = diaryReturnPath(formData.get("next"));
  const id = String(formData.get("id") ?? "").trim();
  if (!id) redirectAfterDiaryChange(returnTo, "deleted");
  const db = await getDb();
  await db.delete(diaryEntries).where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)));
  revalidatePath("/diary");
  revalidatePath(returnTo);
  redirectAfterDiaryChange(returnTo, "deleted");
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
