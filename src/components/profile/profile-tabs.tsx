"use client";

import { useSyncExternalStore, useMemo, useState } from "react";
import Link from "next/link";
import { formatIstDateTime } from "@/lib/article-schedule";
import {
  Archive,
  ArrowUpRight,
  AtSign,
  Bell,
  Bookmark,
  BookOpen,
  CalendarDays,
  Edit3,
  Eye,
  FileText,
  Globe,
  Grid,
  Info,
  Layers,
  MapPin,
  MessageSquare,
  PenSquare,
  Repeat2,
  Settings,
  Star,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import type {
  PublicArticle,
  PublicProfileComment,
  PublicProfileReview,
} from "@/db/article-queries";
import { deleteUserArticle } from "@/lib/actions/articles";
import { markNotificationsRead } from "@/lib/actions/follows";
import { ArticleEditorialCard } from "@/components/article/article-card";
import { FollowingEmailToggle } from "@/components/profile/follow-button";
import type { OwnerAccountDetails } from "@/components/profile/profile-editor-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/section";
import { ShelfRow } from "@/components/shelf-view";
import {
  getBookmarksSnapshot,
  getServerShelfSnapshot,
  removeBookmark,
  subscribeToShelf,
} from "@/lib/shelf";
import { cn, formatCompactCount, formatDate } from "@/lib/utils";

export type CreatorTopic = {
  id: string;
  slug: string;
  code: string;
  name: string;
  count: number;
};

export type CreatorSocialItem = {
  label: string;
  href: string;
  host: string;
};

export type ProfileTabKey =
  | "articles"
  | "reposts"
  | "comments"
  | "saves"
  | "mentions"
  | "archive"
  | "alerts"
  | "about";

export type OwnerNotificationItem = {
  id: string;
  kind: string;
  title: string;
  message: string;
  emailStatus: "sent" | "queued" | "skipped" | "failed";
  readAt: string | null;
  createdAt: string;
  articleSlug: string;
};

export type OwnerFollowingItem = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  notifyEmail: number;
};

export type OwnerStudioData = {
  account: OwnerAccountDetails;
  allArticles: PublicArticle[];
  counts: {
    all: number;
    published: number;
    scheduled: number;
    pending: number;
    draft: number;
    rejected: number;
  };
  notifications: OwnerNotificationItem[];
  unreadNotifications: number;
  followingCreators: OwnerFollowingItem[];
};

type ArchiveFilter = "all" | "published" | "scheduled" | "draft" | "pending" | "rejected";

