import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, ne, or } from "drizzle-orm";
import {
  ArrowLeft,
  BookOpen,
  Heart,
  LockKeyhole,
  Settings2,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import {
  sharedDiaryBooks,
  sharedDiaryEntries,
  sharedDiaryMembers,
  users,
} from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { requireDiaryUnlocked } from "@/lib/diary-access";
import {
  addSharedDiaryMember,
  deleteSharedDiaryPage,
  removeSharedDiaryMember,
  revokeSharedDiary,
  saveSharedDiaryPage,
  updateSharedDiaryBook,
} from "@/lib/actions/diary";
import { DiaryCoverField } from "@/components/diary/diary-cover-field";
import { DiaryMediaEmbeds } from "@/components/diary/diary-media-embeds";
import { parseDiaryMediaLinks } from "@/lib/diary-media";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Shared diary",
  robots: { index: false, follow: false },
};

function tagsOf(value: string) {
  try {
    const tags = JSON.parse(value);
    return Array.isArray(tags)
      ? tags.filter((tag): tag is string => typeof tag === "string")
      : [];
  } catch {
    return [];
  }
}

export default async function SharedDiaryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    saved?: string;
    deleted?: string;
    error?: string;
    bookSaved?: string;
    coverError?: string;
    memberSaved?: string;
    memberRemoved?: string;
    memberError?: string;
  }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/diary");
  const { id } = await params;
  await requireDiaryUnlocked(user.id, `/diary/shared/${id}`);

  const {
    saved,
    deleted,
    error,
    bookSaved,
    coverError,
    memberSaved,
    memberRemoved,
    memberError,
  } = await searchParams;

  const db = await getDb();
  const [book] = await db
    .select({
      id: sharedDiaryBooks.id,
      title: sharedDiaryBooks.title,
      bookType: sharedDiaryBooks.bookType,
      ownerId: sharedDiaryBooks.ownerUserId,
      status: sharedDiaryBooks.status,
      coverMimeType: sharedDiaryBooks.coverMimeType,
      updatedAt: sharedDiaryBooks.updatedAt,
    })
    .from(sharedDiaryBooks)
    .where(and(eq(sharedDiaryBooks.id, id), ne(sharedDiaryBooks.status, "revoked")))
    .limit(1);
  if (!book) redirect("/diary?share=unavailable");

  const isOwner = book.ownerId === user.id;
  if (!isOwner) {
    const [myMembership] = await db
      .select({ status: sharedDiaryMembers.status })
      .from(sharedDiaryMembers)
      .where(
        and(
          eq(sharedDiaryMembers.bookId, id),
          eq(sharedDiaryMembers.userId, user.id),
          eq(sharedDiaryMembers.status, "accepted"),
        ),
      )
      .limit(1);
    if (!myMembership) redirect("/diary?share=unavailable");
  }

  const [ownerRows, members, pages] = await Promise.all([
    db
      .select({ id: users.id, name: users.name, username: users.username })
      .from(users)
      .where(eq(users.id, book.ownerId))
      .limit(1),
    db
      .select({
        userId: sharedDiaryMembers.userId,
        status: sharedDiaryMembers.status,
        name: users.name,
        username: users.username,
        verifiedBadge: users.verifiedBadge,
        yellowBadge: users.yellowBadge,
      })
      .from(sharedDiaryMembers)
      .innerJoin(users, eq(sharedDiaryMembers.userId, users.id))
      .where(
        and(
          eq(sharedDiaryMembers.bookId, id),
          or(
            eq(sharedDiaryMembers.status, "pending"),
            eq(sharedDiaryMembers.status, "accepted"),
          )!,
        ),
      ),
    db
      .select({
        id: sharedDiaryEntries.id,
        title: sharedDiaryEntries.title,
        body: sharedDiaryEntries.body,
        mood: sharedDiaryEntries.mood,
        tags: sharedDiaryEntries.tags,
        mediaLinks: sharedDiaryEntries.mediaLinks,
        entryDate: sharedDiaryEntries.entryDate,
        authorUserId: sharedDiaryEntries.authorUserId,
        authorName: users.name,
        authorUsername: users.username,
      })
      .from(sharedDiaryEntries)
      .innerJoin(users, eq(sharedDiaryEntries.authorUserId, users.id))
      .where(eq(sharedDiaryEntries.bookId, id))
      .orderBy(desc(sharedDiaryEntries.entryDate)),
  ]);

  const owner = ownerRows[0];
  const coverUrl = book.coverMimeType
    ? `/api/diary/shared-cover/${book.id}?v=${encodeURIComponent(book.updatedAt)}`
    : null;
  const isPartner = book.bookType === "partner";
  const memberErrorText: Record<string, string> = {
    user: "Username not found.",
    collabBadge: "Collaborators must have a Blue or Yellow verified badge.",
    exists: "Already invited.",
    partnerFull: "Partner diary supports only 1 member.",
  };

  return (
    <div className="diary-timeline-shell min-h-[calc(100dvh-4rem)]">
      <div aria-hidden="true" className="diary-timeline-glow" />

      <main className="relative z-10 mx-auto max-w-3xl px-4 pb-24 pt-6 sm:px-6 md:pt-9">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/diary"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3.5 text-xs text-[var(--dt-muted)] transition-colors hover:border-[var(--dt-accent)]/50 hover:text-[var(--dt-text)]"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Back
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--dt-muted)]">
            <LockKeyhole className="size-3 text-[var(--dt-accent)]" aria-hidden />
            {isPartner ? "Partner · 1-on-1" : "Collab"}
          </span>
        </div>

        {/* Book cover header */}
        <header className="relative mt-5 overflow-hidden rounded-3xl border border-[var(--dt-line)] bg-[var(--dt-card)] p-6 sm:p-8">
          {coverUrl ? (
            <>
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-cover bg-center"
                style={{ backgroundImage: `url(${coverUrl})` }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/35"
              />
            </>
          ) : null}
          <div className="relative z-10">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--dt-accent)]">
              {isPartner ? <Heart className="size-3.5" aria-hidden /> : <Users className="size-3.5" aria-hidden />}
              <span>{isPartner ? "Partner diary" : "Collaborative diary"}</span>
            </div>
            <h1 className={`mt-2 font-serif text-3xl sm:text-4xl ${coverUrl ? "text-white" : "text-[var(--dt-text)]"}`}>
              {book.title}
            </h1>
            <p className={`mt-2 text-xs ${coverUrl ? "text-white/75" : "text-[var(--dt-muted)]"}`}>
              Owner @{owner?.username ?? "owner"}
              {members.length > 0
                ? ` · ${members.map((m) => `@${m.username}${m.status === "pending" ? " (pending)" : ""}`).join(", ")}`
                : ""}
            </p>
          </div>
        </header>

        {/* Notices */}
        {saved ? <p role="status" className="mt-4 rounded-xl border border-[var(--dt-accent)]/30 bg-[var(--dt-accent)]/10 px-4 py-2.5 text-xs text-[var(--dt-text)]">Page saved.</p> : null}
        {deleted ? <p role="status" className="mt-4 rounded-xl border border-[var(--dt-accent)]/30 bg-[var(--dt-accent)]/10 px-4 py-2.5 text-xs text-[var(--dt-text)]">Page deleted.</p> : null}
        {bookSaved ? <p role="status" className="mt-4 rounded-xl border border-[var(--dt-accent)]/30 bg-[var(--dt-accent)]/10 px-4 py-2.5 text-xs text-[var(--dt-text)]">Book updated.</p> : null}
        {memberSaved ? <p role="status" className="mt-4 rounded-xl border border-[var(--dt-accent)]/30 bg-[var(--dt-accent)]/10 px-4 py-2.5 text-xs text-[var(--dt-text)]">Invite sent.</p> : null}
        {memberRemoved ? <p role="status" className="mt-4 rounded-xl border border-[var(--dt-accent)]/30 bg-[var(--dt-accent)]/10 px-4 py-2.5 text-xs text-[var(--dt-text)]">Member removed.</p> : null}
        {error ? <p role="alert" className="mt-4 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-400">Add entry text (up to 20,000 chars).</p> : null}
        {coverError ? <p role="alert" className="mt-4 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-400">{coverError === "size" ? "Max cover size 900 KB." : "Use JPG, PNG, WebP or GIF."}</p> : null}
        {memberError && memberErrorText[memberError] ? <p role="alert" className="mt-4 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-400">{memberErrorText[memberError]}</p> : null}

        {/* Owner-only (Blue tick) management: Rename, Cover, Members, Revoke */}
        {isOwner ? (
          <details className="mt-5 rounded-2xl border border-[var(--dt-line)] bg-[var(--dt-card)] p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-[var(--dt-text)] [&::-webkit-details-marker]:hidden">
              <span className="inline-flex items-center gap-2">
                <Settings2 className="size-4 text-[var(--dt-accent)]" aria-hidden />
                Book settings &amp; members
              </span>
              <span className="text-[11px] text-[var(--dt-muted)]">Owner</span>
            </summary>

            <div className="mt-4 space-y-5 border-t border-[var(--dt-line)] pt-4">
              <form action={updateSharedDiaryBook} className="space-y-3">
                <input type="hidden" name="bookId" value={book.id} />
                <label className="block">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--dt-muted)]">
                    Rename diary
                  </span>
                  <input
                    name="bookTitle"
                    defaultValue={book.title}
                    maxLength={80}
                    className="mt-1.5 min-h-10 w-full rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 text-sm text-[var(--dt-text)] outline-none focus:border-[var(--dt-accent)]"
                  />
                </label>
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--dt-muted)]">
                    Cover image
                  </span>
                  <DiaryCoverField />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className="min-h-9 rounded-full bg-[var(--dt-accent)] px-4 text-xs font-semibold text-white">
                    Save cover
                  </button>
                  {coverUrl ? (
                    <button type="submit" name="removeCover" value="1" className="min-h-9 rounded-full border border-[var(--dt-line-strong)] px-4 text-xs text-[var(--dt-muted)]">
                      Remove cover
                    </button>
                  ) : null}
                </div>
              </form>

              <div className="border-t border-[var(--dt-line)] pt-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--dt-muted)]">
                  Members ({members.length})
                </p>
                {members.length > 0 ? (
                  <ul className="mt-2 space-y-2">
                    {members.map((m) => (
                      <li key={m.userId} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 py-2 text-xs">
                        <span className="truncate text-[var(--dt-text)]">
                          @{m.username}
                          <span className="ml-1.5 text-[10px] text-[var(--dt-muted)]">
                            {m.status === "pending" ? "pending" : "active"}
                          </span>
                        </span>
                        <form action={removeSharedDiaryMember}>
                          <input type="hidden" name="bookId" value={book.id} />
                          <input type="hidden" name="memberUserId" value={m.userId} />
                          <button type="submit" className="rounded-full border border-[var(--dt-line)] px-2.5 py-1 text-[10px] text-red-400">
                            Remove
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {(!isPartner || members.length === 0) ? (
                  <form action={addSharedDiaryMember} className="mt-3 flex gap-2">
                    <input type="hidden" name="bookId" value={book.id} />
                    <input
                      name="username"
                      required
                      pattern="@?[A-Za-z0-9_-]{3,30}"
                      placeholder={isPartner ? "@partner" : "@blue_or_yellow"}
                      className="min-h-9 flex-1 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3.5 text-xs text-[var(--dt-text)] outline-none focus:border-[var(--dt-accent)]"
                    />
                    <button type="submit" className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[var(--dt-accent)] px-3.5 text-xs font-semibold text-white">
                      <UserPlus className="size-3.5" aria-hidden />
                      Add
                    </button>
                  </form>
                ) : null}
              </div>

              <form action={revokeSharedDiary} className="border-t border-[var(--dt-line)] pt-4">
                <input type="hidden" name="id" value={book.id} />
                <button type="submit" className="text-xs text-red-400 underline underline-offset-4">
                  Close shared diary
                </button>
              </form>
            </div>
          </details>
        ) : null}

        {/* Write a page inside */}
        <section className="mt-6 rounded-3xl border border-[var(--dt-line)] bg-[var(--dt-card)] p-5 sm:p-6">
          <form action={saveSharedDiaryPage} className="space-y-3">
            <input type="hidden" name="bookId" value={id} />
            <input
              name="title"
              maxLength={160}
              placeholder="Untitled page"
              aria-label="Page title"
              className="w-full bg-transparent font-serif text-xl text-[var(--dt-text)] outline-none placeholder:text-[var(--dt-muted)]/60 sm:text-2xl"
            />
            <textarea
              name="body"
              required
              maxLength={20000}
              rows={4}
              placeholder="Write a page together…"
              aria-label="Page content"
              className="w-full resize-y rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] p-3.5 text-sm leading-6 text-[var(--dt-text)] outline-none focus:border-[var(--dt-accent)]"
            />
            <div className="flex flex-wrap items-center gap-2">
              <select
                name="mood"
                defaultValue=""
                aria-label="Mood"
                className="min-h-9 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 text-xs text-[var(--dt-text)]"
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
                maxLength={256}
                placeholder="tags, comma separated"
                aria-label="Tags"
                className="min-h-9 flex-1 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 text-xs text-[var(--dt-text)] outline-none focus:border-[var(--dt-accent)]"
              />
              <button
                type="submit"
                className="min-h-9 rounded-full bg-[var(--dt-accent)] px-5 text-xs font-semibold text-white"
              >
                Save page
              </button>
            </div>
          </form>
        </section>

        {/* Pages feed */}
        <section aria-label="Shared diary pages" className="mt-6 space-y-3.5">
          {pages.length ? (
            pages.map((page) => (
              <article
                key={page.id}
                className="diary-entry-card rounded-[20px] border border-[var(--dt-line)] bg-[var(--dt-card)] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] text-[var(--dt-accent)]">
                    {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(
                      new Date(page.entryDate),
                    )}
                  </p>
                  <p className="text-[11px] text-[var(--dt-muted)]">@{page.authorUsername}</p>
                </div>
                <h2 className="mt-1.5 font-serif text-xl text-[var(--dt-text)]">
                  {page.title || "Untitled page"}
                </h2>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-[var(--dt-text)]/85">
                  {page.body}
                </p>
                {(page.mood || tagsOf(page.tags).length > 0) ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {page.mood ? (
                      <span className="rounded-full bg-[var(--dt-pill)] px-2.5 py-0.5 text-[11px] capitalize text-[var(--dt-text)]/85">
                        {page.mood}
                      </span>
                    ) : null}
                    {tagsOf(page.tags).map((tag) => (
                      <span key={tag} className="rounded-full border border-[var(--dt-line)] px-2.5 py-0.5 text-[11px] text-[var(--dt-muted)]">
                        #{tag}
                      </span>
                    ))}
                  </div>
                ) : null}
                <DiaryMediaEmbeds links={parseDiaryMediaLinks(page.mediaLinks)} />

                {page.authorUserId === user.id ? (
                  <details className="mt-4 border-t border-[var(--dt-line)] pt-3">
                    <summary className="cursor-pointer text-xs text-[var(--dt-muted)] hover:text-[var(--dt-text)]">
                      Edit / delete
                    </summary>
                    <form action={saveSharedDiaryPage} className="mt-3 space-y-2.5">
                      <input type="hidden" name="bookId" value={id} />
                      <input type="hidden" name="id" value={page.id} />
                      <input
                        name="title"
                        defaultValue={page.title}
                        maxLength={160}
                        className="min-h-9 w-full rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3 text-sm text-[var(--dt-text)]"
                      />
                      <textarea
                        name="body"
                        required
                        defaultValue={page.body}
                        maxLength={20000}
                        rows={4}
                        className="w-full rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] p-3 text-sm text-[var(--dt-text)]"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="submit"
                          formAction={deleteSharedDiaryPage}
                          className="inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-xs text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                          Delete
                        </button>
                        <button
                          type="submit"
                          className="min-h-8 rounded-full bg-[var(--dt-accent)] px-4 text-xs font-semibold text-white"
                        >
                          Update
                        </button>
                      </div>
                    </form>
                  </details>
                ) : null}
              </article>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-[var(--dt-line-strong)] px-6 py-12 text-center">
              <BookOpen className="mx-auto size-5 text-[var(--dt-muted)]" aria-hidden />
              <p className="mt-2 text-sm text-[var(--dt-muted)]">No pages yet.</p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
