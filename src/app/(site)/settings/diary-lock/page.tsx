import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import {
  Clock3,
  KeyRound,
  LockKeyhole,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import { getDb } from "@/db";
import { diaryBiometricCredentials, diaryLockEvents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getDiaryLockState, lockClock } from "@/lib/diary-lock";
import { getDiaryRecoveryGrant } from "@/lib/diary-recovery";
import {
  AutoLockForm,
  ChangeDiaryPinForm,
  CompleteRecoveryForm,
  RemoveDiaryPinForm,
  SetDiaryPinForm,
} from "@/components/diary/diary-lock-forms";
import { BiometricPanel } from "@/components/diary/biometric-panel";
import { diaryAutoLockOption, diaryAutoLockSentence } from "@/lib/diary-auto-lock";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Diary lock",
  robots: { index: false, follow: false },
};

const eventCopy: Record<string, string> = {
  pin_set: "Diary lock turned on",
  pin_changed: "PIN changed",
  pin_removed: "Diary lock removed",
  recovery_requested: "Recovery email requested",
  recovery_completed: "New PIN set after recovery",
  biometric_added: "Fingerprint or face added",
  biometric_removed: "Fingerprint or face removed",
  grant_approved: "AI diary request approved",
  grant_denied: "AI diary request denied or revoked",
  auto_lock_changed: "Close time changed",
  lockout: "PIN cooldown started",
  admin_reset: "PIN reset by support",
};

function relativeLabel(iso: string) {
  const diff = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diff)) return "";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(iso));
}

