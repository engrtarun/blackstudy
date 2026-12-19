import Link from "next/link";
import { eq } from "drizzle-orm";
import { ArrowRight, BookOpen, LockKeyhole } from "lucide-react";
import { getDb } from "@/db";
import { diaryBookSettings } from "@/db/schema";
import { isDiaryOpen } from "@/lib/diary-access";

/**
 * Compact cover-only entry point for `/articles`. All reading, writing,
 * renaming, cover changes and sharing live strictly inside `/diary`.
 */
export async function DiarySection({
  userId,
  hasPassword,
}: {
  userId: string;
  hasPassword: boolean;
  notice?: string;
}) {
  if (!hasPassword) {
    return (
      <section
        id="diary"
        className="diary-timeline-shell scroll-mt-24 overflow-hidden rounded-2xl border border-[var(--dt-line)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--dt-pill)] text-[var(--dt-accent)]">
              <BookOpen className="size-5" aria-hidden />
            </span>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--dt-muted)]">
                Private diary
              </p>
              <h2 className="mt-0.5 font-serif text-xl text-[var(--dt-text)]">
                Your diary
              </h2>
            </div>
          </div>
          <Link
            href="/start?next=/diary"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[var(--dt-accent)] px-4 text-xs font-semibold text-white"
          >
            <LockKeyhole className="size-3.5" aria-hidden />
            Set up
          </Link>
        </div>
      </section>
    );
  }

  const db = await getDb();
  const [[book], open] = await Promise.all([
    db
      .select({
        title: diaryBookSettings.title,
        coverMimeType: diaryBookSettings.coverMimeType,
        updatedAt: diaryBookSettings.updatedAt,
      })
      .from(diaryBookSettings)
      .where(eq(diaryBookSettings.userId, userId))
      .limit(1),
    isDiaryOpen(userId),
  ]);

  const title = book?.title?.trim() || "My Diary";
  const coverUrl = book?.coverMimeType
    ? `/api/diary/cover?v=${encodeURIComponent(book.updatedAt)}`
    : null;

  return (
    <section
      id="diary"
      className="diary-timeline-shell scroll-mt-24 overflow-hidden rounded-2xl border border-[var(--dt-line)]"
    >
      <Link
        href="/diary"
        className="group relative flex min-h-28 items-center justify-between gap-4 overflow-hidden px-5 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/70 sm:px-6"
      >
        {coverUrl ? (
          <>
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-cover bg-center opacity-50 transition-transform duration-500 group-hover:scale-[1.03]"
              style={{ backgroundImage: `url(${coverUrl})` }}
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/55 to-black/35"
            />
          </>
        ) : (
          <span aria-hidden="true" className="diary-timeline-glow" />
        )}

        <div className="relative z-10 flex min-w-0 items-center gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/10 bg-black/35 text-[var(--dt-accent)] backdrop-blur-sm">
            {open ? (
              <BookOpen className="size-5" aria-hidden />
            ) : (
              <LockKeyhole className="size-5" aria-hidden />
            )}
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--dt-accent)]">
              {open ? "Private diary" : "Locked"}
            </p>
            <h2
              className={`mt-0.5 truncate font-serif text-2xl ${coverUrl ? "text-white" : "text-[var(--dt-text)]"}`}
            >
              {title}
            </h2>
          </div>
        </div>

        <span className="relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--dt-accent)] px-4 py-2 text-xs font-semibold text-white transition-transform group-hover:translate-x-0.5">
          Open diary
          <ArrowRight className="size-3.5" aria-hidden />
        </span>
      </Link>
    </section>
  );
}
