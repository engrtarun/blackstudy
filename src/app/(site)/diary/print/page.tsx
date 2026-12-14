import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { diaryBookSettings, diaryEntries } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { requireDiaryUnlocked } from "@/lib/diary-access";
import { redirect } from "next/navigation";
import { parseDiaryMediaLinks, diaryMediaEmbed } from "@/lib/diary-media";
import { DiaryPrintButton } from "@/components/diary/diary-print-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Print diary", robots: { index: false, follow: false } };

export default async function DiaryPrintPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary/print");
  if (!user.hasPassword) redirect("/start?next=/diary/print");
  await requireDiaryUnlocked(user.id, "/diary/print");
  const db = await getDb();
  const [[book], pages] = await Promise.all([
    db.select({ title: diaryBookSettings.title }).from(diaryBookSettings).where(eq(diaryBookSettings.userId, user.id)).limit(1),
    db.select().from(diaryEntries).where(and(eq(diaryEntries.userId, user.id), eq(diaryEntries.status, "sealed"))).orderBy(desc(diaryEntries.pageNumber)),
  ]);
  return <>
    <style>{`@media print { body * { visibility: hidden !important; } .diary-print, .diary-print * { visibility: visible !important; } .diary-print { position: absolute; inset: 0; width: 100%; max-width: none !important; padding: 0 !important; color: #111 !important; background: #fff !important; } .diary-no-print { display: none !important; } .diary-print-page { break-inside: avoid; break-after: page; border: 0 !important; padding: 12mm 8mm !important; } a { color: #111 !important; text-decoration: underline; } }`}</style>
    <main className="diary-print mx-auto max-w-3xl px-5 py-10 text-paper">
      <div className="diary-no-print mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card p-4"><div><p className="font-serif text-xl">Prepare your diary PDF</p><p className="mt-1 text-xs leading-5 text-muted">In the print dialog, choose “Save as PDF”. Linked image, video and audio are listed as clickable source links; media is not fetched or packed into the PDF.</p></div><DiaryPrintButton/><Link href="/diary" className="text-sm text-muted underline underline-offset-4">Back to diary</Link></div>
      <header className="mb-8 border-b-2 border-current pb-4"><p className="font-mono text-xs uppercase tracking-[0.2em]">BlackStudy · Private copy</p><h1 className="mt-2 font-serif text-4xl">{book?.title || "My Diary"}</h1><p className="mt-2 text-xs">Exported {new Date().toLocaleDateString("en-IN")}</p></header>
      {pages.map((page) => {
        let tags: string[] = [];
        try { const parsed: unknown = JSON.parse(page.tags); if (Array.isArray(parsed)) tags = parsed.filter((tag): tag is string => typeof tag === "string"); } catch { /* Skip malformed legacy tags. */ }
        const mediaLinks = parseDiaryMediaLinks(page.mediaLinks);
        return <article key={page.id} className="diary-print-page mb-6 rounded-lg border border-line p-5">
          <p className="font-mono text-[11px] uppercase tracking-wider">Page {page.pageNumber ?? "Draft"} · {new Date(page.entryDate).toLocaleDateString("en-IN", { dateStyle: "long" })}{page.mood ? ` · ${page.mood}` : ""}</p>
          <h2 className="mt-2 font-serif text-2xl">{page.title || "Untitled page"}</h2>
          <p className="mt-4 whitespace-pre-wrap text-sm leading-7">{page.body}</p>
          {tags.length ? <p className="mt-4 text-xs">Tags: {tags.map((tag) => `#${tag}`).join(" ")}</p> : null}
          {mediaLinks.length ? <div className="mt-4 space-y-2 border-t border-current/20 pt-3"><p className="text-xs font-semibold">Linked media (open in browser)</p>{mediaLinks.map((link) => { const media = diaryMediaEmbed(link); return <p key={link} className="break-all text-xs">[{media.kind}] {media.label}: <a href={link}>{link}</a></p>; })}</div> : null}
        </article>;
      })}
      {!pages.length ? <p className="py-10 text-center">There are no pages to print.</p> : null}
    </main>
  </>;
}
