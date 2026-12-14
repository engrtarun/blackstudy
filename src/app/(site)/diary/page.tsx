import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, like, ne, or, sql } from "drizzle-orm";
import { BookOpen, CalendarDays, Flame, LockKeyhole, Plus, RotateCcw, Search, ShieldCheck, Scissors, Users } from "lucide-react";
import { getDb } from "@/db";
import { diaryBookSettings, diaryEntries, sharedDiaryBooks, users } from "@/db/schema";
import { countFriendDiaryPages } from "@/db/diary-friend-queries";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { requireDiaryUnlocked } from "@/lib/diary-access";
import { getDiaryLockState } from "@/lib/diary-lock";
import { inviteToSharedDiary, purgeDiaryEntry, respondToSharedDiaryInvite, restoreDiaryEntry, revokeSharedDiary, saveDiaryBook } from "@/lib/actions/diary";
import { lockDiaryNow } from "@/lib/actions/diary-lock";
import { getDiaryStreak } from "@/lib/diary-streak";
import { DiaryCoverField } from "@/components/diary/diary-cover-field";
import { DiaryPagesManager, type DiaryPageItem } from "@/components/diary/pages-manager";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your diary", robots: { index: false, follow: false } };

export default async function DiaryPage({ searchParams }: { searchParams: Promise<{ q?: string; coverError?: string; bookSaved?: string; share?: string; arrange?: string; restore?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  if (!user.hasPassword) redirect("/start?next=/diary");
  await requireDiaryUnlocked(user.id, "/diary");
  const { q = "", coverError, bookSaved, share, arrange, restore } = await searchParams;
  const db = await getDb();
  const [book, sharedByMe, sharedWithMe, lock] = await Promise.all([
    db.select({ title: diaryBookSettings.title, coverMimeType: diaryBookSettings.coverMimeType, updatedAt: diaryBookSettings.updatedAt })
      .from(diaryBookSettings).where(eq(diaryBookSettings.userId, user.id)).limit(1),
    db.select({ id: sharedDiaryBooks.id, title: sharedDiaryBooks.title, status: sharedDiaryBooks.status, username: users.username })
      .from(sharedDiaryBooks).innerJoin(users, eq(sharedDiaryBooks.invitedUserId, users.id)).where(eq(sharedDiaryBooks.ownerUserId, user.id)).orderBy(desc(sharedDiaryBooks.updatedAt)).limit(20),
    db.select({ id: sharedDiaryBooks.id, title: sharedDiaryBooks.title, status: sharedDiaryBooks.status, username: users.username })
      .from(sharedDiaryBooks).innerJoin(users, eq(sharedDiaryBooks.ownerUserId, users.id)).where(eq(sharedDiaryBooks.invitedUserId, user.id)).orderBy(desc(sharedDiaryBooks.updatedAt)).limit(20),
    getDiaryLockState(user.id),
  ]);
  const query = q.trim().toLowerCase().slice(0, 100);
  const entries = await db.select().from(diaryEntries).where(and(
    eq(diaryEntries.userId, user.id),
    ne(diaryEntries.status, "torn"),
    ...(query ? [or(like(diaryEntries.title, `%${query}%`), like(diaryEntries.body, `%${query}%`), like(diaryEntries.tags, `%${query}%`))!] : []),
  )).orderBy(sql`case when ${diaryEntries.status} = 'draft' then 1 else 0 end`, desc(diaryEntries.pageNumber), desc(diaryEntries.entryDate)).limit(100);
  const allPages = await db.select({ id: diaryEntries.id, entryDate: diaryEntries.entryDate, pageNumber: diaryEntries.pageNumber })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.userId, user.id), eq(diaryEntries.status, "sealed")))
    .orderBy(desc(diaryEntries.entryDate)).limit(10_000);
  const tornPages = await db.select({ id: diaryEntries.id, title: diaryEntries.title, pageNumber: diaryEntries.pageNumber, tornAt: diaryEntries.tornAt })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.userId, user.id), eq(diaryEntries.status, "torn")))
    .orderBy(desc(diaryEntries.tornAt)).limit(50);
  const streak = getDiaryStreak(allPages.map((page) => page.entryDate));
  const friendsPageCount = await countFriendDiaryPages(user.id);
  const shown: DiaryPageItem[] = entries.map((entry) => {
    let tags: string[] = [];
    try { tags = JSON.parse(entry.tags); } catch { tags = []; }
    return {
      id: entry.id,
      title: entry.title,
      pageNumber: entry.status === "draft" ? null : entry.pageNumber,
      entryDate: entry.entryDate,
      mood: entry.mood,
      tags: tags.slice(0, 5),
      excerpt: `${entry.body.slice(0, 320)}${entry.body.length > 320 ? "…" : ""}`,
      visibility: entry.visibility,
    };
  });
  const tornNumbers = tornPages.map((page) => page.pageNumber).filter((n): n is number => typeof n === "number");
  const shareNotice: Record<string, string> = {
    sent: "Invite sent. Your friend must accept before seeing or writing pages.",
    declined: "Invite declined.", revoked: "Shared diary access revoked.",
    exists: "There is already an open invite or shared diary with this account.",
    badge: "A blue or yellow verified badge is required to start a shared diary.",
    user: "We couldn’t find that username. Check the @handle and try again.",
    unavailable: "That shared diary is unavailable or its access was revoked.",
    origin: "Please reload the page and try again.",
  };
  const pageNotice: Record<string, string> = {
    "1": "Arrangement saved. Page numbers follow your new order.",
    empty: "Nothing to arrange yet.",
    stale: "The pages changed in another tab. Reload and arrange again.",
  };
  const restoreNotice: Record<string, string> = {
    "1": "Page restored. Its old number is back in the book.",
    missing: "That page was not found.",
    expired: "The 30-day restore window has closed.",
    tooSoon: "A torn page can be permanently removed after 30 days.",
    purged: "The torn page was removed for good.",
  };

  return <main className="mx-auto max-w-4xl px-5 py-10 md:px-10 md:py-14">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="eyebrow">Private space</p><h1 className="mt-3 font-serif text-4xl text-paper md:text-5xl">Your diary</h1>
        <p className="mt-3 text-sm text-muted">A quiet place for thoughts. Your pages are visible only to your account.</p>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
          {lock.enabled ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-lime/30 bg-lime/10 px-2.5 py-1 text-lime"><LockKeyhole className="size-3" aria-hidden/>PIN lock on</span>
              <form action={lockDiaryNow}>
                <input type="hidden" name="next" value="/diary" />
                <button className="text-muted underline underline-offset-4 hover:text-paper">Lock now</button>
              </form>
            </>
          ) : (
            <Link href="/settings/diary-lock" className="inline-flex items-center gap-1.5 text-muted underline underline-offset-4 hover:text-paper"><LockKeyhole className="size-3" aria-hidden/>Add a 4-digit PIN</Link>
          )}
          <Link href="/settings/ai-access" className="text-muted underline underline-offset-4 hover:text-paper">AI and MCP access</Link>
        </div></div>
      <Link href="/diary/new" className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-lime px-4 text-sm font-semibold text-ink"><Plus className="size-4"/>New page</Link>
    </div>
    <section aria-labelledby="diary-streak-title" className="mt-6 overflow-hidden rounded-[10px] border border-line bg-card">
      <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:p-6">
        <div className="flex items-center gap-4">
          <div className="grid size-14 shrink-0 place-items-center rounded-[10px] border border-lime/25 bg-lime/5 text-lime"><Flame aria-hidden="true" className="size-6"/></div>
          <div>
            <p className="eyebrow">Your writing rhythm</p>
            <h2 id="diary-streak-title" className="mt-1 flex flex-wrap items-baseline gap-2 font-serif text-2xl text-paper"><span>{streak.currentStreak} {streak.currentStreak === 1 ? "day" : "days"}</span><span className="text-sm font-sans text-muted">in a row</span></h2>
            <p className="mt-1 text-xs text-muted">Personal best: {streak.longestStreak} {streak.longestStreak === 1 ? "day" : "days"}</p>
            <p className="mt-2 text-xs text-lime">{streak.currentStreak >= 5 ? "First 5-day milestone reached ✦" : streak.currentStreak > 0 ? `${5 - streak.currentStreak} more ${5 - streak.currentStreak === 1 ? "day" : "days"} to your first 5-day milestone` : "First milestone: five pages, whenever you’re ready"}</p>
            <div role="progressbar" aria-label="Progress to first 5-day milestone" aria-valuemin={0} aria-valuemax={5} aria-valuenow={Math.min(streak.currentStreak, 5)} className="mt-2 h-1.5 max-w-40 overflow-hidden rounded-full bg-paper/10"><span className="block h-full w-full origin-left rounded-full bg-lime transition-transform duration-500" style={{ transform: `scaleX(${Math.min(streak.currentStreak, 5) * 0.2})` }}/></div>
          </div>
        </div>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium text-paper">Last 7 days</p>{streak.currentStreak >= 5 && <span className="rounded-full border border-lime/30 bg-lime/10 px-2.5 py-1 font-mono text-[10px] tracking-wider text-lime">5-day streak</span>}</div>
          <div className="mt-3 grid grid-cols-7 gap-2">
            {streak.lastSevenDays.map((day) => <div key={day.date} aria-label={`${day.label}, ${day.done ? "page written" : day.isToday ? "today" : "no page"}`} className={`flex flex-col items-center gap-1.5 rounded-lg border px-1 py-2 ${day.isToday ? "border-lime/50 bg-lime/5" : "border-transparent"}`}>
              <span className="text-[10px] text-muted">{day.label}</span>
              <span aria-hidden="true" className={`grid size-6 place-items-center rounded-full text-xs ${day.done ? "bg-lime text-ink" : day.isToday ? "border border-dashed border-lime/50 text-lime" : "bg-paper/5 text-muted"}`}>{day.done ? "✓" : day.isToday ? "·" : ""}</span>
            </div>)}
          </div>
          <p className="mt-3 text-xs leading-5 text-muted">{streak.todayDone ? "Today’s page is in the book. Nice one." : streak.currentStreak > 0 ? "Write today if you feel like keeping the run going. Your pages will be here either way." : "One page at a time. Missed days are okay—your diary is always here when you want to return."}</p>
        </div>
      </div>
    </section>
    <section id="diary-cover" className="mt-8 grid scroll-mt-24 overflow-hidden rounded-[10px] border border-line bg-card md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div className="relative flex min-h-64 flex-col justify-between overflow-hidden bg-forest p-7 md:min-h-80">
        {book[0]?.coverMimeType && <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center opacity-50" style={{ backgroundImage: `url(/api/diary/cover?v=${encodeURIComponent(book[0].updatedAt)})` }} />}
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-ink/50 via-ink/25 to-ink/80" />
        <div className="relative flex items-center justify-between text-lime"><BookOpen className="size-6"/><span className="font-mono text-[10px] uppercase tracking-[0.25em]">Personal · private</span></div>
        <div className="relative"><p className="font-mono text-xs uppercase tracking-[0.2em] text-lime">A place for your thoughts</p><h2 className="mt-3 max-w-sm font-serif text-4xl text-paper">{book[0]?.title || "My Diary"}</h2><p className="mt-3 text-xs text-paper">Only you can open this book.</p></div>
      </div>
      <div className="p-6 md:p-8">
        <p className="eyebrow">Make it yours</p><h2 className="mt-2 font-serif text-2xl text-paper">Your diary cover</h2>
        <p className="mt-2 text-sm leading-6 text-muted">Add a title and an image for the front of your book. Cover images stay private to your account.</p>
        {bookSaved && <p role="status" className="mt-3 text-sm text-lime">Your cover was saved.</p>}
        {coverError && <p role="alert" className="mt-3 text-sm text-red-300">{coverError === "size" ? "Choose an image no larger than 900 KB." : "Use a JPG, PNG, WebP, or GIF image."}</p>}
        <form action={saveDiaryBook} className="mt-5 space-y-4">
          <label className="block text-sm text-muted">Book title<input name="bookTitle" defaultValue={book[0]?.title || "My Diary"} maxLength={80} className="mt-2 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper outline-none focus:border-lime"/></label>
          <div className="block text-sm text-muted">
            Cover image
            <DiaryCoverField />
          </div>
          <div className="flex flex-wrap gap-3"><button className="min-h-11 rounded-sm bg-lime px-4 text-sm font-semibold text-ink">Save cover</button>{book[0]?.coverMimeType && <button name="removeCover" value="1" className="min-h-11 rounded-sm border border-line px-4 text-sm text-muted">Remove image</button>}</div>
        </form>
      </div>
    </section>
    <div className="mt-6 flex flex-wrap items-center gap-2 rounded-md border border-line bg-card px-3 py-2 text-xs text-muted"><ShieldCheck className="size-4 text-lime"/>Private to your account{friendsPageCount > 0 ? <> · <span className="text-lime">{friendsPageCount} page{friendsPageCount === 1 ? "" : "s"}</span> shared with friends</> : null} · Diary text is not sent to AI by this page.</div>
    <form className="mt-6 flex gap-2" action="/diary"><label className="flex min-h-11 flex-1 items-center gap-2 rounded-sm border border-line bg-forest px-3"><Search className="size-4 text-muted"/><input name="q" defaultValue={q} placeholder="Search your pages" className="w-full bg-transparent text-sm text-paper outline-none"/></label><button className="rounded-sm border border-line px-4 text-sm text-paper">Search</button></form>
    {query ? <p className="mt-4 text-xs text-muted">Search results for “{q.trim()}” · {shown.length} {shown.length === 1 ? "page" : "pages"}</p> : null}
    {arrange && pageNotice[arrange] ? <p role="status" className="mt-4 rounded-md border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">{pageNotice[arrange]}</p> : null}
    {restore && restoreNotice[restore] ? <p role="status" className={`mt-4 rounded-md border px-4 py-3 text-sm ${["expired", "tooSoon", "missing"].includes(restore) ? "border-[#6d3a30] bg-[#2a1714] text-[#f0c5ba]" : "border-lime/30 bg-lime/5 text-paper"}`}>{restoreNotice[restore]}</p> : null}
    <DiaryPagesManager key={shown.map((item) => item.id).join("|")} items={shown} tornNumbers={tornNumbers} canArrange={!query && shown.length > 1} />
    {tornPages.length ? (
      <section aria-labelledby="torn-pages-title" className="mt-6 overflow-hidden rounded-[10px] border border-line bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-forest/60 px-5 py-4 md:px-6">
          <div>
            <p className="eyebrow">Reserved numbers</p>
            <h2 id="torn-pages-title" className="mt-1 flex items-center gap-2 font-serif text-xl text-paper"><Scissors className="size-4 text-lime" aria-hidden/>Torn-out pages</h2>
          </div>
          <p className="text-xs text-muted">Restorable for 30 days. Numbers stay reserved.</p>
        </div>
        <ul className="divide-y divide-line px-5 md:px-6">
          {tornPages.map((page) => {
            const tornAt = page.tornAt ? Date.parse(page.tornAt) : 0;
            // eslint-disable-next-line react-hooks/purity -- one timestamp for this server render
            const daysLeft = tornAt ? Math.max(0, Math.ceil((tornAt + 30 * 86_400_000 - Date.now()) / 86_400_000)) : 0;
            const expired = !tornAt || daysLeft <= 0;
            return (
              <li key={page.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-lime">Page {page.pageNumber ?? "—"}</p>
                  <p className="truncate text-sm text-paper">{page.title || "Untitled page"}</p>
                  <p className="text-[11px] text-muted">
                    {expired ? "Restore window closed" : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left to restore`}
                  </p>
                </div>
                {expired ? (
                  <form action={purgeDiaryEntry}>
                    <input type="hidden" name="id" value={page.id} />
                    <button className="inline-flex min-h-9 items-center gap-1.5 rounded-sm border border-line px-3 text-xs text-muted hover:border-[#f0b4a6] hover:text-[#f0b4a6]">Remove for good</button>
                  </form>
                ) : (
                  <form action={restoreDiaryEntry}>
                    <input type="hidden" name="id" value={page.id} />
                    <button className="inline-flex min-h-9 items-center gap-1.5 rounded-sm border border-line px-3 text-xs text-paper hover:border-lime"><RotateCcw className="size-3.5" aria-hidden/>Restore</button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    ) : null}
    <section aria-labelledby="shared-diaries-title" className="mt-8 overflow-hidden rounded-xl border border-line bg-card">
      <div className="flex items-center gap-3 border-b border-line bg-forest/60 px-5 py-4"><Users className="size-5 text-lime"/><div><p className="eyebrow">Separate from your private book</p><h2 id="shared-diaries-title" className="font-serif text-xl text-paper">Shared diaries</h2></div></div>
      {share && <p role="status" className="border-b border-line px-5 py-3 text-sm text-lime">{shareNotice[share] || "Shared diary updated."}</p>}
      {user.verifiedBadge || user.yellowBadge ? <form action={inviteToSharedDiary} className="grid gap-3 border-b border-line p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-xs text-muted">Friend’s @username<input name="username" required minLength={3} maxLength={30} pattern="@?[A-Za-z0-9_-]{3,30}" placeholder="@friend" className="mt-1.5 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-sm text-paper outline-none focus:border-lime"/></label>
        <label className="text-xs text-muted">Shared book name<input name="title" maxLength={80} defaultValue="Our Diary" className="mt-1.5 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-sm text-paper outline-none focus:border-lime"/></label>
        <button className="min-h-11 rounded-sm bg-lime px-4 text-sm font-semibold text-ink">Invite to write together</button>
        <p className="text-xs leading-5 text-muted sm:col-span-3">Only the invited friend can access this separate book, and only after accepting. Your private diary stays private. You can revoke access any time.</p>
      </form> : <p className="border-b border-line p-5 text-sm leading-6 text-muted">A blue or yellow verified badge is needed to invite a friend to co-write. Your private diary remains separate.</p>}
      <div className="grid gap-0 md:grid-cols-2">
        <div className="p-5"><h3 className="text-sm font-semibold text-paper">Invites for you</h3>{sharedWithMe.length ? <ul className="mt-3 space-y-3">{sharedWithMe.map((item) => <li key={item.id} className="rounded-lg border border-line p-3"><p className="font-serif text-lg text-paper">{item.title}</p><p className="text-xs text-muted">From @{item.username} · {item.status}</p>{item.status === "pending" ? <div className="mt-3 flex gap-2"><form action={respondToSharedDiaryInvite}><input type="hidden" name="id" value={item.id}/><button name="response" value="accept" className="rounded-sm bg-lime px-3 py-2 text-xs font-semibold text-ink">Accept invite</button></form><form action={respondToSharedDiaryInvite}><input type="hidden" name="id" value={item.id}/><button name="response" value="decline" className="rounded-sm border border-line px-3 py-2 text-xs text-muted">Decline</button></form></div> : item.status === "accepted" ? <Link href={`/diary/shared/${item.id}`} className="mt-3 inline-block text-xs text-lime underline underline-offset-4">Open shared diary →</Link> : null}</li>)}</ul> : <p className="mt-2 text-xs text-muted">No shared diary invites yet.</p>}</div>
        <div className="border-t border-line p-5 md:border-l md:border-t-0"><h3 className="text-sm font-semibold text-paper">Started by you</h3>{sharedByMe.length ? <ul className="mt-3 space-y-3">{sharedByMe.map((item) => <li key={item.id} className="rounded-lg border border-line p-3"><p className="font-serif text-lg text-paper">{item.title}</p><p className="text-xs text-muted">With @{item.username} · {item.status}</p>{item.status === "accepted" && <Link href={`/diary/shared/${item.id}`} className="mt-3 inline-block text-xs text-lime underline underline-offset-4">Open shared diary →</Link>}{["accepted","pending"].includes(item.status) && <form action={revokeSharedDiary} className="mt-3"><input type="hidden" name="id" value={item.id}/><button className="text-xs text-muted underline underline-offset-4">Revoke access</button></form>}</li>)}</ul> : <p className="mt-2 text-xs text-muted">You haven’t invited anyone yet.</p>}</div>
      </div>
    </section>
    <div className="mt-6 flex flex-wrap items-center gap-4 text-sm"><Link href="/diary/calendar" className="inline-flex items-center gap-1.5 text-muted underline underline-offset-4"><CalendarDays className="size-4" aria-hidden/>Calendar</Link><Link href="/diary/export" className="text-muted underline underline-offset-4">Export JSON</Link><Link href="/diary/export?format=md" className="text-muted underline underline-offset-4">Export Markdown</Link><Link href="/diary/print" className="text-muted underline underline-offset-4">Print / Save as PDF</Link><Link href="/settings/ai-access" className="text-muted underline underline-offset-4">AI and MCP access</Link></div>
  </main>;
}
