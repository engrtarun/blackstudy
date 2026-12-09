import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck, Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/db";
import { diaryAiSharing } from "@/db/schema";
import { eq } from "drizzle-orm";
import { setDiaryAiSharing } from "@/lib/actions/diary";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "AI and MCP access", robots: { index: false, follow: false } };

export default async function AiAccessPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/ai-access");
  const db = await getDb();
  const [sharing] = await db.select({ enabled: diaryAiSharing.enabled }).from(diaryAiSharing).where(eq(diaryAiSharing.userId, user.id)).limit(1);
  const enabled = sharing?.enabled === 1;
  return <main className="mx-auto max-w-3xl px-5 py-10 md:px-10 md:py-14">
    <p className="eyebrow">Privacy controls</p><h1 className="mt-3 font-serif text-4xl text-paper md:text-5xl">AI and MCP access</h1>
    <p className="mt-4 max-w-2xl text-sm leading-7 text-muted">Choose whether your connected Creator MCP clients can use your private diary. Your choice applies to all AI clients connected to this account.</p>
    <section className="mt-8 rounded-md border border-line bg-forest/50 p-5 md:p-6">
      <div className="flex gap-3"><ShieldCheck className="mt-0.5 size-5 text-lime"/><div><h2 className="text-lg font-medium text-paper">{enabled ? "Diary sharing is on" : "Diary sharing is off"}</h2><p className="mt-2 text-sm leading-7 text-muted">{enabled ? "Connected Creator MCP clients can read and add pages for you. Turn this off any time to block diary tools." : "If an AI friend asks for diary access, it will tell you to turn this on here first. Until you do, it cannot read or write any diary pages."}</p></div></div>
      <form action={setDiaryAiSharing} className="mt-5"><input type="hidden" name="enabled" value={enabled ? "0" : "1"}/><button className={enabled ? "min-h-11 rounded-sm border border-line px-4 text-sm text-paper hover:border-[#f0b4a6]" : "min-h-11 rounded-sm bg-lime px-4 text-sm font-semibold text-ink"}>{enabled ? "Turn diary sharing off" : "Share with my personal AI friends"}</button></form>
      <p className="mt-4 text-xs leading-6 text-muted">This switch applies to all connected Creator MCP clients on your account. Diary text is sent to the AI provider when a tool returns it; provider privacy settings apply.</p>
    </section>
    <section className="mt-4 rounded-md border border-line p-5 md:p-6"><div className="flex gap-3"><Sparkles className="mt-0.5 size-5 text-lime"/><div><h2 className="text-lg font-medium text-paper">Creator MCP connections</h2><p className="mt-2 text-sm leading-7 text-muted">View or revoke existing article-writing credentials, see their last use, and review the tools they can call.</p><Link href="/creator-mcp#token" className="mt-4 inline-flex min-h-10 items-center rounded-sm border border-line px-3 text-sm text-paper hover:border-lime">Manage Creator MCP</Link></div></div></section>
    <Link href="/diary" className="mt-6 inline-block text-sm text-muted underline underline-offset-4">Back to diary</Link>
  </main>;
}
