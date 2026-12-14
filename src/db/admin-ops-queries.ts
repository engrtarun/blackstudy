import "server-only";
import { desc, eq, inArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  adminAuditLog,
  articles,
  contributions,
  creatorAccessTokens,
  diaryAiSharing,
  diaryBookSettings,
  diaryEntries,
  diaryLocks,
  passwordResetChallenges,
  rateLimits,
  resources,
  reviews,
  searchQueries,
  sharedDiaryBooks,
  sharedDiaryEntries,
  signupChallenges,
  subjects,
  userFollows,
  userSessions,
  users,
} from "@/db/schema";

export type AdminUserDetail = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  role: "member" | "trusted" | "banned";
  verifiedBadge: boolean;
  yellowBadge: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
  followerOffset: number;
  createdAt: string;
  updatedAt: string;
  articleCount: number;
  followerCount: number;
  sessionCount: number;
  creatorTokenCount: number;
  diaryEntryCount: number;
  diaryAiEnabled: boolean;
  diaryTitle: string | null;
  diaryLockEnabled: boolean;
  diaryLockChangedAt: string | null;
  diaryLockFailedAttempts: number;
  diaryLockLockedUntil: string | null;
};

export async function getAdminUserDetail(id: string): Promise<AdminUserDetail | null> {
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!user) return null;

  const [
    [articleCount],
    [followerCount],
    [sessionCount],
    [creatorTokenCount],
    [diaryEntryCount],
    [diaryAi],
    [diarySettings],
    [diaryLock],
  ] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(articles)
      .where(eq(articles.authorId, id)),
    db
      .select({ count: sql<number>`count(*)` })
      .from(userFollows)
      .where(eq(userFollows.followingId, id)),
    db
      .select({ count: sql<number>`count(*)` })
      .from(userSessions)
      .where(eq(userSessions.userId, id)),
    db
      .select({ count: sql<number>`count(*)` })
      .from(creatorAccessTokens)
      .where(eq(creatorAccessTokens.userId, id)),
    db
      .select({ count: sql<number>`count(*)` })
      .from(diaryEntries)
      .where(eq(diaryEntries.userId, id)),
    db
      .select({ enabled: diaryAiSharing.enabled })
      .from(diaryAiSharing)
      .where(eq(diaryAiSharing.userId, id))
      .limit(1),
    db
      .select({ title: diaryBookSettings.title })
      .from(diaryBookSettings)
      .where(eq(diaryBookSettings.userId, id))
      .limit(1),
    db
      .select({
        changedAt: diaryLocks.changedAt,
        failedAttempts: diaryLocks.failedAttempts,
        lockedUntil: diaryLocks.lockedUntil,
      })
      .from(diaryLocks)
      .where(eq(diaryLocks.userId, id))
      .limit(1),
  ]);

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    location: user.location,
    website: user.website,
    role: user.role,
    verifiedBadge: user.verifiedBadge === 1,
    yellowBadge: user.yellowBadge === 1,
    hasPassword: Boolean(user.passwordHash),
    hasGoogle: Boolean(user.googleId),
    followerOffset: user.followerOffset,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    articleCount: Number(articleCount?.count ?? 0),
    followerCount: Number(followerCount?.count ?? 0) + user.followerOffset,
    sessionCount: Number(sessionCount?.count ?? 0),
    creatorTokenCount: Number(creatorTokenCount?.count ?? 0),
    diaryEntryCount: Number(diaryEntryCount?.count ?? 0),
    diaryAiEnabled: diaryAi?.enabled === 1,
    diaryTitle: diarySettings?.title ?? null,
    diaryLockEnabled: Boolean(diaryLock),
    diaryLockChangedAt: diaryLock?.changedAt ?? null,
    diaryLockFailedAttempts: diaryLock?.failedAttempts ?? 0,
    diaryLockLockedUntil: diaryLock?.lockedUntil ?? null,
  };
}

export type AdminDiaryEntry = {
  id: string;
  title: string;
  body: string;
  mood: string | null;
  tags: string[];
  entryDate: string;
  createdAt: string;
  updatedAt: string;
};

