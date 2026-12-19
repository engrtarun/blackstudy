"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowUpDown,
  Bookmark,
  CalendarClock,
  Check,
  FileText,
  MessageSquare,
  Repeat2,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { UserActivityData } from "@/db/activity-queries";
import {
  getBookmarksSnapshot,
  getServerShelfSnapshot,
  removeBookmark,
  subscribeToShelf,
  toggleBookmark,
  type SavedResource,
} from "@/lib/shelf";
import { cn, formatDate } from "@/lib/utils";

type CategoryKey = "interactions" | "content" | "history";
type InteractionTab = "saved" | "comments" | "reposts" | "reviews";
type SortDir = "newest" | "oldest";

const CATEGORIES: {
  key: CategoryKey;
  title: string;
  description: string;
  icon: typeof ArrowLeftRight;
}[] = [
  {
    key: "interactions",
    title: "Interactions",
    description: "Review your saved items, comments, reposts, and reviews.",
    icon: ArrowLeftRight,
  },
  {
    key: "content",
    title: "Articles & drafts",
    description: "View your published guides, drafts, and articles in review.",
    icon: FileText,
  },
  {
    key: "history",
    title: "Account history",
    description: "Review milestones and activity on your BlackStudy account.",
    icon: CalendarClock,
  },
];

const INTERACTION_TABS: {
  key: InteractionTab;
  label: string;
  icon: typeof Bookmark;
}[] = [
  { key: "saved", label: "Saved", icon: Bookmark },
  { key: "comments", label: "Comments", icon: MessageSquare },
  { key: "reposts", label: "Reposts", icon: Repeat2 },
  { key: "reviews", label: "Reviews", icon: Star },
];

