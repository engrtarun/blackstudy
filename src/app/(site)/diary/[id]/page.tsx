import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { BookOpen, Clock3, Flame, RotateCcw, Scissors } from "lucide-react";
import { getDb } from "@/db";
import { diaryBookSettings, diaryEntries } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { requireDiaryUnlocked } from "@/lib/diary-access";
import { restoreDiaryEntry, saveDiaryEntry } from "@/lib/actions/diary";
import { lockDiaryNow } from "@/lib/actions/diary-lock";
import { DeleteDiaryEntryButton } from "@/components/diary/delete-entry-button";
import { getDiaryStreak } from "@/lib/diary-streak";
import { DiaryVisibilityField } from "@/components/diary/diary-visibility-field";
import { DiaryMediaEmbeds } from "@/components/diary/diary-media-embeds";
import { parseDiaryMediaLinks } from "@/lib/diary-media";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Diary page", robots: { index: false, follow: false } };

const RESTORE_DAYS = 30;

export default async function DiaryEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  if (!user.hasPassword) redirect("/start?next=/diary");
  const { id } = await params;
  await requireDiaryUnlocked(user.id, `/diary/${id}`);

  const db = await getDb();
  const [entry] = await db
    .select()
    .from(diaryEntries)
    .where(and(eq(diaryEntries.id, id), eq(diaryEntries.userId, user.id)))
    .limit(1);
  if (!entry) notFound();

  const [book] = await db
    .select({
      title: diaryBookSettings.title,
      coverMimeType: diaryBookSettings.coverMimeType,
      updatedAt: diaryBookSettings.updatedAt,
    })
    .from(diaryBookSettings)
    .where(eq(diaryBookSettings.userId, user.id))
    .limit(1);
  const sealedPages = await db
    .select({ id: diaryEntries.id, entryDate: diaryEntries.entryDate, pageNumber: diaryEntries.pageNumber })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.userId, user.id), eq(diaryEntries.status, "sealed")))
    .orderBy(asc(diaryEntries.pageNumber))
    .limit(10_000);
  const pageIndex = sealedPages.findIndex((page) => page.id === entry.id);
  const olderPage = pageIndex > 0 ? sealedPages[pageIndex - 1] : undefined;
  const newerPage =
    pageIndex >= 0 && pageIndex < sealedPages.length - 1 ? sealedPages[pageIndex + 1] : undefined;
  const streak = getDiaryStreak(sealedPages.map((page) => page.entryDate));
  let tags: string[] = [];
  try {
    tags = JSON.parse(entry.tags);
  } catch {
    tags = [];
  }
  const mediaLinks = parseDiaryMediaLinks(entry.mediaLinks);
  const tornAt = entry.tornAt ? Date.parse(entry.tornAt) : 0;
  const tornDaysLeft = tornAt
    ? Math.max(
        0,
        // The server render happens now; a stable timestamp here is intentional.
        // eslint-disable-next-line react-hooks/purity
        Math.ceil((tornAt + RESTORE_DAYS * 86_400_000 - Date.now()) / 86_400_000),
      )
    : 0;
  const tornExpired = entry.status === "torn" && (!tornAt || tornDaysLeft <= 0);
  const pageLabel =
    entry.status === "draft"
      ? "Draft"
      : entry.pageNumber
        ? `Page ${entry.pageNumber}`
        : "Page";

  return (
    <main className="mx-auto max-w-3xl px-5 py-10 md:px-10 md:py-14">
      <Link
        href="/diary"
        className="group flex items-center gap-3 rounded-xl border border-line bg-card p-3 transition-colors hover:border-lime/40"
      >
        <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-md bg-forest text-lime">
          {book?.coverMimeType ? (
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-cover bg-center opacity-70"
              style={{ backgroundImage: `url(/api/diary/cover?v=${encodeURIComponent(book.updatedAt)})` }}
            />
          ) : (
            <BookOpen aria-hidden="true" className="size-5" />
          )}
          <span aria-hidden="true" className="absolute inset-0 bg-ink/20" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-serif text-lg text-paper">{book?.title || "My Diary"}</span>
          <span className="block text-xs text-muted">
            {pageLabel}
            {entry.status === "sealed" && entry.pageNumber
              ? ` · ${sealedPages.length} sealed page${sealedPages.length === 1 ? "" : "s"}`
              : ""}{" "}
            · Open diary
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-lime/30 bg-lime/5 px-2.5 py-1.5 text-xs text-lime">
          <Flame aria-hidden="true" className="size-3.5" />
          {streak.currentStreak} day{streak.currentStreak === 1 ? "" : "s"}
        </span>
      </Link>

      {entry.status === "torn" ? (
        <section className="diary-rise mt-8 rounded-[10px] border border-[#6d3a30] bg-[#2a1714] p-5">
          <p className="flex items-center gap-2 text-sm font-medium text-[#f0c5ba]">
            <Scissors className="size-4" aria-hidden />
            This page was torn out
          </p>
          <p className="mt-2 text-sm leading-6 text-[#e0b3a8]">
            {tornExpired
              ? "The 30-day restore window has closed. The page number stays as a gap in the book."
              : `Restore it within ${tornDaysLeft} day${tornDaysLeft === 1 ? "" : "s"}. Its page number ${entry.pageNumber ?? ""} is still reserved.`}
          </p>
          {!tornExpired ? (
            <form action={restoreDiaryEntry} className="mt-4">
              <input type="hidden" name="id" value={entry.id} />
              <button className="inline-flex min-h-10 items-center gap-2 rounded-sm bg-lime px-4 text-sm font-semibold text-ink">
                <RotateCcw className="size-4" aria-hidden />
                Put this page back
              </button>
            </form>
          ) : null}
        </section>
      ) : null}

      <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">
            Private diary · {pageLabel}
            {entry.status === "draft" ? " · not sealed yet" : ""}
          </p>
          <h1 className="mt-2 font-serif text-3xl text-paper">{entry.title || "Untitled page"}</h1>
          <p className="mt-2 text-sm text-muted">
            {new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(new Date(entry.entryDate))}
          </p>
        </div>
        {entry.status !== "draft" ? (
          <nav aria-label="Diary pages" className="flex gap-2 text-sm">
            {olderPage ? (
              <Link href={`/diary/${olderPage.id}`} className="rounded-sm border border-line px-3 py-2 text-muted">
                ← Previous
              </Link>
            ) : (
              <span className="rounded-sm border border-line/50 px-3 py-2 text-muted">← Previous</span>
            )}
            {newerPage ? (
              <Link href={`/diary/${newerPage.id}`} className="rounded-sm border border-line px-3 py-2 text-muted">
                Next →
              </Link>
            ) : (
              <span className="rounded-sm border border-line/50 px-3 py-2 text-muted">Next →</span>
            )}
          </nav>
        ) : null}
      </div>

      {entry.status === "draft" ? (
        <p className="mt-5 flex items-start gap-2 rounded-md border border-line bg-card px-4 py-3 text-xs leading-6 text-muted">
          <Clock3 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          Drafts are private and have no page number. Sealing this page gives it the next number in
          the book; until then it can be discarded without leaving a gap.
        </p>
      ) : null}

      {entry.status !== "torn" ? (
        <>
          <form action={saveDiaryEntry} className="mt-5 space-y-5">
            <input type="hidden" name="id" value={entry.id} />
            <label className="block text-sm text-muted">
              Title
              <input
                name="title"
                defaultValue={entry.title}
                maxLength={160}
                className="mt-2 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper"
              />
            </label>
            <label className="block text-sm text-muted">
              Page
              <textarea
                name="body"
                required
                defaultValue={entry.body}
                maxLength={20000}
                rows={16}
                className="mt-2 w-full resize-y rounded-sm border border-line bg-forest p-4 leading-7 text-paper"
              />
            </label>
            <label className="block text-sm text-muted">
              Images, video or audio links
              <textarea
                name="mediaLinks"
                defaultValue={mediaLinks.join("\n")}
                maxLength={16000}
                rows={3}
                className="mt-2 w-full resize-y rounded-sm border border-line bg-forest p-3 text-sm text-paper"
                placeholder="Paste up to 8 HTTPS links, one per line"
              />
              <span className="mt-1 block text-xs leading-5 text-muted">
                Direct media files and YouTube, Vimeo or Spotify links embed. Linked media loads from its host.
              </span>
            </label>
            <DiaryMediaEmbeds links={mediaLinks} />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm text-muted">
                Mood
                <select
                  name="mood"
                  defaultValue={entry.mood ?? ""}
                  className="mt-2 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper"
                >
                  <option value="">Skip for now</option>
                  {["great", "good", "okay", "low", "tough"].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm text-muted">
                Tags
                <input
                  name="tags"
                  defaultValue={tags.join(", ")}
                  maxLength={300}
                  placeholder="study, ideas"
                  className="mt-2 min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper"
                />
              </label>
            </div>
            <DiaryVisibilityField value={entry.visibility === "friends" ? "friends" : "private"} />
            <div className="flex flex-wrap gap-3">
              <button
                name="status"
                value="sealed"
                className="min-h-11 rounded-sm bg-lime px-5 text-sm font-semibold text-ink"
              >
                {entry.status === "draft" ? "Seal this page" : "Save page"}
              </button>
              {entry.status === "draft" ? (
                <button
                  name="status"
                  value="draft"
                  className="min-h-11 rounded-sm border border-line px-4 text-sm text-paper"
                >
                  Keep as draft
                </button>
              ) : null}
            </div>
          </form>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <DeleteDiaryEntryButton id={entry.id} draft={entry.status === "draft"} />
          </div>
        </>
      ) : tornExpired ? (
        <p className="mt-6 rounded-md border border-line bg-card px-4 py-3 text-sm text-muted">
          The page text is kept only until the gap is cleaned up. Tear-out history stays in the book
          as a reserved number.
        </p>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-5 text-xs text-muted">
        <Link href="/diary" className="underline underline-offset-4 hover:text-paper">
          All pages
        </Link>
        <Link href="/settings/diary-lock" className="underline underline-offset-4 hover:text-paper">
          Diary lock
        </Link>
        <form action={lockDiaryNow}>
          <input type="hidden" name="next" value="/diary" />
          <button className="underline underline-offset-4 hover:text-paper">Lock now</button>
        </form>
      </div>
    </main>
  );
}
