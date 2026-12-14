import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, KeyRound, MailCheck, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getDiaryLockState } from "@/lib/diary-lock";
import { getDiaryRecoveryGrant } from "@/lib/diary-recovery";
import { getTurnstileSiteKey } from "@/lib/security";
import { DiaryRecoveryForm } from "@/components/diary/diary-recovery-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Recover your diary PIN",
  robots: { index: false, follow: false },
};

export default async function DiaryRecoverPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary/lock/recover");
  const lock = await getDiaryLockState(user.id);
  if (!lock.enabled) redirect("/settings/diary-lock");
  if (await getDiaryRecoveryGrant(user.id)) redirect("/settings/diary-lock?recovery=1");

  const siteKey = await getTurnstileSiteKey();
  // eslint-disable-next-line react-hooks/purity -- handshake timestamp for this server render
  const startedAt = Date.now();

  return (
    <main className="px-5 py-10 md:px-10 md:py-16">
      <div className="mx-auto max-w-2xl">
        <Link
          href="/diary/unlock"
          className="inline-flex items-center gap-2 text-xs text-muted hover:text-paper"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to unlock
        </Link>
        <p className="eyebrow mt-6">Account recovery</p>
        <h1 className="mt-3 font-serif text-4xl text-paper md:text-5xl">Forgot your diary PIN?</h1>
        <p className="mt-4 max-w-xl text-sm leading-7 text-muted">
          Your pages are safe. A code sent to the email on this account lets you choose a new
          four-digit PIN, and the old PIN stops working.
        </p>

        <section className="mt-7 rounded-[10px] border border-line bg-card p-5 md:p-7">
          <h2 className="flex items-center gap-2 font-serif text-2xl text-paper">
            <MailCheck className="size-5 text-lime" aria-hidden />
            Email recovery
          </h2>
          <div className="mt-4">
            <DiaryRecoveryForm startedAt={startedAt} siteKey={siteKey} />
          </div>
        </section>

        <section className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-[10px] border border-line bg-card p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-paper">
              <KeyRound className="size-4 text-lime" aria-hidden />
              No email access right now?
            </p>
            <p className="mt-2 text-xs leading-6 text-muted">
              Use your account password on the unlock screen. It opens the diary
              without changing the PIN.
            </p>
            <Link
              href="/diary/unlock"
              className="mt-3 inline-block text-xs text-lime underline underline-offset-4"
            >
              Open with password
            </Link>
          </div>
          <div className="rounded-[10px] border border-line bg-card p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-paper">
              <ShieldCheck className="size-4 text-lime" aria-hidden />
              What recovery cannot do
            </p>
            <p className="mt-2 text-xs leading-6 text-muted">
              It cannot reveal the old PIN or read a page. Support can only reset the lock after
              checking that the account belongs to you.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