export type AdminSharedDiary = {
  id: string;
  title: string;
  status: "pending" | "accepted" | "declined" | "revoked";
  ownerUserId: string;
  invitedUserId: string;
  ownerUsername: string | null;
  invitedUsername: string | null;
  entries: (AdminDiaryEntry & { authorUserId: string; authorUsername: string | null })[];
};

function parseTags(value: string): string[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.filter((tag): tag is string => typeof tag === "string") : [];
  } catch {
    return [];
  }
}

export async function getAdminDiary(userId: string): Promise<{
  settingsTitle: string;
  entries: AdminDiaryEntry[];
  shared: AdminSharedDiary[];
}> {
  const db = await getDb();
  const [settingsRows, entryRows, sharedBookRows] = await Promise.all([
    db
      .select({ title: diaryBookSettings.title })
      .from(diaryBookSettings)
      .where(eq(diaryBookSettings.userId, userId))
      .limit(1),
    db
      .select({
        id: diaryEntries.id,
        title: diaryEntries.title,
        body: diaryEntries.body,
        mood: diaryEntries.mood,
        tags: diaryEntries.tags,
        entryDate: diaryEntries.entryDate,
        createdAt: diaryEntries.createdAt,
        updatedAt: diaryEntries.updatedAt,
      })
      .from(diaryEntries)
      .where(eq(diaryEntries.userId, userId))
      .orderBy(desc(diaryEntries.entryDate), desc(diaryEntries.updatedAt))
      .limit(200),
    db
      .select({
        id: sharedDiaryBooks.id,
        title: sharedDiaryBooks.title,
        status: sharedDiaryBooks.status,
        ownerUserId: sharedDiaryBooks.ownerUserId,
        invitedUserId: sharedDiaryBooks.invitedUserId,
      })
      .from(sharedDiaryBooks)
      .where(
        or(
          eq(sharedDiaryBooks.ownerUserId, userId),
          eq(sharedDiaryBooks.invitedUserId, userId),
        ),
      )
      .orderBy(desc(sharedDiaryBooks.updatedAt))
      .limit(20),
  ]);

  const bookIds = sharedBookRows.map((book) => book.id);
  const sharedEntries =
    bookIds.length > 0
      ? await db
          .select({
            id: sharedDiaryEntries.id,
            bookId: sharedDiaryEntries.bookId,
            authorUserId: sharedDiaryEntries.authorUserId,
            title: sharedDiaryEntries.title,
            body: sharedDiaryEntries.body,
            mood: sharedDiaryEntries.mood,
            tags: sharedDiaryEntries.tags,
            entryDate: sharedDiaryEntries.entryDate,
            createdAt: sharedDiaryEntries.createdAt,
            updatedAt: sharedDiaryEntries.updatedAt,
          })
          .from(sharedDiaryEntries)
          .where(inArray(sharedDiaryEntries.bookId, bookIds))
          .orderBy(desc(sharedDiaryEntries.entryDate))
          .limit(200)
      : [];

  const relatedUserIds = Array.from(
    new Set(
      sharedBookRows.flatMap((book) => [book.ownerUserId, book.invitedUserId]).concat(
        sharedEntries.map((entry) => entry.authorUserId),
      ),
    ),
  );
  const names =
    relatedUserIds.length > 0
      ? await db
          .select({ id: users.id, username: users.username })
          .from(users)
          .where(inArray(users.id, relatedUserIds))
      : [];
  const usernameById = new Map(names.map((row) => [row.id, row.username]));

  const entriesByBook = new Map<string, AdminSharedDiary["entries"]>();
  for (const entry of sharedEntries) {
    const list = entriesByBook.get(entry.bookId) ?? [];
    list.push({
      id: entry.id,
      title: entry.title,
      body: entry.body,
      mood: entry.mood,
      tags: parseTags(entry.tags),
      entryDate: entry.entryDate,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
      authorUserId: entry.authorUserId,
      authorUsername: usernameById.get(entry.authorUserId) ?? null,
    });
    entriesByBook.set(entry.bookId, list);
  }

  return {
    settingsTitle: settingsRows[0]?.title ?? "My Diary",
    entries: entryRows.map((entry) => ({
      ...entry,
      tags: parseTags(entry.tags),
    })),
    shared: sharedBookRows.map((book) => ({
      id: book.id,
      title: book.title,
      status: book.status,
      ownerUserId: book.ownerUserId,
      invitedUserId: book.invitedUserId,
      ownerUsername: usernameById.get(book.ownerUserId) ?? null,
      invitedUsername: usernameById.get(book.invitedUserId) ?? null,
      entries: entriesByBook.get(book.id) ?? [],
    })),
  };
}