export function ProfileTabs({
  profileName,
  username,
  bio,
  location,
  joinedAt,
  publishedCount,
  followerCount,
  isOwner,
  viewerId,
  topics,
  socialItems,
  articles,
  repostedArticles = [],
  comments = [],
  reviews = [],
  mentions = [],
  ownerStudio,
  activeTab,
  onTabChange,
  onOpenEditor,
}: {
  profileName: string;
  username: string;
  bio: string | null;
  location: string | null;
  joinedAt: string;
  publishedCount: number;
  followerCount: number;
  isOwner: boolean;
  viewerId?: string | null;
  topics: CreatorTopic[];
  socialItems: CreatorSocialItem[];
  articles: PublicArticle[];
  repostedArticles?: PublicArticle[];
  comments?: PublicProfileComment[];
  reviews?: PublicProfileReview[];
  mentions?: PublicProfileComment[];
  ownerStudio: OwnerStudioData | null;
  activeTab: ProfileTabKey;
  onTabChange: (tab: ProfileTabKey) => void;
  onOpenEditor: (section: "profile" | "account") => void;
}) {
  const [selectedSeries, setSelectedSeries] = useState<string>("all");
  const [archiveFilter, setArchiveFilter] = useState<ArchiveFilter>("all");

  const seriesList = useMemo(() => {
    const map = new Map<string, { slug: string; title: string; count: number }>();
    for (const item of articles) {
      if (!item.seriesSlug || !item.seriesTitle) continue;
      const prev = map.get(item.seriesSlug);
      if (prev) prev.count += 1;
      else map.set(item.seriesSlug, { slug: item.seriesSlug, title: item.seriesTitle, count: 1 });
    }
    return Array.from(map.values());
  }, [articles]);

  const visibleArticles = useMemo(() => {
    if (selectedSeries === "all") return articles;
    return articles
      .filter((a) => a.seriesSlug === selectedSeries)
      .sort((a, b) => (a.seriesOrder ?? 999) - (b.seriesOrder ?? 999));
  }, [articles, selectedSeries]);

  const filteredArchive = useMemo(() => {
    if (!ownerStudio) return [];
    if (archiveFilter === "all") return ownerStudio.allArticles;
    return ownerStudio.allArticles.filter((a) => a.status === archiveFilter);
  }, [ownerStudio, archiveFilter]);

  // Shelf store: drives the owner-only Saves tab count and panel.
  const bookmarks = useSyncExternalStore(
    subscribeToShelf,
    getBookmarksSnapshot,
    getServerShelfSnapshot,
  );
  const shelfHydrated = useSyncExternalStore(
    subscribeToShelf,
    () => true,
    () => false,
  );

  // Dynamic tab registry — Instagram logic: a tab appears only when its data
  // exists. Saves (local bookmarks) replaces Comments on your own profile;
  // Mentions shows only when someone else @-mentioned you; Archive and Alerts
  // are owner-only. A Collab tab joins here once co-authored articles exist.
  type TabDef = {
    key: ProfileTabKey;
    icon: LucideIcon;
    label: string;
    count?: number;
    pill?: number;
  };

  const tabs: TabDef[] = [
    { key: "articles", icon: Grid, label: "Articles", count: publishedCount },
    { key: "reposts", icon: Repeat2, label: "Reposts", count: repostedArticles.length },
  ];

  if (isOwner && ownerStudio) {
    tabs.push({ key: "saves", icon: Bookmark, label: "Saves", count: bookmarks.length });
  } else {
    tabs.push({
      key: "comments",
      icon: MessageSquare,
      label: "Comments",
      count: comments.length + reviews.length,
    });
  }

  if (mentions.length > 0) {
    tabs.push({ key: "mentions", icon: AtSign, label: "Mentions", count: mentions.length });
  }

  if (isOwner && ownerStudio) {
    tabs.push({ key: "archive", icon: Archive, label: "Archive", count: ownerStudio.counts.all });
    tabs.push({
      key: "alerts",
      icon: Bell,
      label: "Alerts",
      pill: ownerStudio.unreadNotifications,
    });
  }

  tabs.push({ key: "about", icon: Info, label: "About" });

  const tabGridCols: Record<number, string> = {
    3: "grid-cols-3",
    4: "grid-cols-4",
    5: "grid-cols-5",
    6: "grid-cols-6",
    7: "grid-cols-7",
    8: "grid-cols-8",
  };

  return (
    <div id="profile-tabs" className="mx-auto max-w-4xl">
      <div
        role="tablist"
        aria-label="Profile sections"
        className={cn("grid border-t border-line", tabGridCols[tabs.length] ?? "grid-cols-6")}
      >
        {tabs.map((tab) => {
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`tab-${tab.key}`}
              aria-selected={selected}
              aria-controls={`panel-${tab.key}`}
              onClick={() => onTabChange(tab.key)}
              title={tab.label}
              className={cn(
                "-mt-px flex min-h-12 flex-col items-center justify-center gap-1 border-t-2 px-1 py-2 transition-colors",
                selected
                  ? "border-lime text-lime"
                  : "border-transparent text-muted hover:text-paper",
              )}
            >
              <tab.icon className="size-5" aria-hidden />
              <span className="sr-only">
                {tab.label}
                {tab.count !== undefined ? ` (${tab.count})` : ""}
                {tab.pill ? ` (${tab.pill} unread)` : ""}
              </span>
              {tab.pill ? (
                <span
                  aria-hidden
                  className="inline-flex rounded-full bg-lime px-1.5 py-0.2 font-mono text-[0.65rem] font-semibold text-ink"
                >
                  {tab.pill}
                </span>
              ) : tab.count !== undefined ? (
                <span className="label text-current/80 tabular-nums" aria-hidden>
                  {tab.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Published Articles Grid */}
      <div
        id="panel-articles"
        role="tabpanel"
        aria-labelledby="tab-articles"
        hidden={activeTab !== "articles"}
        className="space-y-6 pt-6"
      >
        {seriesList.length > 0 || isOwner ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {seriesList.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSeries("all")}
                  className={cn(
                    "label rounded-full border px-3 py-1 transition-colors",
                    selectedSeries === "all"
                      ? "border-lime/50 bg-lime/10 text-lime"
                      : "border-line bg-forest/40 text-muted hover:text-paper",
                  )}
                >
                  All guides ({articles.length})
                </button>
                {seriesList.map((series) => (
                  <button
                    key={series.slug}
                    type="button"
                    onClick={() => setSelectedSeries(series.slug)}
                    className={cn(
                      "label inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-colors",
                      selectedSeries === series.slug
                        ? "border-lime/50 bg-lime/10 text-lime"
                        : "border-line bg-forest/40 text-muted hover:text-paper",
                    )}
                  >
                    <Layers className="size-3" aria-hidden />
                    {series.title} ({series.count})
                  </button>
                ))}
              </div>
            ) : (
              <div />
            )}
          </div>
        ) : null}

        {visibleArticles.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleArticles.map((article) => (
              <ArticleEditorialCard
                key={article.id}
                article={article}
                viewerId={viewerId}
                pathname={`/u/${username}`}
                showAuthor={false}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title={
              isOwner
                ? "Your public profile is waiting for its first post"
                : `${profileName} has not published any articles yet`
            }
            description={
              isOwner
                ? "Publish a study guide or save drafts in Archive right from your profile."
                : "Browse published articles from other BlackStudy contributors."
            }
            action={
              isOwner ? (
                <Link href="/write" className={buttonStyles({ variant: "primary" })}>
                  <PenSquare className="size-4" aria-hidden />
                  Write your first article
                </Link>
              ) : (
                <Link href="/articles" className={buttonStyles({ variant: "outline" })}>
                  <FileText className="size-4" aria-hidden />
                  Browse all articles
                </Link>
              )
            }
          />
        )}
      </div>

      {/* Reposted Articles Grid */}
      <div
        id="panel-reposts"
        role="tabpanel"
        aria-labelledby="tab-reposts"
        hidden={activeTab !== "reposts"}
        className="space-y-6 pt-6"
      >
        {repostedArticles.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {repostedArticles.map((article) => (
              <ArticleEditorialCard
                key={article.id}
                article={article}
                viewerId={viewerId}
                pathname={`/u/${username}?tab=reposts`}
                showAuthor
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title={isOwner ? "No reposts yet" : `${profileName} has not reposted any guides yet`}
            description="Repost helpful study guides from Articles to share them here."
            action={
              <Link href="/articles" className={buttonStyles({ variant: "outline" })}>
                <FileText className="size-4" aria-hidden />
                Browse articles
              </Link>
            }
          />
        )}
      </div>

      {/* Owner-only Archive & CRUD Manager */}
      {isOwner && ownerStudio ? (
        <div
          id="panel-archive"
          role="tabpanel"
          aria-labelledby="tab-archive"
          hidden={activeTab !== "archive"}
          className="space-y-6 pt-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: "all", label: "All", count: ownerStudio.counts.all },
                  { key: "published", label: "Published", count: ownerStudio.counts.published },
                  ...(ownerStudio.counts.scheduled > 0
                    ? [
                        {
                          key: "scheduled" as const,
                          label: "Scheduled",
                          count: ownerStudio.counts.scheduled,
                        },
                      ]
                    : []),
                  { key: "draft", label: "Drafts", count: ownerStudio.counts.draft },
                  { key: "pending", label: "Pending", count: ownerStudio.counts.pending },
                  ...(ownerStudio.counts.rejected > 0
                    ? [{ key: "rejected" as const, label: "Rejected", count: ownerStudio.counts.rejected }]
                    : []),
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setArchiveFilter(item.key)}
                  className={cn(
                    "label rounded-full border px-3 py-1.5 transition-colors",
                    archiveFilter === item.key
                      ? "border-lime/50 bg-lime/10 text-lime"
                      : "border-line bg-forest/40 text-muted hover:text-paper",
                  )}
                >
                  {item.label} ({item.count})
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link href="/bookmarks" className={buttonStyles({ variant: "outline", size: "sm" })}>
                <Bookmark className="size-3.5" aria-hidden />
                Saved
              </Link>
            </div>
          </div>

          {filteredArchive.length > 0 ? (
            <ul className="divide-y divide-line rounded-lg border border-line bg-forest/35">
              {filteredArchive.map((article) => (
                <li
                  key={article.id}
                  className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          article.status === "published"
                            ? "lime"
                            : article.status === "rejected"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {article.status}
                      </Badge>
                      {article.subject ? <Badge>{article.subject.code}</Badge> : null}
                      <span className="label text-muted">
                        Updated {formatDate(article.updatedAt)}
                      </span>
                      {article.scheduledFor &&
                      (article.status === "scheduled" || article.status === "pending") ? (
                        <span className="label text-lime">
                          Goes live {formatIstDateTime(article.scheduledFor)}
                        </span>
                      ) : null}
                    </div>

                    <p className="font-serif text-xl text-paper">
                      <Link href={`/articles/${article.slug}`} className="hover:text-lime">
                        {article.title}
                      </Link>
                    </p>
                    <p className="line-clamp-2 max-w-2xl text-sm text-muted">{article.summary}</p>

                    {article.status === "rejected" && article.rejectionReason ? (
                      <p className="rounded-sm border border-[#6d3a30] bg-[#2a1714] px-3 py-2 text-xs text-[#f0c5ba]">
                        Moderator note: {article.rejectionReason}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/articles/${article.slug}`}
                      className={buttonStyles({ variant: "ghost", size: "sm" })}
                    >
                      <Eye className="size-3.5" aria-hidden />
                      Preview
                    </Link>
                    <Link
                      href={`/write?edit=${article.id}`}
                      className={buttonStyles({ variant: "outline", size: "sm" })}
                    >
                      <Edit3 className="size-3.5" aria-hidden />
                      Edit
                    </Link>
                    <form action={deleteUserArticle}>
                      <input type="hidden" name="id" value={article.id} />
                      <Button type="submit" variant="danger" size="sm">
                        <Trash2 className="size-3.5" aria-hidden />
                        Delete
                      </Button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No articles in this filter"
              description="Write a new study guide or draft and manage all versions right here."
              action={
                <Link href="/write" className={buttonStyles({ variant: "primary" })}>
                  <PenSquare className="size-4" aria-hidden />
                  Write article
                </Link>
              }
            />
          )}
        </div>
      ) : null}

      {/* Owner-only Drop Alerts & Following */}
      {isOwner && ownerStudio ? (
        <div
          id="panel-alerts"
          role="tabpanel"
          aria-labelledby="tab-alerts"
          hidden={activeTab !== "alerts"}
          className="space-y-8 pt-6"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl text-paper">Drop notifications</h2>
                <p className="mt-1 text-sm text-muted">
                  New article alerts from creators you follow. Gmail alerts deliver automatically when{" "}
                  <code className="font-mono text-paper">RESEND_API_KEY</code> is configured.
                </p>
              </div>
              {ownerStudio.unreadNotifications > 0 ? (
                <form action={markNotificationsRead}>
                  <Button type="submit" variant="outline" size="sm">
                    Mark all read
                  </Button>
                </form>
              ) : null}
            </div>

            {ownerStudio.notifications.length > 0 ? (
              <ul className="divide-y divide-line rounded-lg border border-line bg-forest/35">
                {ownerStudio.notifications.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.readAt ? <Badge tone="lime">New</Badge> : null}
                        <Badge tone={item.emailStatus === "sent" ? "lime" : "neutral"}>
                          {item.emailStatus === "sent"
                            ? "Sent to Gmail"
                            : item.emailStatus === "queued"
                              ? "In-app (Gmail unconfigured)"
                              : "In-app"}
                        </Badge>
                        <span className="label text-muted">{formatDate(item.createdAt)}</span>
                      </div>
                      <p className="text-sm text-muted">{item.message}</p>
                      <Link
                        href={`/articles/${item.articleSlug}`}
                        className="inline-block font-serif text-lg text-paper hover:text-lime"
                      >
                        {item.title}
                      </Link>
                    </div>
                    <Link
                      href={`/articles/${item.articleSlug}`}
                      className={buttonStyles({ variant: "outline", size: "sm" })}
                    >
                      Read guide
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="No drop alerts yet"
                description="Follow contributors on /articles or their profile to get instant alerts when they publish."
                action={
                  <Link href="/articles" className={buttonStyles({ variant: "outline" })}>
                    <Bell className="size-4" aria-hidden />
                    Discover creators
                  </Link>
                }
              />
            )}
          </div>

          <div className="space-y-4 border-t border-line pt-6">
            <h2 className="font-serif text-2xl text-paper">
              Following ({ownerStudio.followingCreators.length})
            </h2>
            {ownerStudio.followingCreators.length > 0 ? (
              <ul className="divide-y divide-line rounded-lg border border-line bg-forest/35">
                {ownerStudio.followingCreators.map((creator) => (
                  <li
                    key={creator.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-4"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/u/${creator.username}`}
                        className="font-serif text-lg text-paper hover:text-lime"
                      >
                        {creator.name}
                      </Link>
                      <p className="label text-muted">@{creator.username}</p>
                    </div>
                    <FollowingEmailToggle
                      targetUserId={creator.id}
                      targetUsername={creator.username}
                      initialNotifyEmail={creator.notifyEmail === 1}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">You are not following any contributors yet.</p>
            )}
          </div>
        </div>
      ) : null}

      {/* Owner-only Saves — Instagram's private Saved tab (local bookmarks) */}
      {isOwner ? (
        <div
          id="panel-saves"
          role="tabpanel"
          aria-labelledby="tab-saves"
          hidden={activeTab !== "saves"}
          className="space-y-6 pt-6"
        >
          {!shelfHydrated ? (
            <div className="space-y-3" aria-hidden>
              <div className="h-16 animate-pulse rounded-sm bg-card" />
              <div className="h-16 animate-pulse rounded-sm bg-card" />
            </div>
          ) : bookmarks.length > 0 ? (
            <ul className="border-b border-line">
              {bookmarks.map((item) => (
                <ShelfRow key={item.slug} item={item} onRemove={removeBookmark} />
              ))}
            </ul>
          ) : (
            <EmptyState
              title="Nothing saved yet"
              description="Tap Save on any article or resource to keep it here. Saves live in this browser only."
              action={
                <Link href="/library" className={buttonStyles({ variant: "outline" })}>
                  Browse the library
                </Link>
              }
            />
          )}
        </div>
      ) : null}

      {/* Mentions — approved comments by others that @-mention this profile */}
      {mentions.length > 0 ? (
        <div
          id="panel-mentions"
          role="tabpanel"
          aria-labelledby="tab-mentions"
          hidden={activeTab !== "mentions"}
          className="space-y-6 pt-6"
        >
          <div className="space-y-3">
            <p className="eyebrow text-lime">Mentions ({mentions.length})</p>
            <ul className="divide-y divide-line rounded-lg border border-line bg-forest/35">
              {mentions.map((mention) => (
                <li key={mention.id} className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <span>{mention.targetTitle ?? "Discussion comment"}</span>
                    <span className="label">{formatDate(mention.createdAt)}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-paper/90">{mention.body}</p>
                  {mention.targetUrl ? (
                    <Link
                      href={mention.targetUrl}
                      className="inline-flex items-center gap-1 text-xs font-medium text-lime hover:underline"
                    >
                      Open thread
                      <ArrowUpRight className="size-3.5" aria-hidden />
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {/* Creator Public Comments & Reviews */}
      <div
        id="panel-comments"
        role="tabpanel"
        aria-labelledby="tab-comments"
        hidden={activeTab !== "comments"}
        className="space-y-6 pt-6"
      >
        {comments.length > 0 || reviews.length > 0 ? (
          <div className="space-y-6">
            {comments.length > 0 ? (
              <div className="space-y-3">
                <p className="eyebrow text-lime">Discussion comments ({comments.length})</p>
                <ul className="divide-y divide-line rounded-lg border border-line bg-forest/35">
                  {comments.map((comment) => (
                    <li key={comment.id} className="space-y-2 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                        <span>{comment.targetTitle ?? "Discussion comment"}</span>
                        <span className="label">{formatDate(comment.createdAt)}</span>
                      </div>
                      <p className="text-sm leading-relaxed text-paper/90">{comment.body}</p>
                      {comment.targetUrl ? (
                        <Link
                          href={comment.targetUrl}
                          className="inline-flex items-center gap-1 text-xs font-medium text-lime hover:underline"
                        >
                          Open thread
                          <ArrowUpRight className="size-3.5" aria-hidden />
                        </Link>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {reviews.length > 0 ? (
              <div className="space-y-3">
                <p className="eyebrow text-lime">Study reviews ({reviews.length})</p>
                <ul className="divide-y divide-line rounded-lg border border-line bg-forest/35">
                  {reviews.map((review) => (
                    <li key={review.id} className="space-y-2 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                        <span className="inline-flex items-center gap-1.5 text-lime">
                          <Star className="size-3.5 fill-lime" aria-hidden />
                          <span>{review.rating}/5</span>
                          {review.course ? <span className="text-muted">· {review.course}</span> : null}
                        </span>
                        <span className="label">{formatDate(review.createdAt)}</span>
                      </div>
                      <p className="text-sm leading-relaxed text-paper/90">{review.body}</p>
                      {review.resourceSlug ? (
                        <Link
                          href={`/library/${review.resourceSlug}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-lime hover:underline"
                        >
                          {review.resourceTitle ?? "Reviewed resource"}
                          <ArrowUpRight className="size-3.5" aria-hidden />
                        </Link>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <EmptyState
            title="No public comments or reviews yet"
            description={`Approved comments and reviews posted by ${profileName} appear here.`}
          />
        )}
      </div>

      {/* Creator About */}
      <div
        id="panel-about"
        role="tabpanel"
        aria-labelledby="tab-about"
        hidden={activeTab !== "about"}
        className="pt-8"
      >
        <div className="grid gap-6 md:grid-cols-[1.3fr_1fr]">
          <div className="space-y-6 rounded-lg border border-line bg-forest/40 p-6">
            <div>
              <p className="eyebrow">Creator bio</p>
              <h2 className="mt-2 font-serif text-2xl text-paper">{profileName}</h2>
              {bio ? (
                <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-paper/90">
                  {bio}
                </p>
              ) : (
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Student contributor publishing study notes and exam walkthroughs on BlackStudy.
                </p>
              )}
              {isOwner ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenEditor("profile")}
                  >
                    <Settings className="size-3.5" aria-hidden />
                    Edit bio &amp; links
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onOpenEditor("account")}
                  >
                    Account &amp; password
                  </Button>
                </div>
              ) : null}
            </div>

            <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <div>
                <p className="label text-muted">Member since</p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-paper">
                  <CalendarDays className="size-4 text-lime" aria-hidden />
                  {formatDate(joinedAt, "long")}
                </p>
              </div>
              {location ? (
                <div>
                  <p className="label text-muted">Location</p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-paper">
                    <MapPin className="size-4 text-lime" aria-hidden />
                    {location}
                  </p>
                </div>
              ) : null}
            </div>

            {topics.length > 0 ? (
              <div className="border-t border-line pt-5">
                <p className="eyebrow mb-3">Subjects covered</p>
                <div className="flex flex-wrap gap-2">
                  {topics.map((topic) => (
                    <Link
                      key={topic.id}
                      href={`/subjects/${topic.slug}`}
                      className="inline-flex items-center gap-2 rounded-sm border border-line bg-ink/60 px-3 py-1.5 text-xs text-paper transition-colors hover:border-lime/50 hover:text-lime"
                    >
                      <BookOpen className="size-3.5 text-lime" aria-hidden />
                      <span>
                        {topic.code} · {topic.name}
                      </span>
                      <span className="label text-muted">({topic.count})</span>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="space-y-5 rounded-lg border border-line bg-forest/40 p-6">
            <div>
              <p className="eyebrow">Publishing totals</p>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="rounded-md border border-line bg-ink/50 p-3">
                  <p className="label text-muted">Articles</p>
                  <p className="mt-1 font-serif text-xl text-paper">{formatCompactCount(publishedCount)}</p>
                </div>
                <div className="rounded-md border border-line bg-ink/50 p-3">
                  <p className="label text-muted">Followers</p>
                  <p className="mt-1 font-serif text-xl text-paper">{formatCompactCount(followerCount)}</p>
                </div>
              </div>
            </div>

            <div className="border-t border-line pt-5">
              <p className="eyebrow mb-3">Links &amp; profiles</p>
              {socialItems.length > 0 ? (
                <ul className="space-y-2">
                  {socialItems.map((item) => (
                    <li key={`${item.label}-${item.href}`}>
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="flex items-center justify-between gap-3 rounded-sm border border-line bg-ink/50 px-3.5 py-2.5 text-sm text-paper transition-colors hover:border-lime/50 hover:text-lime"
                      >
                        <span className="inline-flex min-w-0 items-center gap-2">
                          <Globe className="size-4 shrink-0 text-lime" aria-hidden />
                          <span className="font-medium">{item.label}</span>
                          <span className="label truncate text-muted">{item.host}</span>
                        </span>
                        <ArrowUpRight className="size-4 shrink-0 text-muted" aria-hidden />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No external links added yet.</p>
              )}
            </div>

            <div className="border-t border-line pt-4">
              <Link
                href={isOwner ? "/write" : `/articles?author=${encodeURIComponent(username)}`}
                className={buttonStyles({
                  variant: isOwner ? "primary" : "outline",
                  size: "sm",
                  className: "w-full",
                })}
              >
                {isOwner ? (
                  <>
                    <PenSquare className="size-3.5" aria-hidden />
                    Write another article
                  </>
                ) : (
                  <>Filter @{username} in Articles</>
                )}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