export default async function DiaryLockSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ recovery?: string; device?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/diary-lock");
  if (!user.hasPassword) redirect("/start?next=/settings/diary-lock");

  const { recovery, device } = await searchParams;
  const db = await getDb();
  const [lock, recoveryGrant, biometrics, events] = await Promise.all([
    getDiaryLockState(user.id),
    getDiaryRecoveryGrant(user.id),
    db
      .select({ id: diaryBiometricCredentials.id, label: diaryBiometricCredentials.deviceLabel })
      .from(diaryBiometricCredentials)
      .where(eq(diaryBiometricCredentials.userId, user.id))
      .limit(10),
    db
      .select({
        id: diaryLockEvents.id,
        event: diaryLockEvents.event,
        detail: diaryLockEvents.detail,
        createdAt: diaryLockEvents.createdAt,
      })
      .from(diaryLockEvents)
      .where(eq(diaryLockEvents.userId, user.id))
      .orderBy(desc(diaryLockEvents.createdAt))
      .limit(8),
  ]);
  const autoLock = diaryAutoLockOption(lock.autoLockSeconds);

  return (
    <main className="mx-auto max-w-4xl px-5 py-10 md:px-10 md:py-14">
      <Link
        href="/diary"
        className="text-xs text-muted underline underline-offset-4 hover:text-paper"
      >
        ← Back to diary
      </Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Privacy controls</p>
          <h1 className="mt-3 font-serif text-4xl text-paper md:text-5xl">Diary lock</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">
            A four-digit PIN in front of your private pages. Signing in still leaves the book
            closed, and an AI client needs your explicit approval even when diary sharing is on.
          </p>
        </div>
        <span
          className={
            lock.enabled
              ? "inline-flex items-center gap-2 rounded-full border border-[#ff5624]/35 bg-[#ff5624]/10 px-3 py-1.5 text-xs font-medium text-[#ff5624]"
              : "inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1.5 text-xs text-muted"
          }
        >
          <LockKeyhole className="size-3.5" aria-hidden />
          {lock.enabled ? "Lock is on" : "No PIN yet"}
        </span>
      </div>

      {recovery && recoveryGrant ? (
        <section className="diary-pop mt-8 rounded-[10px] border border-[#ff5624]/35 bg-[#ff5624]/10 p-5 md:p-7">
          <p className="flex items-center gap-2 text-sm font-medium text-[#ff5624]">
            <MailCheck className="size-4" aria-hidden />
            Email verified
          </p>
          <h2 className="mt-2 font-serif text-2xl text-paper">Choose a new PIN</h2>
          <CompleteRecoveryForm />
        </section>
      ) : null}

      {device === "removed" ? (
        <p role="status" className="mt-6 rounded-md border border-[#ff5624]/30 bg-[#ff5624]/10 px-4 py-3 text-sm text-paper">
          That device can no longer open the diary. Your PIN still works.
        </p>
      ) : null}
      {device === "origin" ? (
        <p role="status" className="mt-6 rounded-md border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          That request could not be verified. Reload and try again.
        </p>
      ) : null}

      {!lock.enabled ? (
        <section className="mt-8 rounded-[10px] border border-line bg-card p-5 md:p-7">
          <div className="flex gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#ff5624]/25 bg-[#ff5624]/10 text-[#ff5624]">
              <LockKeyhole className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-serif text-2xl text-paper">Lock your diary</h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                Pick a PIN only you know. The PIN is stored as a one-way hash, so support can
                reset it but never read it.
              </p>
            </div>
          </div>
          <SetDiaryPinForm />
        </section>
      ) : (
        <>
          <section className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-[10px] border border-line bg-card p-4">
              <p className="eyebrow">Status</p>
              <p className="mt-2 flex items-center gap-2 text-sm font-medium text-[#ff5624]">
                <ShieldCheck className="size-4" aria-hidden />
                Locked
              </p>
              <p className="mt-1 text-xs text-muted">
                {lock.changedAt
                  ? `PIN last changed ${relativeLabel(lock.changedAt)}`
                  : "PIN is set"}
              </p>
            </div>
            <div className="rounded-[10px] border border-line bg-card p-4">
              <p className="eyebrow">Auto-lock</p>
              <p className="mt-2 flex items-center gap-2 text-sm font-medium text-paper">
                <Clock3 className="size-4 text-[#ff5624]" aria-hidden />
                {autoLock.status}
              </p>
              <p className="mt-1 text-xs text-muted">{diaryAutoLockSentence(lock.autoLockSeconds)}</p>
            </div>
            <div className="rounded-[10px] border border-line bg-card p-4">
              <p className="eyebrow">Wrong tries</p>
              <p className="mt-2 flex items-center gap-2 text-sm font-medium text-paper">
                <KeyRound className="size-4 text-[#ff5624]" aria-hidden />
                {lock.lockedForSeconds > 0
                  ? `Wait ${lockClock(lock.lockedForSeconds)}`
                  : `${lock.failedAttempts} since the last unlock`}
              </p>
              <p className="mt-1 text-xs text-muted">
                {lock.lockedForSeconds > 0
                  ? "A cooldown is active. The password still works."
                  : lock.failedAttempts >= 5
                    ? "One wrong try now starts the next, longer wait. Your password still works."
                    : "Five free tries, then 30 seconds, 2 minutes, 10 minutes."}
              </p>
            </div>
          </section>

          <section className="mt-6 rounded-[10px] border border-line bg-card p-5 md:p-7">
            <h2 className="font-serif text-2xl text-paper">When the book closes</h2>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">
              Choose how long the diary stays open after you leave it. The default closes the
              book the moment you open another page or shut the tab. A longer window is easier
              for slow reading, a shorter one is safer on a shared device.
            </p>
            <AutoLockForm current={lock.autoLockSeconds} />
          </section>

          <section className="mt-6 rounded-[10px] border border-line bg-card p-5 md:p-7">
            <h2 className="font-serif text-2xl text-paper">Change PIN</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              The current PIN and your account password are both required.
            </p>
            <ChangeDiaryPinForm />
          </section>

          <div className="mt-6">
            <BiometricPanel devices={biometrics} lockEnabled={lock.enabled} />
          </div>

          <section className="mt-6 rounded-[10px] border border-line bg-card p-5 md:p-7">
            <h2 className="font-serif text-2xl text-paper">Recovery</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Forgot the PIN? A six-digit code goes to the email on your account and lets you
              choose a new PIN. The code cannot read a page or reveal the old PIN.
            </p>
            <Link
              href="/diary/lock/recover"
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-sm border border-line px-4 text-sm text-paper hover:border-[#ff5624]/60"
            >
              <MailCheck className="size-4 text-[#ff5624]" aria-hidden />
              Recover with email
            </Link>
          </section>

          <details className="mt-6 rounded-[10px] border border-line bg-card p-5 md:p-7">
            <summary className="cursor-pointer text-sm font-medium text-paper">
              Turn the lock off
            </summary>
            <p className="mt-3 text-sm leading-6 text-muted">
              This removes the PIN and every device unlock. Your pages are untouched.
            </p>
            <RemoveDiaryPinForm />
          </details>
        </>
      )}

      <section className="mt-8 rounded-[10px] border border-line bg-card p-5 md:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl text-paper">Recent lock activity</h2>
            <p className="mt-1 text-xs text-muted">
              A small, private trail. Page text is never written here.
            </p>
          </div>
          <Link
            href="/settings/ai-access"
            className="text-xs text-muted underline underline-offset-4 hover:text-paper"
          >
            AI and MCP access →
          </Link>
        </div>
        {events.length ? (
          <ol className="mt-4 divide-y divide-line">
            {events.map((event) => (
              <li key={event.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                <span className="text-sm text-paper">{eventCopy[event.event] ?? event.event}</span>
                <span className="font-mono text-[11px] text-muted">
                  {relativeLabel(event.createdAt)}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-sm text-muted">
            Nothing yet. Turning the lock on adds the first entry.
          </p>
        )}
      </section>
    </main>
  );
}
