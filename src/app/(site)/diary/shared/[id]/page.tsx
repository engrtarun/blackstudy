import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, or } from "drizzle-orm";
import { ArrowLeft, BookOpen, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { sharedDiaryBooks, sharedDiaryEntries, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { saveSharedDiaryPage } from "@/lib/actions/diary";
import { DiaryMediaEmbeds } from "@/components/diary/diary-media-embeds";
import { parseDiaryMediaLinks } from "@/lib/diary-media";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Shared diary", robots: { index: false, follow: false } };

function tagsOf(value: string) {
  try { const tags = JSON.parse(value); return Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === "string") : []; }
  catch { return []; }
}

export default async function SharedDiaryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  const { id } = await params;
  const { saved, error } = await searchParams;
  const db = await getDb();
  const [book] = await db.select({ id: sharedDiaryBooks.id, title: sharedDiaryBooks.title, ownerId: sharedDiaryBooks.ownerUserId, invitedId: sharedDiaryBooks.invitedUserId, status: sharedDiaryBooks.status })
    .from(sharedDiaryBooks).where(and(eq(sharedDiaryBooks.id, id), eq(sharedDiaryBooks.status, "accepted"), or(eq(sharedDiaryBooks.ownerUserId, user.id), eq(sharedDiaryBooks.invitedUserId, user.id))!)).limit(1);
  if (!book) redirect("/diary?share=unavailable");
  const [members, pages] = await Promise.all([
    db.select({ id: users.id, username: users.username, name: users.name }).from(users).where(or(eq(users.id, book.ownerId), eq(users.id, book.invitedId))),
    db.select({ id: sharedDiaryEntries.id, title: sharedDiaryEntries.title, body: sharedDiaryEntries.body, mood: sharedDiaryEntries.mood, tags: sharedDiaryEntries.tags, mediaLinks: sharedDiaryEntries.mediaLinks, entryDate: sharedDiaryEntries.entryDate, authorUserId: sharedDiaryEntries.authorUserId, authorName: users.name, authorUsername: users.username })
      .from(sharedDiaryEntries).innerJoin(users, eq(sharedDiaryEntries.authorUserId, users.id)).where(eq(sharedDiaryEntries.bookId, id)).orderBy(asc(sharedDiaryEntries.entryDate)),
  ]);
  const memberNames = members.map((member) => member.name).join(" + ");

  return <main className="mx-auto max-w-4xl px-5 py-10 md:px-10 md:py-14">
    <Link href="/diary" className="inline-flex items-center gap-2 text-sm text-muted hover:text-paper"><ArrowLeft className="size-4"/>All diaries</Link>
    <header className="mt-7 rounded-xl border border-line bg-forest p-6 sm:p-8"><div className="flex items-center gap-3 text-lime"><BookOpen className="size-5"/><span className="eyebrow">Shared diary · private to two members</span></div><h1 className="mt-3 font-serif text-4xl text-paper">{book.title}</h1><p className="mt-2 flex items-center gap-2 text-sm text-muted"><Users className="size-4"/>{memberNames}</p><p className="mt-4 text-xs leading-5 text-muted">Only these two accounts can open this accepted shared book. The owner’s personal diary is separate.</p></header>
    {saved && <p role="status" className="mt-5 rounded-lg border border-lime/20 bg-lime/5 p-3 text-sm text-lime">Page saved to your shared diary.</p>}
    {error && <p role="alert" className="mt-5 rounded-lg border border-red-300/20 bg-red-300/5 p-3 text-sm text-red-200">Add some page text (up to 20,000 characters) and try again.</p>}
    <section className="mt-7 rounded-xl border border-line bg-card p-5 sm:p-6"><h2 className="font-serif text-2xl text-paper">Write a shared page</h2><p className="mt-1 text-xs text-muted">Both accepted members can add pages. Each writer can edit only their own pages.</p>
      <form action={saveSharedDiaryPage} className="mt-4 space-y-3"><input type="hidden" name="bookId" value={id}/><label className="block text-xs text-muted">Page title<input name="title" maxLength={160} className="mt-1.5 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper"/></label><label className="block text-xs text-muted">Your thoughts<textarea name="body" required maxLength={20000} rows={6} className="mt-1.5 w-full rounded-sm border border-line bg-forest p-3 text-paper"/></label><div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs text-muted">Mood<select name="mood" defaultValue="" className="mt-1.5 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper"><option value="">Choose mood (optional)</option><option value="great">Great</option><option value="good">Good</option><option value="okay">Okay</option><option value="low">Low</option><option value="tough">Tough</option></select></label><label className="block text-xs text-muted">Tags<input name="tags" maxLength={256} placeholder="comma, separated" className="mt-1.5 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper"/></label></div><label className="block text-xs text-muted">Media links (optional)<textarea name="mediaLinks" rows={2} placeholder="One HTTPS image, video or audio link per line" className="mt-1.5 w-full rounded-sm border border-line bg-forest p-3 text-paper"/></label><button className="min-h-11 rounded-sm bg-lime px-4 text-sm font-semibold text-ink">Add to shared diary</button></form>
    </section>
    <section aria-label="Shared diary pages" className="mt-8 space-y-4"><h2 className="font-serif text-2xl text-paper">Pages together <span className="font-sans text-sm text-muted">({pages.length})</span></h2>{pages.length ? pages.map((page) => <article key={page.id} className="rounded-xl border border-line bg-card p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-mono text-xs text-lime">{new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(new Date(page.entryDate))}</p><p className="text-xs text-muted">By {page.authorName} (@{page.authorUsername})</p></div><h3 className="mt-2 font-serif text-2xl text-paper">{page.title || "Untitled page"}</h3>{page.mood && <p className="mt-1 text-xs capitalize text-muted">Mood: {page.mood}</p>}<p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted">{page.body}</p><div className="mt-3 flex flex-wrap gap-2">{tagsOf(page.tags).map((tag) => <span key={tag} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">#{tag}</span>)}</div><DiaryMediaEmbeds links={parseDiaryMediaLinks(page.mediaLinks)}/>{page.authorUserId === user.id && <details className="mt-4 border-t border-line pt-3"><summary className="cursor-pointer text-xs text-muted underline underline-offset-4">Edit your page</summary><form action={saveSharedDiaryPage} className="mt-3 space-y-3"><input type="hidden" name="bookId" value={id}/><input type="hidden" name="id" value={page.id}/><label className="block text-xs text-muted">Title<input name="title" defaultValue={page.title} maxLength={160} className="mt-1.5 min-h-10 w-full rounded-sm border border-line bg-forest px-3 text-paper"/></label><label className="block text-xs text-muted">Page<textarea name="body" required defaultValue={page.body} maxLength={20000} rows={5} className="mt-1.5 w-full rounded-sm border border-line bg-forest p-3 text-paper"/></label><label className="block text-xs text-muted">Mood<select name="mood" defaultValue={page.mood || ""} className="mt-1.5 min-h-10 rounded-sm border border-line bg-forest px-3 text-paper"><option value="">No mood</option><option value="great">Great</option><option value="good">Good</option><option value="okay">Okay</option><option value="low">Low</option><option value="tough">Tough</option></select></label><label className="block text-xs text-muted">Tags<input name="tags" defaultValue={tagsOf(page.tags).join(", ")} maxLength={256} className="mt-1.5 min-h-10 w-full rounded-sm border border-line bg-forest px-3 text-paper"/></label><label className="block text-xs text-muted">Media links<textarea name="mediaLinks" defaultValue={parseDiaryMediaLinks(page.mediaLinks).join("\n")} rows={2} className="mt-1.5 w-full rounded-sm border border-line bg-forest p-3 text-paper"/></label><button className="rounded-sm border border-line px-3 py-2 text-xs text-paper">Save changes</button></form></details>}</article>) : <p className="rounded-lg border border-dashed border-line p-8 text-center text-sm text-muted">No pages yet. You can start this book together.</p>}</section>
  </main>;
}
