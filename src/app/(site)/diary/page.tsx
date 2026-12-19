import type { Metadata } from "next";
import { and, desc, eq, like, ne, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import {
  diaryBookSettings,
  diaryEntries,
  sharedDiaryBooks,
  sharedDiaryMembers,
  users,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { requireDiaryUnlocked } from "@/lib/diary-access";
import { getDiaryLockState } from "@/lib/diary-lock";
import { parseDiaryMediaLinks } from "@/lib/diary-media";
import {
  DiaryTimelineHub,
  type DiarySharedBookItem,
  type DiaryTimelineEntry,
  type DiaryTornPage,
} from "@/components/diary/diary-timeline-hub";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your diary",
  robots: { index: false, follow: false },
};

export default async function DiaryPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    coverError?: string;
    bookSaved?: string;
    saved?: string;
    deleted?: string;
    arrange?: string;
    restore?: string;
    share?: string;
  }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  if (!user.hasPassword) redirect("/start?next=/diary");
  await requireDiaryUnlocked(user.id, "/diary");

  const {
    q = "",
    coverError,
    bookSaved,
    saved,
    deleted,
    arrange,
    restore,
    share,
  } = await searchParams;
  const query = q.trim().toLowerCase().slice(0, 100);
  const db = await getDb();

  const [bookRows, lock, rawEntries, rawTorn, ownedBooks, memberRows] = await Promise.all([
    db
      .select({
        title: diaryBookSettings.title,
        coverMimeType: diaryBookSettings.coverMimeType,
        updatedAt: diaryBookSettings.updatedAt,
      })
      .from(diaryBookSettings)
      .where(eq(diaryBookSettings.userId, user.id))
      .limit(1),
    getDiaryLockState(user.id),
    db
      .select()
      .from(diaryEntries)
      .where(
        and(
          eq(diaryEntries.userId, user.id),
          ne(diaryEntries.status, "torn"),
          ...(query
            ? [
                or(
                  like(diaryEntries.title, `%${query}%`),
                  like(diaryEntries.body, `%${query}%`),
                  like(diaryEntries.tags, `%${query}%`),
                )!,
              ]
            : []),
        ),
      )
      .orderBy(desc(diaryEntries.entryDate))
      .limit(200),
    db
      .select({
        id: diaryEntries.id,
        title: diaryEntries.title,
        pageNumber: diaryEntries.pageNumber,
        tornAt: diaryEntries.tornAt,
      })
      .from(diaryEntries)
      .where(and(eq(diaryEntries.userId, user.id), eq(diaryEntries.status, "torn")))
      .orderBy(desc(diaryEntries.tornAt))
      .limit(50),
    db
      .select({
        id: sharedDiaryBooks.id,
        title: sharedDiaryBooks.title,
        bookType: sharedDiaryBooks.bookType,
        status: sharedDiaryBooks.status,
        coverMimeType: sharedDiaryBooks.coverMimeType,
        updatedAt: sharedDiaryBooks.updatedAt,
      })
      .from(sharedDiaryBooks)
      .where(
        and(
          eq(sharedDiaryBooks.ownerUserId, user.id),
          ne(sharedDiaryBooks.status, "revoked"),
          ne(sharedDiaryBooks.status, "declined"),
        ),
      )
      .orderBy(desc(sharedDiaryBooks.updatedAt))
      .limit(20),
    db
      .select({
        bookId: sharedDiaryBooks.id,
        title: sharedDiaryBooks.title,
        bookType: sharedDiaryBooks.bookType,
        coverMimeType: sharedDiaryBooks.coverMimeType,
        updatedAt: sharedDiaryBooks.updatedAt,
        memberStatus: sharedDiaryMembers.status,
        ownerUsername: users.username,
      })
      .from(sharedDiaryMembers)
      .innerJoin(sharedDiaryBooks, eq(sharedDiaryMembers.bookId, sharedDiaryBooks.id))
      .innerJoin(users, eq(sharedDiaryBooks.ownerUserId, users.id))
      .where(
        and(
          eq(sharedDiaryMembers.userId, user.id),
          ne(sharedDiaryBooks.status, "revoked"),
          or(
            eq(sharedDiaryMembers.status, "pending"),
            eq(sharedDiaryMembers.status, "accepted"),
          )!,
        ),
      )
      .orderBy(desc(sharedDiaryMembers.updatedAt))
      .limit(20),
  ]);

  const sharedBooks: DiarySharedBookItem[] = [
    ...ownedBooks.map((book) => ({
      id: book.id,
      title: book.title,
      bookType: book.bookType,
      status: book.status,
      isOwner: true,
      ownerUsername: user.username,
      coverUrl: book.coverMimeType
        ? `/api/diary/shared-cover/${book.id}?v=${encodeURIComponent(book.updatedAt)}`
        : null,
    })),
    ...memberRows.map((row) => ({
      id: row.bookId,
      title: row.title,
      bookType: row.bookType,
      status: row.memberStatus,
      isOwner: false,
      ownerUsername: row.ownerUsername,
      coverUrl: row.coverMimeType
        ? `/api/diary/shared-cover/${row.bookId}?v=${encodeURIComponent(row.updatedAt)}`
        : null,
    })),
  ];

  const entries: DiaryTimelineEntry[] = rawEntries.map((entry) => {
    let tags: string[] = [];
    try {
      const parsed = JSON.parse(entry.tags);
      tags = Array.isArray(parsed)
        ? parsed.filter((tag): tag is string => typeof tag === "string").slice(0, 8)
        : [];
    } catch {
      tags = [];
    }
    return {
      id: entry.id,
      title: entry.title,
      body: entry.body,
      pageNumber: entry.status === "draft" ? null : entry.pageNumber,
      entryDate: entry.entryDate,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      mood: entry.mood,
      tags,
      mediaLinks: parseDiaryMediaLinks(entry.mediaLinks),
      visibility: "private",
      status: entry.status,
    };
  });

  // eslint-disable-next-line react-hooks/purity -- one timestamp per server render
  const nowMs = Date.now();
  const tornPages: DiaryTornPage[] = rawTorn.map((page) => {
    const tornAt = page.tornAt ? Date.parse(page.tornAt) : 0;
    const daysLeft = tornAt
      ? Math.max(0, Math.ceil((tornAt + 30 * 86_400_000 - nowMs) / 86_400_000))
      : 0;
    return {
      id: page.id,
      title: page.title,
      pageNumber: page.pageNumber,
      daysLeft,
      expired: !tornAt || daysLeft <= 0,
    };
  });

  const bookTitle = bookRows[0]?.title?.trim() || "My Diary";
  const coverUrl = bookRows[0]?.coverMimeType
    ? `/api/diary/cover?v=${encodeURIComponent(bookRows[0].updatedAt)}`
    : null;

  const shareNotices: Record<string, { text: string; tone: "ok" | "error" }> = {
    sent: { text: "Invite sent.", tone: "ok" },
    declined: { text: "Invite declined.", tone: "ok" },
    revoked: { text: "Shared diary closed.", tone: "ok" },
    blueOnly: { text: "Only Blue-verified accounts can create shared or partner diaries.", tone: "error" },
    collabBadge: { text: "Collaborators must have a Blue or Yellow verified badge.", tone: "error" },
    user: { text: "Username not found.", tone: "error" },
    exists: { text: "That member is already invited.", tone: "error" },
    unavailable: { text: "That shared diary is unavailable.", tone: "error" },
    origin: { text: "Reload and try again.", tone: "error" },
  };

  let notice: { text: string; tone: "ok" | "error" } | null = null;
  if (share && shareNotices[share]) notice = shareNotices[share];
  else if (saved) notice = { text: "Page saved.", tone: "ok" };
  else if (deleted) notice = { text: "Page torn out.", tone: "ok" };
  else if (bookSaved) notice = { text: "Diary cover updated.", tone: "ok" };
  else if (arrange === "1") notice = { text: "Page arrangement saved.", tone: "ok" };
  else if (arrange === "stale")
    notice = { text: "Pages changed in another tab. Reload and try again.", tone: "error" };
  else if (restore === "1") notice = { text: "Page restored.", tone: "ok" };
  else if (restore === "purged") notice = { text: "Page removed permanently.", tone: "ok" };
  else if (restore === "expired")
    notice = { text: "Restore window has closed.", tone: "error" };

  return (
    <DiaryTimelineHub
      bookTitle={bookTitle}
      coverUrl={coverUrl}
      entries={entries}
      tornPages={tornPages}
      sharedBooks={sharedBooks}
      canCreateShared={user.verifiedBadge}
      lockEnabled={lock.enabled}
      currentQuery={q}
      notice={notice}
      coverError={coverError ?? null}
      serverNowIso={new Date(nowMs).toISOString()}
    />
  );
}