export function ActivityHub({
  data,
  initialCategory = "interactions",
  initialTab = "saved",
}: {
  data: UserActivityData;
  initialCategory?: CategoryKey;
  initialTab?: InteractionTab;
}) {
  const [category, setCategory] = useState<CategoryKey>(initialCategory);
  const [tab, setTab] = useState<InteractionTab>(initialTab);
  const [sortDir, setSortDir] = useState<SortDir>("newest");
  const [selectMode, setSelectMode] = useState(false);
  const [selectedSlugs, setSelectedSlugs] = useState<Set<string>>(new Set());

  const savedItems = useSyncExternalStore(
    subscribeToShelf,
    getBookmarksSnapshot,
    getServerShelfSnapshot,
  );

  function toggleSelect(slug: string) {
    setSelectedSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  function exitSelectMode() {
    setSelectMode(false);
    setSelectedSlugs(new Set());
  }

  function restoreItems(items: SavedResource[]) {
    for (const item of items) {
      toggleBookmark({
        slug: item.slug,
        title: item.title,
        kind: item.kind,
        subjectName: item.subjectName,
        subjectCode: item.subjectCode,
        semester: item.semester,
        coverUrl: item.coverUrl,
      });
    }
  }

  function handleSingleUnsave(item: SavedResource) {
    removeBookmark(item.slug);
    toast.success(`Removed "${item.title}"`, {
      action: {
        label: "Undo",
        onClick: () => restoreItems([item]),
      },
    });
  }

  function handleBulkUnsave() {
    const toRemove = savedItems.filter((item) => selectedSlugs.has(item.slug));
    if (toRemove.length === 0) return;
    for (const item of toRemove) {
      removeBookmark(item.slug);
    }
    exitSelectMode();
    toast.success(`Removed ${toRemove.length} saved item${toRemove.length === 1 ? "" : "s"}`, {
      action: {
        label: "Undo",
        onClick: () => restoreItems(toRemove),
      },
    });
  }

  const byDate = useMemo(() => {
    const dir = sortDir === "newest" ? -1 : 1;
    return <T extends { createdAt: string }>(items: readonly T[]) =>
      [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt) * dir);
  }, [sortDir]);

  const sortedSaved = useMemo(() => {
    const dir = sortDir === "newest" ? -1 : 1;
    return [...savedItems].sort((a, b) => a.savedAt.localeCompare(b.savedAt) * dir);
  }, [savedItems, sortDir]);

  const sortedComments = useMemo(() => byDate(data.comments), [byDate, data.comments]);
  const sortedReposts = useMemo(() => byDate(data.reposts), [byDate, data.reposts]);
  const sortedReviews = useMemo(() => byDate(data.reviews), [byDate, data.reviews]);
  const sortedArticles = useMemo(() => byDate(data.articles), [byDate, data.articles]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="grid overflow-hidden rounded-2xl border border-line bg-ink md:grid-cols-[270px_minmax(0,1fr)]">
        {/* Left category rail (Instagram Your Activity layout) */}
        <aside className="border-b border-line bg-forest/35 p-5 md:border-b-0 md:border-r">
          <h1 className="font-sans text-lg font-bold tracking-[-0.015em] text-paper">
            Your activity
          </h1>
          <p className="mt-1 text-xs text-muted">
            Everything you have saved, written, and interacted with.
          </p>

          <nav aria-label="Activity categories" className="mt-5 space-y-1.5">
            {CATEGORIES.map((item) => {
              const Icon = item.icon;
              const active = category === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setCategory(item.key)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors",
                    active
                      ? "bg-card text-paper ring-1 ring-white/10"
                      : "text-muted hover:bg-card/50 hover:text-paper",
                  )}
                >
                  <Icon
                    className={cn("mt-0.5 size-5 shrink-0", active ? "text-lime" : "text-muted")}
                    aria-hidden
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{item.title}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted">
                      {item.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="mt-6 border-t border-line pt-4">
            <Link
              href="/report"
              className="block rounded-lg px-3 py-2 text-xs font-medium text-muted transition-colors hover:bg-card/60 hover:text-paper"
            >
              Found an issue? Report a problem →
            </Link>
          </div>
        </aside>

        {/* Right content pane */}
        <section className="min-w-0 p-5 sm:p-6">
          {category === "interactions" ? (
            <>
              <div
                role="tablist"
                aria-label="Interaction types"
                className="flex flex-wrap items-center gap-1 border-b border-line pb-0"
              >
                {INTERACTION_TABS.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.key;
                  const count =
                    item.key === "saved"
                      ? savedItems.length
                      : item.key === "comments"
                        ? data.comments.length
                        : item.key === "reposts"
                          ? data.reposts.length
                          : data.reviews.length;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTab(item.key)}
                      className={cn(
                        "inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold uppercase tracking-[0.06em] transition-colors",
                        active
                          ? "border-lime text-paper"
                          : "border-transparent text-muted hover:text-paper",
                      )}
                    >
                      <Icon className="size-3.5" aria-hidden />
                      <span>{item.label}</span>
                      <span className="font-mono text-[10px] opacity-65 tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-paper">
                    {sortDir === "newest" ? "Newest to oldest" : "Oldest to newest"}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setSortDir((prev) => (prev === "newest" ? "oldest" : "newest"))
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-forest/50 px-3 py-1.5 text-xs font-semibold text-paper transition-colors hover:bg-card"
                  >
                    <ArrowUpDown className="size-3.5 text-lime" aria-hidden />
                    Sort
                  </button>
                </div>

                {tab === "saved" && sortedSaved.length > 0 ? (
                  <div className="flex items-center gap-2">
                    {selectMode ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedSlugs(
                              selectedSlugs.size === sortedSaved.length
                                ? new Set()
                                : new Set(sortedSaved.map((i) => i.slug)),
                            )
                          }
                          className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-card hover:text-paper"
                        >
                          {selectedSlugs.size === sortedSaved.length ? "Clear all" : "Select all"}
                        </button>
                        <button
                          type="button"
                          onClick={handleBulkUnsave}
                          disabled={selectedSlugs.size === 0}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-200 transition-colors hover:bg-red-500/30 disabled:opacity-40"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                          Remove ({selectedSlugs.size})
                        </button>
                        <button
                          type="button"
                          onClick={exitSelectMode}
                          className="rounded-lg px-2 py-1.5 text-xs font-semibold text-muted hover:text-paper"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectMode(true)}
                        className="rounded-lg px-3 py-1.5 text-xs font-semibold text-sky-400 transition-colors hover:bg-sky-500/10"
                      >
                        Select
                      </button>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="mt-5">
                {tab === "saved" ? (
                  sortedSaved.length > 0 ? (
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {sortedSaved.map((item) => {
                        const checked = selectedSlugs.has(item.slug);
                        const href =
                          item.kind === "article"
                            ? `/articles/${item.slug}`
                            : `/library/${item.slug}`;
                        return (
                          <div
                            key={item.slug}
                            className={cn(
                              "group relative flex flex-col justify-between rounded-xl border bg-forest/40 p-4 transition-colors",
                              selectMode && checked
                                ? "border-lime bg-lime/[0.06]"
                                : "border-line hover:border-lime/40 hover:bg-card",
                            )}
                          >
                            {selectMode ? (
                              <button
                                type="button"
                                onClick={() => toggleSelect(item.slug)}
                                aria-pressed={checked}
                                aria-label={`Select ${item.title}`}
                                className="absolute inset-0 z-10 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
                              />
                            ) : null}

                            <div className="flex items-start justify-between gap-2">
                              <span className="label text-[10px] uppercase text-lime">
                                {item.kind}
                              </span>
                              {selectMode ? (
                                <span
                                  aria-hidden
                                  className={cn(
                                    "grid size-5 place-items-center rounded-full border",
                                    checked
                                      ? "border-lime bg-lime text-black"
                                      : "border-white/30 bg-black/40",
                                  )}
                                >
                                  {checked ? <Check className="size-3" strokeWidth={2.5} /> : null}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleSingleUnsave(item)}
                                  aria-label={`Remove ${item.title} from Saved`}
                                  className="relative z-20 grid size-6 place-items-center rounded-full text-muted opacity-100 transition hover:bg-white/10 hover:text-red-300 [@media(hover:hover)]:lg:opacity-0 [@media(hover:hover)]:lg:group-hover:opacity-100"
                                >
                                  <X className="size-3.5" aria-hidden />
                                </button>
                              )}
                            </div>

                            <div className="mt-1.5">
                              {selectMode ? (
                                <h3 className="line-clamp-2 text-sm font-semibold text-paper">
                                  {item.title}
                                </h3>
                              ) : (
                                <Link
                                  href={href}
                                  className="line-clamp-2 text-sm font-semibold text-paper group-hover:text-lime"
                                >
                                  {item.title}
                                </Link>
                              )}
                              {item.subjectName ? (
                                <p className="mt-1 text-xs text-muted">
                                  {item.subjectName}
                                  {item.semester ? ` · Sem ${item.semester}` : ""}
                                </p>
                              ) : null}
                            </div>
                            <p className="mt-3 font-mono text-[10px] text-muted">
                              Saved {formatDate(item.savedAt)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <EmptyActivity
                      title="No saved items yet"
                      description="Tap + on any article, note, paper, or video in the feed to keep it here."
                      href="/feed"
                      cta="Browse Feed"
                    />
                  )
                ) : null}

                {tab === "comments" ? (
                  sortedComments.length > 0 ? (
                    <ul className="space-y-3">
                      {sortedComments.map((comment) => (
                        <li
                          key={comment.id}
                          className="rounded-xl border border-line bg-forest/40 p-4 transition-colors hover:border-paper/25"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                            <Link
                              href={comment.targetHref}
                              className="font-semibold text-lime hover:underline"
                            >
                              {comment.targetTitle}
                            </Link>
                            <span className="font-mono text-[10px]">
                              {formatDate(comment.createdAt)}
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-paper/90">
                            {comment.body}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyActivity
                      title="No comments yet"
                      description="Comments you leave on articles and study guides will appear here."
                      href="/articles"
                      cta="Explore Articles"
                    />
                  )
                ) : null}

                {tab === "reposts" ? (
                  sortedReposts.length > 0 ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {sortedReposts.map((repost) => (
                        <Link
                          key={repost.id}
                          href={`/articles/${repost.articleSlug}`}
                          className="group rounded-xl border border-line bg-forest/40 p-4 transition-colors hover:border-lime/40 hover:bg-card"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                            <span>@{repost.authorUsername}</span>
                            <span className="font-mono text-[10px]">
                              {formatDate(repost.createdAt)}
                            </span>
                          </div>
                          <h3 className="mt-1.5 line-clamp-2 font-serif text-base text-paper group-hover:text-lime">
                            {repost.articleTitle}
                          </h3>
                          {repost.quoteNote ? (
                            <p className="mt-2 rounded-lg border border-line bg-ink/70 px-3 py-2 text-xs italic text-paper/80">
                              “{repost.quoteNote}”
                            </p>
                          ) : null}
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <EmptyActivity
                      title="No reposts yet"
                      description="Articles you repost or quote-note will be listed here."
                      href="/articles"
                      cta="Explore Articles"
                    />
                  )
                ) : null}

                {tab === "reviews" ? (
                  sortedReviews.length > 0 ? (
                    <ul className="space-y-3">
                      {sortedReviews.map((review) => (
                        <li
                          key={review.id}
                          className="rounded-xl border border-line bg-forest/40 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono font-semibold text-lime">
                                {review.rating}/5
                              </span>
                              {review.resourceSlug ? (
                                <Link
                                  href={`/library/${review.resourceSlug}`}
                                  className="font-medium text-paper hover:text-lime hover:underline"
                                >
                                  {review.resourceTitle ?? "Resource"}
                                </Link>
                              ) : (
                                <span className="text-muted">
                                  {review.course ?? "Platform review"}
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[10px] text-muted">
                              {formatDate(review.createdAt)}
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-paper/85">
                            {review.body}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyActivity
                      title="No reviews yet"
                      description="Your ratings and reviews for notes, papers, and courses appear here."
                      href="/reviews"
                      cta="View Reviews"
                    />
                  )
                ) : null}
              </div>
            </>
          ) : null}

          {category === "content" ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <h2 className="text-base font-bold text-paper">Articles & drafts</h2>
                  <p className="text-xs text-muted">
                    {sortedArticles.length} total item{sortedArticles.length === 1 ? "" : "s"}
                  </p>
                </div>
                <Link
                  href="/write"
                  className="inline-flex h-9 items-center rounded-lg bg-lime px-4 text-xs font-bold text-ink hover:bg-lime/90"
                >
                  Write new
                </Link>
              </div>
              {sortedArticles.length > 0 ? (
                <ul className="mt-4 space-y-3">
                  {sortedArticles.map((article) => (
                    <li
                      key={article.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-forest/40 p-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 font-semibold uppercase tracking-[0.05em]",
                              article.status === "published"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : article.status === "pending"
                                  ? "bg-amber-500/15 text-amber-300"
                                  : "bg-white/10 text-muted",
                            )}
                          >
                            {article.status}
                          </span>
                          {article.subjectCode ? (
                            <span className="font-mono text-muted">{article.subjectCode}</span>
                          ) : null}
                        </div>
                        <Link
                          href={
                            article.status === "published"
                              ? `/articles/${article.slug}`
                              : `/write?edit=${article.id}`
                          }
                          className="mt-1.5 block truncate font-serif text-base text-paper hover:text-lime"
                        >
                          {article.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted">
                          Updated {formatDate(article.updatedAt)}
                        </p>
                      </div>
                      <Link
                        href={`/write?edit=${article.id}`}
                        className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-paper transition-colors hover:bg-card"
                      >
                        Edit
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyActivity
                  title="You haven’t written any articles yet"
                  description="Start a study guide or exam note to share with the community."
                  href="/write"
                  cta="Write your first guide"
                />
              )}
            </div>
          ) : null}

          {category === "history" ? (
            <div className="space-y-4">
              <div className="border-b border-line pb-4">
                <h2 className="text-base font-bold text-paper">Account history</h2>
                <p className="text-xs text-muted">
                  Summary of your BlackStudy account milestones.
                </p>
              </div>
              <dl className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-forest/40 p-4">
                  <dt className="text-xs text-muted">Account created</dt>
                  <dd className="mt-1 font-mono text-sm font-semibold text-paper">
                    {formatDate(data.account.createdAt)}
                  </dd>
                </div>
                <div className="rounded-xl border border-line bg-forest/40 p-4">
                  <dt className="text-xs text-muted">Profile last updated</dt>
                  <dd className="mt-1 font-mono text-sm font-semibold text-paper">
                    {formatDate(data.account.updatedAt)}
                  </dd>
                </div>
                <div className="rounded-xl border border-line bg-forest/40 p-4">
                  <dt className="text-xs text-muted">Handle</dt>
                  <dd className="mt-1 font-mono text-sm font-semibold text-lime">
                    @{data.account.username}
                  </dd>
                </div>
                <div className="rounded-xl border border-line bg-forest/40 p-4">
                  <dt className="text-xs text-muted">Contributions snapshot</dt>
                  <dd className="mt-1 text-sm font-semibold text-paper">
                    {data.articles.length} articles · {data.comments.length} comments ·{" "}
                    {data.reposts.length} reposts
                  </dd>
                </div>
              </dl>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function EmptyActivity({
  title,
  description,
  href,
  cta,
}: {
  title: string;
  description: string;
  href: string;
  cta: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-forest/30 px-6 py-14 text-center">
      <p className="text-sm font-semibold text-paper">{title}</p>
      <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-muted">
        {description}
      </p>
      <Link
        href={href}
        className="mt-5 inline-flex h-9 items-center rounded-lg bg-white px-4 text-xs font-bold text-black hover:bg-white/90"
      >
        {cta}
      </Link>
    </div>
  );
}
