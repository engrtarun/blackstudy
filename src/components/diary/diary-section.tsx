import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { BookOpen, LockKeyhole, Plus, ShieldCheck } from "lucide-react";
import { getDb } from "@/db";
import { diaryEntries } from "@/db/schema";
import { saveDiaryEntry } from "@/lib/actions/diary";
import { isDiaryOpen } from "@/lib/diary-access";
import { DeleteDiaryEntryButton } from "@/components/diary/delete-entry-button";
import { buttonStyles } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

function parseTags(raw: string) {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value)
      ? value.filter((tag): tag is string => typeof tag === "string").slice(0, 8)
      : [];
  } catch {
    return [];
  }
}

export async function DiarySection({
  userId,
  hasPassword,
  notice,
}: {
  userId: string;
  hasPassword: boolean;
  notice?: string;
}) {
  if (!hasPassword) {
    return (
      <section
        id="diary"
        className="scroll-mt-24 rounded-[10px] border border-line bg-forest/35 p-5 md:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="eyebrow inline-flex items-center gap-1.5 text-lime">
              <BookOpen className="size-3.5" aria-hidden />
              Private space
            </p>
            <h2 className="mt-2 font-serif text-2xl text-paper md:text-3xl">Your diary</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Set a password to keep private study notes, thoughts and daily pages. Only this
              account can read them — they never appear on your public profile.
            </p>
          </div>
          <Link href="/start?next=/articles" className={buttonStyles({ variant: "primary", size: "sm" })}>
            <LockKeyhole className="size-3.5" aria-hidden />
            Set a password
          </Link>
        </div>
      </section>
    );
  }

  const db = await getDb();
  if (!(await isDiaryOpen(userId))) {
    return (
      <section id="diary" className="scroll-mt-24 overflow-hidden rounded-[10px] border border-line bg-forest/35">
        <div className="flex flex-wrap items-start justify-between gap-4 p-5 md:p-6">
          <div className="max-w-2xl">
            <p className="eyebrow inline-flex items-center gap-1.5 text-lime">
              <LockKeyhole className="size-3.5" aria-hidden />
              Private space
            </p>
            <h2 className="mt-2 font-serif text-2xl text-paper md:text-3xl">Your diary is locked</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              Enter your four-digit PIN to see recent pages here. The lock also covers the full
              diary, exports and the calendar.
            </p>
          </div>
          <Link href="/diary/unlock?next=%2Farticles" className={buttonStyles({ variant: "primary", size: "sm" })}>
            <LockKeyhole className="size-3.5" aria-hidden />
            Unlock diary
          </Link>
        </div>
      </section>
    );
  }

  const entries = await db
    .select({
      id: diaryEntries.id,
      title: diaryEntries.title,
      body: diaryEntries.body,
      mood: diaryEntries.mood,
      tags: diaryEntries.tags,
      entryDate: diaryEntries.entryDate,
    })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.userId, userId), eq(diaryEntries.status, "sealed")))
    .orderBy(desc(diaryEntries.pageNumber))
    .limit(6);

  return (
    <section
      id="diary"
      className="scroll-mt-24 overflow-hidden rounded-[10px] border border-line bg-forest/35"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-5 md:p-6">
        <div>
          <p className="eyebrow inline-flex items-center gap-1.5 text-lime">
            <BookOpen className="size-3.5" aria-hidden />
            Private space
          </p>
          <h2 className="mt-2 font-serif text-2xl text-paper md:text-3xl">Your diary</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            A quiet place for notes and daily pages. Private to your account, and not sent to
            AI unless you turn on sharing in AI and MCP access.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/diary" className={buttonStyles({ variant: "outline", size: "sm" })}>
            Open full diary
          </Link>
          <Link href="/diary/new" className={buttonStyles({ variant: "primary", size: "sm" })}>
            <Plus className="size-3.5" aria-hidden />
            New page
          </Link>
        </div>
      </div>

      {notice === "saved" || notice === "deleted" ? (
        <p role="status" className="border-b border-line bg-lime/10 px-5 py-3 text-sm text-lime md:px-6">
          {notice === "saved" ? "Diary page saved privately." : "Diary page deleted."}
        </p>
      ) : null}

      <div className="p-5 md:p-6">
        <details className="group rounded-lg border border-line bg-ink/30">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium text-paper transition-colors hover:text-lime [&::-webkit-details-marker]:hidden">
            <Plus className="size-4 text-lime" aria-hidden />
            Write a quick page
            <span className="ml-auto text-xs font-normal text-muted group-open:hidden">Open</span>
            <span className="ml-auto hidden text-xs font-normal text-muted group-open:inline">Close</span>
          </summary>
          <form action={saveDiaryEntry} className="space-y-3 border-t border-line p-4">
            <input type="hidden" name="next" value="/articles" />
            <label className="block text-xs text-muted">
              Title
              <input
                name="title"
                maxLength={160}
                placeholder="Optional"
                className="mt-1.5 min-h-10 w-full rounded-sm border border-line bg-forest px-3 text-sm text-paper outline-none focus:border-lime"
              />
            </label>
            <label className="block text-xs text-muted">
              Page
              <textarea
                name="body"
                required
                maxLength={20000}
                rows={5}
                placeholder="What is on your mind?"
                className="mt-1.5 w-full resize-y rounded-sm border border-line bg-forest p-3 text-sm leading-6 text-paper outline-none focus:border-lime"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-muted">
                Mood
                <select
                  name="mood"
                  defaultValue=""
                  className="mt-1.5 min-h-10 w-full rounded-sm border border-line bg-forest px-3 text-sm text-paper"
                >
                  <option value="">Skip for now</option>
                  <option value="great">Great</option>
                  <option value="good">Good</option>
                  <option value="okay">Okay</option>
                  <option value="low">Low</option>
                  <option value="tough">Tough day</option>
                </select>
              </label>
              <label className="block text-xs text-muted">
                Tags
                <input
                  name="tags"
                  maxLength={300}
                  placeholder="study, ideas"
                  className="mt-1.5 min-h-10 w-full rounded-sm border border-line bg-forest px-3 text-sm text-paper outline-none focus:border-lime"
                />
              </label>
            </div>
            <button
              type="submit"
              className="inline-flex min-h-10 items-center gap-2 rounded-sm bg-lime px-4 text-sm font-semibold text-ink transition-colors hover:bg-paper"
            >
              <ShieldCheck className="size-4" aria-hidden />
              Save privately
            </button>
          </form>
        </details>

        {entries.length > 0 ? (
          <ul className="mt-4 divide-y divide-line rounded-lg border border-line bg-forest/30">
            {entries.map((entry) => (
              <li key={entry.id} className="p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-mono text-[11px] text-lime">{formatDate(entry.entryDate)}</p>
                  {entry.mood ? (
                    <span className="rounded-full border border-line px-2 py-0.5 text-[11px] capitalize text-muted">
                      {entry.mood}
                    </span>
                  ) : null}
                  {parseTags(entry.tags).map((tag) => (
                    <span
                      key={`${entry.id}-${tag}`}
                      className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
                <h3 className="mt-1.5 font-serif text-xl text-paper">
                  {entry.title || "Untitled page"}
                </h3>
                <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-muted">
                  {entry.body}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link
                    href={`/diary/${entry.id}`}
                    className="inline-flex min-h-9 items-center rounded-sm border border-line px-2.5 text-xs text-paper transition-colors hover:border-lime/50 hover:text-lime"
                  >
                    Open / edit
                  </Link>
                  <DeleteDiaryEntryButton id={entry.id} next="/articles" compact />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
            No pages yet. Write your first private page above.
          </p>
        )}

        {entries.length > 0 ? (
          <div className="mt-3 flex justify-end">
            <Link href="/diary" className="text-xs text-muted underline underline-offset-4 hover:text-paper">
              See all diary pages
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
