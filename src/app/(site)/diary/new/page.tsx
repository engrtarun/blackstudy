import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { requireDiaryUnlocked } from "@/lib/diary-access";
import { saveDiaryEntry } from "@/lib/actions/diary";
import { DiaryVisibilityField } from "@/components/diary/diary-visibility-field";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New diary page", robots: { index: false, follow: false } };

export default async function NewDiaryEntryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary/new");
  if (!user.hasPassword) redirect("/start?next=/diary/new");
  await requireDiaryUnlocked(user.id, "/diary/new");
  return <main className="mx-auto max-w-3xl px-5 py-10 md:px-10 md:py-14">
    <Link href="/diary" className="text-sm text-muted underline underline-offset-4">← Back to diary</Link>
    <p className="eyebrow mt-8">New diary page</p><h1 className="mt-3 font-serif text-4xl text-paper">What’s on your mind?</h1>
    <p className="mt-3 text-sm text-muted">Saved privately to your account. This page won’t be published or sent to an AI.</p>
    <form action={saveDiaryEntry} className="mt-8 space-y-5">
      <label className="block text-sm text-muted">Title <input name="title" maxLength={160} placeholder="Optional" className="mt-2 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper outline-none focus:border-lime"/></label>
      <label className="block text-sm text-muted">Page <textarea name="body" required maxLength={20000} rows={14} autoFocus className="mt-2 w-full resize-y rounded-sm border border-line bg-forest p-4 leading-7 text-paper outline-none focus:border-lime" placeholder="Start writing…"/></label>
      <label className="block text-sm text-muted">Images, video or audio links<textarea name="mediaLinks" maxLength={16000} rows={3} className="mt-2 w-full resize-y rounded-sm border border-line bg-forest p-3 text-sm text-paper outline-none focus:border-lime" placeholder="Paste up to 8 HTTPS links, one per line"/><span className="mt-1 block text-xs leading-5 text-muted">Direct image/audio/video files and YouTube, Vimeo or Spotify links embed in the page. Their hosts receive a request when loaded.</span></label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm text-muted">Mood <select name="mood" defaultValue="" className="mt-2 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper"><option value="">Skip for now</option><option value="great">Great</option><option value="good">Good</option><option value="okay">Okay</option><option value="low">Low</option><option value="tough">Tough day</option></select></label><label className="block text-sm text-muted">Tags <input name="tags" maxLength={300} placeholder="study, ideas" className="mt-2 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper"/></label></div>
      <DiaryVisibilityField />
      <div className="flex flex-wrap gap-3"><button name="status" value="sealed" className="min-h-11 rounded-sm bg-lime px-5 text-sm font-semibold text-ink">Seal page</button><button name="status" value="draft" className="min-h-11 rounded-sm border border-line px-4 text-sm text-paper">Keep as draft</button><Link href="/diary" className="inline-flex min-h-11 items-center px-4 text-sm text-muted">Cancel</Link></div>
    </form>
  </main>;
}
