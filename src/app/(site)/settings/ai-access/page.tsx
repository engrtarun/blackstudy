import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bot, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/db";
import { diaryAiSharing } from "@/db/schema";
import { eq } from "drizzle-orm";
import { setDiaryAiSharing } from "@/lib/actions/diary";
import {
  getDiaryLockState,
  listActiveDiaryGrants,
  listPendingDiaryGrants,
} from "@/lib/diary-lock";
import { DiaryGrantPanel } from "@/components/diary/diary-grant-panel";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI and MCP access", robots: { index: false, follow: false } };

const grantNotice: Record<string, string> = {
  revoked: "AI diary access was revoked.",
  origin: "That request could not be verified. Reload and try again.",
};

export default async function AiAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; grant?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/ai-access");
  const { saved, grant } = await searchParams;
  const db = await getDb();
  const [sharing] = await db.select({ enabled: diaryAiSharing.enabled }).from(diaryAiSharing).where(eq(diaryAiSharing.userId, user.id)).limit(1);
  const [lock, pending, active] = await Promise.all([
    getDiaryLockState(user.id),
    listPendingDiaryGrants(user.id),
    listActiveDiaryGrants(user.id),
  ]);
  const enabled = sharing?.enabled === 1;
  return <main className="mx-auto max-w-3xl px-5 py-10 md:px-10 md:py-14">
    <p className="eyebrow">Privacy controls</p><h1 className="mt-3 font-serif text-4xl text-paper md:text-5xl">AI and MCP access</h1>
    <p className="mt-4 max-w-2xl text-sm leading-7 text-muted">Choose whether your connected Creator MCP clients can use your private diary. Your choice applies to all AI clients connected to this account.</p>

    {saved || grant ? (
      <p role="status" className="mt-5 rounded-md border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
        {grant ? grantNotice[grant] ?? "AI access updated." : "Your AI access setting was saved."}
      </p>
    ) : null}

    <section className="mt-8 rounded-md border border-line bg-forest/50 p-5 md:p-6">
      <div className="flex gap-3"><ShieldCheck className="mt-0.5 size-5 text-lime"/><div><h2 className="text-lg font-medium text-paper">{enabled ? "Diary sharing is on" : "Diary sharing is off"}</h2><p className="mt-2 text-sm leading-7 text-muted">{enabled ? "Connected Creator MCP clients can ask for diary access. Each request still needs your approval on this page while the PIN lock is on." : "If an AI friend asks for diary access, it will tell you to turn this on here first. Until you do, it cannot read or write any diary pages."}</p></div></div>
      <form action={setDiaryAiSharing} className="mt-5"><input type="hidden" name="enabled" value={enabled ? "0" : "1"}/><button className={enabled ? "min-h-11 rounded-sm border border-line px-4 text-sm text-paper hover:border-[#f0b4a6]" : "min-h-11 rounded-sm bg-lime px-4 text-sm font-semibold text-ink"}>{enabled ? "Turn diary sharing off" : "Share with my personal AI friends"}</button></form>
      <p className="mt-4 text-xs leading-6 text-muted">This switch applies to all connected Creator MCP clients on your account. Diary text is sent to the AI provider when a tool returns it; provider privacy settings apply.</p>
    </section>

    <section className="mt-4 rounded-md border border-line p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3">
          <LockKeyhole className="mt-0.5 size-5 text-lime" />
          <div>
            <h2 className="text-lg font-medium text-paper">Diary PIN</h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              {lock.enabled
                ? "The PIN is on. A browser session does not satisfy it for an AI client: every new AI request waits here for your approval."
                : "No PIN is set. Adding one keeps the diary closed even when a client has diary sharing, and still lets you approve one short AI request at a time."}
            </p>
          </div>
        </div>
        <span className={lock.enabled ? "rounded-full border border-lime/30 bg-lime/10 px-3 py-1 text-xs text-lime" : "rounded-full border border-line px-3 py-1 text-xs text-muted"}>
          {lock.enabled ? "Lock on" : "No PIN"}
        </span>
      </div>
      <Link href="/settings/diary-lock" className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-sm border border-line px-4 text-sm text-paper hover:border-lime">
        <LockKeyhole className="size-4" aria-hidden />
        {lock.enabled ? "Manage diary lock" : "Set a diary PIN"}
      </Link>
    </section>

    <section className="mt-4 rounded-md border border-line p-5 md:p-6">
      <div className="flex gap-3">
        <Bot className="mt-0.5 size-5 text-lime" />
        <div>
          <h2 className="text-lg font-medium text-paper">Waiting for your approval</h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            Approving gives one AI client a ten-minute permission for the diary. It never receives
            the PIN, and you can revoke the permission here.
          </p>
        </div>
      </div>
      <DiaryGrantPanel pending={pending} active={active} lockEnabled={lock.enabled} />
    </section>

    <section className="mt-4 rounded-md border border-line p-5 md:p-6"><div className="flex gap-3"><Sparkles className="mt-0.5 size-5 text-lime"/><div><h2 className="text-lg font-medium text-paper">Creator MCP connections</h2><p className="mt-2 text-sm leading-7 text-muted">View or revoke existing article-writing credentials, see their last use, and review the tools they can call.</p><Link href="/creator-mcp#token" className="mt-4 inline-flex min-h-10 items-center rounded-sm border border-line px-3 text-sm text-paper hover:border-lime">Manage Creator MCP</Link></div></div></section>
    <Link href="/diary" className="mt-6 inline-block text-sm text-muted underline underline-offset-4">Back to diary</Link>
  </main>;
}