export type AdminPlatformCounts = {
  users: number;
  articles: number;
  publishedArticles: number;
  pendingArticles: number;
  resources: number;
  reviews: number;
  contributions: number;
  subjects: number;
  diaryEntries: number;
  sharedDiaries: number;
  activeSessions: number;
  creatorTokens: number;
  searchQueries: number;
  rateLimitRows: number;
  signupChallenges: number;
  passwordResetChallenges: number;
  auditRows: number;
};

export async function getAdminPlatformCounts(): Promise<AdminPlatformCounts> {
  const db = await getDb();

  const [
    [userRow],
    [articleRow],
    [publishedRow],
    [pendingRow],
    [resourceRow],
    [reviewRow],
    [contributionRow],
    [subjectRow],
    [diaryRow],
    [sharedRow],
    [sessionRow],
    [creatorRow],
    [searchRow],
    [rateRow],
    [signupRow],
    [resetRow],
    [auditRow],
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(users),
    db.select({ count: sql<number>`count(*)` }).from(articles),
    db
      .select({ count: sql<number>`count(*)` })
      .from(articles)
      .where(eq(articles.status, "published")),
    db
      .select({ count: sql<number>`count(*)` })
      .from(articles)
      .where(eq(articles.status, "pending")),
    db.select({ count: sql<number>`count(*)` }).from(resources),
    db.select({ count: sql<number>`count(*)` }).from(reviews),
    db.select({ count: sql<number>`count(*)` }).from(contributions),
    db.select({ count: sql<number>`count(*)` }).from(subjects),
    db.select({ count: sql<number>`count(*)` }).from(diaryEntries),
    db.select({ count: sql<number>`count(*)` }).from(sharedDiaryBooks),
    db.select({ count: sql<number>`count(*)` }).from(userSessions),
    db.select({ count: sql<number>`count(*)` }).from(creatorAccessTokens),
    db.select({ count: sql<number>`count(*)` }).from(searchQueries),
    db.select({ count: sql<number>`count(*)` }).from(rateLimits),
    db.select({ count: sql<number>`count(*)` }).from(signupChallenges),
    db.select({ count: sql<number>`count(*)` }).from(passwordResetChallenges),
    db.select({ count: sql<number>`count(*)` }).from(adminAuditLog),
  ]);

  return {
    users: Number(userRow?.count ?? 0),
    articles: Number(articleRow?.count ?? 0),
    publishedArticles: Number(publishedRow?.count ?? 0),
    pendingArticles: Number(pendingRow?.count ?? 0),
    resources: Number(resourceRow?.count ?? 0),
    reviews: Number(reviewRow?.count ?? 0),
    contributions: Number(contributionRow?.count ?? 0),
    subjects: Number(subjectRow?.count ?? 0),
    diaryEntries: Number(diaryRow?.count ?? 0),
    sharedDiaries: Number(sharedRow?.count ?? 0),
    activeSessions: Number(sessionRow?.count ?? 0),
    creatorTokens: Number(creatorRow?.count ?? 0),
    searchQueries: Number(searchRow?.count ?? 0),
    rateLimitRows: Number(rateRow?.count ?? 0),
    signupChallenges: Number(signupRow?.count ?? 0),
    passwordResetChallenges: Number(resetRow?.count ?? 0),
    auditRows: Number(auditRow?.count ?? 0),
  };
}

/** Recent users for the ops console's "latest accounts" ledger. */
export async function listRecentAdminUsers(limit = 8) {
  const db = await getDb();
  return db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt))
    .limit(limit);
}
