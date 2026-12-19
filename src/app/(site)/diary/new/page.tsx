import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { requireDiaryUnlocked } from "@/lib/diary-access";
import { saveDiaryEntry } from "@/lib/actions/diary";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "New diary page",
  robots: { index: false, follow: false },
};

export default async function NewDiaryEntryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary/new");
  if (!user.hasPassword) redirect("/start?next=/diary/new");
  await requireDiaryUnlocked(user.id, "/diary/new");

  return (
    <div className="diary-timeline-shell min-h-[calc(100dvh-4rem)]">
      <div aria-hidden="true" className="diary-timeline-glow" />
      <main className="relative z-10 mx-auto max-w-2xl px-4 pb-24 pt-6 sm:px-6 md:pt-10">
        <Link
          href="/diary"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3.5 text-xs text-[var(--dt-muted)] transition-colors hover:border-[var(--dt-accent)]/50 hover:text-[var(--dt-text)]"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Diary
        </Link>

        <form
          action={saveDiaryEntry}
          className="mt-6 rounded-3xl border border-[var(--dt-line)] bg-[var(--dt-card)] p-5 sm:p-7"
        >
          <input type="hidden" name="visibility" value="private" />
          <input
            name="title"
            maxLength={160}
            placeholder="Untitled page"
            aria-label="Page title"
            className="w-full bg-transparent font-serif text-3xl text-[var(--dt-text)] outline-none placeholder:text-[var(--dt-muted)]/55"
          />

          <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-[var(--dt-line)] py-2.5">
            <select
              name="mood"
              defaultValue=""
              aria-label="Mood"
              className="min-h-8 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 text-xs text-[var(--dt-text)]"
            >
              <option value="">No mood</option>
              <option value="great">Great</option>
              <option value="good">Good</option>
              <option value="okay">Okay</option>
              <option value="low">Low</option>
              <option value="tough">Tough</option>
            </select>
            <input
              name="tags"
              maxLength={300}
              placeholder="tags, comma separated"
              aria-label="Tags"
              className="min-h-8 flex-1 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 text-xs text-[var(--dt-text)] outline-none focus:border-[var(--dt-accent)]"
            />
          </div>

          <textarea
            name="body"
            required
            maxLength={20000}
            rows={13}
            autoFocus
            placeholder="Start writing…"
            aria-label="Page content"
            className="mt-4 w-full resize-y bg-transparent text-[15px] leading-[1.75] text-[var(--dt-text)] outline-none placeholder:text-[var(--dt-muted)]/55"
          />

          <input
            name="mediaLinks"
            maxLength={16000}
            placeholder="Optional link (YouTube, image, Spotify…)"
            aria-label="Media links"
            className="mt-3 min-h-9 w-full rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 text-xs text-[var(--dt-text)] outline-none focus:border-[var(--dt-accent)]"
          />

          <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-[var(--dt-line)] pt-4">
            <Link
              href="/diary"
              className="inline-flex min-h-10 items-center px-3 text-xs text-[var(--dt-muted)] hover:text-[var(--dt-text)]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              name="status"
              value="draft"
              className="min-h-10 rounded-full border border-[var(--dt-line-strong)] px-4 text-xs font-medium text-[var(--dt-text)]"
            >
              Draft
            </button>
            <button
              type="submit"
              name="status"
              value="sealed"
              className="min-h-10 rounded-full bg-[var(--dt-accent)] px-5 text-xs font-semibold text-white"
            >
              Save page
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
