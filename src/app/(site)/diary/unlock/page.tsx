import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { diaryBookSettings, diaryEntries } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getDiaryLockState, isDiaryUnlockedForSession } from "@/lib/diary-lock";
import { countBiometricDevices } from "@/lib/diary-webauthn";
import { DiaryUnlockStage } from "@/components/diary/unlock-stage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Unlock your diary",
  robots: { index: false, follow: false },
};

function safeNext(value: string | string[] | undefined) {
  const path = Array.isArray(value) ? value[0] : value;
  if (!path) return "/diary";
  if (path === "/diary" || path.startsWith("/diary/")) return path;
  return "/diary";
}

export default async function DiaryUnlockPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  const { next } = await searchParams;
  const nextPath = safeNext(next);
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);

  const lock = await getDiaryLockState(user.id);
  if (!lock.enabled || (await isDiaryUnlockedForSession(user.id))) redirect(nextPath);

  const db = await getDb();
  const [biometricCount, bookRows, pageRows] = await Promise.all([
    countBiometricDevices(user.id),
    db
      .select({
        title: diaryBookSettings.title,
        coverMimeType: diaryBookSettings.coverMimeType,
        updatedAt: diaryBookSettings.updatedAt,
      })
      .from(diaryBookSettings)
      .where(eq(diaryBookSettings.userId, user.id))
      .limit(1),
    db
      .select({ pages: sql<number>`count(*)` })
      .from(diaryEntries)
      .where(and(eq(diaryEntries.userId, user.id), eq(diaryEntries.status, "sealed"))),
  ]);

  const coverUrl = bookRows[0]?.coverMimeType
    ? `/api/diary/cover?v=${encodeURIComponent(bookRows[0].updatedAt)}`
    : null;

  const changedLabel = lock.changedAt
    ? new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kolkata",
      }).format(new Date(lock.changedAt))
    : null;

  return (
    <DiaryUnlockStage
      title={bookRows[0]?.title?.trim() || "My diary"}
      coverUrl={coverUrl}
      pageCount={Number(pageRows[0]?.pages ?? 0)}
      changedLabel={changedLabel}
      nextPath={nextPath}
      lockedForSeconds={lock.lockedForSeconds}
      autoLockSeconds={lock.autoLockSeconds}
      hasPassword={user.hasPassword}
      biometricAvailable={biometricCount > 0}
    />
  );
}
