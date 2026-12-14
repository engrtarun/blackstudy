import "server-only";
import { redirect } from "next/navigation";
import {
  closeBookOnEntry,
  isDiaryLockedForUser,
  isDiaryUnlockedForSession,
  touchDiaryUnlock,
} from "@/lib/diary-lock";

/**
 * Escape hatch used by the unlock screen itself. Every other diary surface
 * checks this before reading a page, a cover or an export.
 */
export function diaryUnlockHref(nextPath = "/diary") {
  const safe = nextPath.startsWith("/diary") ? nextPath : "/diary";
  return `/diary/unlock?next=${encodeURIComponent(safe)}`;
}

/**
 * A live session is not enough: the diary wants its PIN. This is a redirect,
 * so it must be called before any write in a Server Action as well.
 */
export async function requireDiaryUnlocked(userId: string, nextPath = "/diary") {
  // A refresh or full navigation unloads the tab before the beacon lands. This
  // decision is made here, before the book is rendered.
  await closeBookOnEntry(userId);
  if (!(await isDiaryLockedForUser(userId))) return;
  if (!(await isDiaryUnlockedForSession(userId))) redirect(diaryUnlockHref(nextPath));
  // Reading extends the open window without waking a closed book.
  await touchDiaryUnlock(userId);
}

export async function isDiaryOpen(userId: string) {
  if (!(await isDiaryLockedForUser(userId))) return true;
  return isDiaryUnlockedForSession(userId);
}
