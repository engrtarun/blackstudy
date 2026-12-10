import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { BookOpen, Flame } from "lucide-react";
import { getDb } from "@/db";
import { diaryBookSettings, diaryEntries } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { saveDiaryEntry } from "@/lib/actions/diary";
import { DeleteDiaryEntryButton } from "@/components/diary/delete-entry-button";
import { getDiaryStreak } from "@/lib/diary-streak";
import { DiaryVisibilityField } from "@/components/diary/diary-visibility-field";
import { DiaryMediaEmbeds } from "@/components/diary/diary-media-embeds";
import { parseDiaryMediaLinks } from "@/lib/diary-media";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Diary page", robots: { index: false, follow: false } };

export default async function DiaryEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  if (!user.hasPassword) redirect("/start?next=/diary");
  const { id } = await params;
  const db = await getDb();
  const [entry] = await db.select().from(diaryEntries).where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id))).limit(1);
  if (!entry) notFound();
  const [book] = await db.select({ title: diaryBookSettings.title, coverMimeType: diaryBookSettings.coverMimeType, updatedAt: diaryBookSettings.updatedAt })
    .from(diaryBookSettings).where(eq(diaryBookSettings.userId, user.id)).limit(1);
  const allPages = await db.select({ id: diaryEntries.id, entryDate: diaryEntries.entryDate }).from(diaryEntries).where(eq(diaryEntries.userId, user.id))
    .orderBy(desc(diaryEntries.entryDate)).limit(10_000);
  const pageIndex = allPages.findIndex((page) => page.id === entry.id);
  const pageNumber = pageIndex < 0 ? 1 : allPages.length - pageIndex;
  const olderPage = pageIndex >= 0 ? allPages[pageIndex + 1] : undefined;
  const newerPage = pageIndex > 0 ? allPages[pageIndex - 1] : undefined;
  const streak = getDiaryStreak(allPages.map((page) => page.entryDate));
  let tags: string[] = [];
  try { tags = JSON.parse(entry.tags); } catch { tags = []; }
  const mediaLinks = parseDiaryMediaLinks(entry.mediaLinks);
  return <main className="mx-auto max-w-3xl px-5 py-10 md:px-10 md:py-14">
    <Link href="/diary" className="group flex items-center gap-3 rounded-xl border border-line bg-card p-3 transition-colors hover:border-lime/40">
      <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-md bg-forest text-lime">
        {book?.coverMimeType ? <span aria-hidden="true" className="absolute inset-0 bg-cover bg-center opacity-70" style={{ backgroundImage: `url(/api/diary/cover?v=${encodeURIComponent(book.updatedAt)})` }} /> : <BookOpen aria-hidden="true" className="size-5" />}
        <span aria-hidden="true" className="absolute inset-0 bg-ink/20" />
      </span>
      <span className="min-w-0 flex-1"><span className="block truncate font-serif text-lg text-paper">{book?.title || "My Diary"}</span><span className="block text-xs text-muted">Page {pageNumber} of {allPages.length} · Open diary</span></span>
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-orange-300/20 bg-orange-300/5 px-2.5 py-1.5 text-xs text-orange-200"><Flame aria-hidden="true" className="size-3.5"/>{streak.currentStreak} day{streak.currentStreak === 1 ? "" : "s"}</span>
    </Link>
    <div className="mt-8 flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Private diary · Page {pageNumber}</p><h1 className="mt-2 font-serif text-3xl text-paper">{entry.title || "Untitled page"}</h1><p className="mt-2 text-sm text-muted">{new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(new Date(entry.entryDate))}</p></div><nav aria-label="Diary pages" className="flex gap-2 text-sm">{olderPage ? <Link href={`/diary/${olderPage.id}`} className="rounded-sm border border-line px-3 py-2 text-muted">← Previous</Link> : <span className="rounded-sm border border-line/50 px-3 py-2 text-muted/50">← Previous</span>}{newerPage ? <Link href={`/diary/${newerPage.id}`} className="rounded-sm border border-line px-3 py-2 text-muted">Next →</Link> : <span className="rounded-sm border border-line/50 px-3 py-2 text-muted/50">Next →</span>}</nav></div>
    <form action={saveDiaryEntry} className="mt-5 space-y-5"><input type="hidden" name="id" value={entry.id}/>
      <label className="block text-sm text-muted">Title <input name="title" defaultValue={entry.title} maxLength={160} className="mt-2 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper"/></label>
      <label className="block text-sm text-muted">Page <textarea name="body" required defaultValue={entry.body} maxLength={20000} rows={16} className="mt-2 w-full resize-y rounded-sm border border-line bg-forest p-4 leading-7 text-paper"/></label>
      <label className="block text-sm text-muted">Images, video or audio links<textarea name="mediaLinks" defaultValue={mediaLinks.join("\n")} maxLength={16000} rows={3} className="mt-2 w-full resize-y rounded-sm border border-line bg-forest p-3 text-sm text-paper" placeholder="Paste up to 8 HTTPS links, one per line"/><span className="mt-1 block text-xs leading-5 text-muted">Direct media files and YouTube, Vimeo or Spotify links embed. Linked media loads from its host.</span></label>
      <DiaryMediaEmbeds links={mediaLinks}/>
      <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm text-muted">Mood <select name="mood" defaultValue={entry.mood ?? ""} className="mt-2 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper"><option value="">Skip for now</option>{["great","good","okay","low","tough"].map((m) => <option key={m} value={m}>{m}</option>)}</select></label><label className="block text-sm text-muted">Tags <input name="tags" defaultValue={tags.join(", ")} maxLength={300} placeholder="study, ideas" className="mt-2 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper"/></label></div>
      <DiaryVisibilityField value={entry.visibility === "friends" ? "friends" : "private"} />
      <button className="min-h-11 rounded-sm bg-lime px-5 text-sm font-semibold text-ink">Save page</button>
    </form>
    <div className="mt-4 flex flex-wrap items-center gap-3"><DeleteDiaryEntryButton id={entry.id}/></div>
  </main>;
}
