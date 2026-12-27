"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  AtSign,
  Bell,
  Bookmark,
  BookOpen,
  CalendarDays,
  Clock,
  Edit3,
  Eye,
  Grid,
  Heart,
  Images,
  LayoutList,
  Lock,
  MapPin,
  MessageSquare,
  PenSquare,
  Repeat2,
  Settings,
  Star,
  Trash2,
  Users,
  type LucideIcon,
} from "lucide-react";
import type {
  PublicArticle,
  PublicProfileComment,
  PublicProfileReview,
} from "@/db/article-queries";
import type { FriendDiaryPage } from "@/db/diary-friend-queries";
import { deleteUserArticle } from "@/lib/actions/articles";
import { markNotificationsRead } from "@/lib/actions/follows";
import { formatIstDateTime } from "@/lib/article-schedule";
import { resolveArticleSkin } from "@/lib/article-theme";
import { parseCoverGalleryJson } from "@/lib/cover-gallery";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { FollowingEmailToggle } from "@/components/profile/follow-button";
import { SavedCollections } from "@/components/profile/saved-collections";
import type { OwnerAccountDetails } from "@/components/profile/profile-editor-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/section";
import { cn, formatCompactCount, formatDate, readingTime } from "@/lib/utils";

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
  | "collab"
  | "reposts"
  | "comments"
  | "saves"
  | "mentions"
  | "friends"
  | "diary"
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
  diaryPageCount: number;
  diaryLocked: boolean;
  diaryBook: { title: string; coverMimeType: string | null; updatedAt: string } | null;
  diaryStreak: {
    currentStreak: number;
    longestStreak: number;
    todayDone: boolean;
    lastSevenDays: { date: string; label: string; done: boolean; isToday: boolean }[];
  };
};

type OwnerArticleFilter = "all" | "published" | "scheduled" | "draft" | "pending" | "rejected";

const STATUS_BADGE_STYLE: Record<string, string> = {
  draft: "bg-black/75 text-white border-white/20",
  pending: "bg-amber-500/25 text-amber-100 border-amber-400/40",
  scheduled: "bg-lime/20 text-lime border-lime/40",
  rejected: "bg-red-500/25 text-red-100 border-red-400/40",
};

/**
 * Pure Instagram-style post tile. Live cover photos stay completely clean
 * (no text or icon clutter); hover on desktop reveals stats and quick edit.
 */
function InstagramPostTile({
  article,
  isOwner = false,
  showStatus = false,
}: {
  article: PublicArticle;
  isOwner?: boolean;
  showStatus?: boolean;
}) {
  const covers = parseCoverGalleryJson(
    article.coverGalleryJson,
    article.coverImageUrl,
    article.coverImageCredit,
  );
  const primary = covers[0] ?? null;
  const coverSrc = primary ? optimizeImageUrl(primary.url, { width: 640 }) : null;
  const skin = resolveArticleSkin({
    theme: article.theme,
    accent: article.accent,
    themeHex: article.themeHex,
    accentHex: article.accentHex,
    coverColor: article.coverColor,
    coverImageUrl: article.coverImageUrl,
    seed: article.slug,
  });

  const nonLive = article.status !== "published";
  const href =
    isOwner && (article.status === "draft" || article.status === "rejected")
      ? `/write?edit=${article.id}`
      : `/articles/${article.slug}`;

  return (
    <div className="group relative aspect-[4/5] overflow-hidden bg-[#141618] sm:rounded-[2px]">
      <Link
        href={href}
        aria-label={article.title}
        className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
      >
        {coverSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverSrc}
            alt={article.title}
            loading="lazy"
            style={
              primary
                ? { objectPosition: `${primary.focusX}% ${primary.focusY}%` }
                : undefined
            }
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className="flex h-full w-full flex-col justify-between p-3 sm:p-4"
            style={{ backgroundColor: skin.background }}
          >
            <span
              className="font-mono text-[9px] uppercase tracking-[0.12em] sm:text-[10px]"
              style={{ color: skin.accentColor }}
            >
              {article.subject?.code ?? "Guide"}
            </span>
            <p className="line-clamp-4 font-serif text-xs leading-snug text-paper sm:text-base lg:text-lg">
              {article.title}
            </p>
            <span className="truncate text-[10px] text-paper/55">
              @{article.author.username}
            </span>
          </div>
        )}

        {/* Minimal Instagram hover stats */}
        <div className="pointer-events-none absolute inset-0 hidden items-center justify-center gap-5 bg-black/55 text-xs font-semibold text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 sm:flex">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Clock className="size-4" aria-hidden />
            {readingTime(article.content)}m
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <MessageSquare className="size-4 fill-white" aria-hidden />
            {formatCompactCount(article.commentCount)}
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Repeat2 className="size-4" aria-hidden />
            {formatCompactCount(article.repostCount)}
          </span>
        </div>
      </Link>

      {showStatus && nonLive ? (
        <span
          className={cn(
            "pointer-events-none absolute left-1.5 top-1.5 rounded border px-1.5 py-0.5 font-mono text-[9px] font-medium capitalize sm:left-2 sm:top-2 sm:text-[10px]",
            STATUS_BADGE_STYLE[article.status] ?? STATUS_BADGE_STYLE.draft,
          )}
        >
          {article.status}
        </span>
      ) : null}

      {covers.length > 1 ? (
        <span
          aria-hidden
          className="pointer-events-none absolute right-2 top-2 text-white drop-shadow"
        >
          <Images className="size-4" />
        </span>
      ) : null}

      {isOwner ? (
        <Link
          href={`/write?edit=${article.id}`}
          aria-label={`Edit ${article.title}`}
          title="Edit"
          className={cn(
            "absolute bottom-2 right-2 inline-flex size-7 items-center justify-center rounded-full bg-black/75 text-white transition-opacity hover:bg-lime hover:text-ink",
            nonLive ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
          )}
        >
          <Edit3 className="size-3.5" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

function OwnerArticleManager({ ownerStudio }: { ownerStudio: OwnerStudioData }) {
  const [filter, setFilter] = useState<OwnerArticleFilter>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const hasNonLive =
    ownerStudio.counts.draft > 0 ||
    ownerStudio.counts.pending > 0 ||
    ownerStudio.counts.scheduled > 0 ||
    ownerStudio.counts.rejected > 0;

  const filtered =
    filter === "all"
      ? ownerStudio.allArticles
      : ownerStudio.allArticles.filter((article) => article.status === filter);

  const filterOptions: { key: OwnerArticleFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: ownerStudio.counts.all },
    { key: "published", label: "Live", count: ownerStudio.counts.published },
    ...(ownerStudio.counts.draft > 0
      ? [{ key: "draft" as const, label: "Drafts", count: ownerStudio.counts.draft }]
      : []),
    ...(ownerStudio.counts.pending > 0
      ? [{ key: "pending" as const, label: "Pending", count: ownerStudio.counts.pending }]
      : []),
    ...(ownerStudio.counts.scheduled > 0
      ? [{ key: "scheduled" as const, label: "Scheduled", count: ownerStudio.counts.scheduled }]
      : []),
    ...(ownerStudio.counts.rejected > 0
      ? [{ key: "rejected" as const, label: "Rejected", count: ownerStudio.counts.rejected }]
      : []),
  ];

  return (
    <div className="space-y-3">
      {/* Only show filter/view bar when there are non-live posts */}
      {hasNonLive || viewMode === "list" ? (
        <div className="flex items-center justify-between gap-2 px-3 sm:px-0">
          <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {filterOptions.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  filter === item.key
                    ? "bg-white text-black"
                    : "bg-[#262626] text-muted hover:text-white",
                )}
              >
                {item.label} <span className="opacity-70 tabular-nums">{item.count}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setViewMode((m) => (m === "grid" ? "list" : "grid"))}
            aria-label={viewMode === "grid" ? "Switch to list view" : "Switch to grid view"}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-[#262626] text-muted hover:text-white"
          >
            {viewMode === "grid" ? (
              <LayoutList className="size-4" aria-hidden />
            ) : (
              <Grid className="size-4" aria-hidden />
            )}
          </button>
        </div>
      ) : null}

      {filtered.length > 0 ? (
        viewMode === "grid" ? (
          <div className="grid grid-cols-3 gap-1">
            {filtered.map((article) => (
              <InstagramPostTile key={article.id} article={article} isOwner showStatus />
            ))}
          </div>
        ) : (
          <ul className="mx-3 divide-y divide-line overflow-hidden rounded-lg border border-line bg-[#141618] sm:mx-0">
            {filtered.map((article) => (
              <li
                key={article.id}
                className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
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
                    <span className="text-[11px] text-muted">{formatDate(article.updatedAt)}</span>
                    {article.scheduledFor &&
                    (article.status === "scheduled" || article.status === "pending") ? (
                      <span className="text-[11px] text-lime">
                        {formatIstDateTime(article.scheduledFor)}
                      </span>
                    ) : null}
                  </div>
                  <Link
                    href={`/articles/${article.slug}`}
                    className="block truncate font-serif text-base text-paper hover:text-lime"
                  >
                    {article.title}
                  </Link>
                  {article.status === "rejected" && article.rejectionReason ? (
                    <p className="text-xs text-[#f0c5ba]">{article.rejectionReason}</p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <Link
                    href={`/articles/${article.slug}`}
                    aria-label={`View ${article.title}`}
                    className="inline-flex size-8 items-center justify-center rounded-md bg-[#262626] text-muted hover:text-white"
                  >
                    <Eye className="size-3.5" aria-hidden />
                  </Link>
                  <Link
                    href={`/write?edit=${article.id}`}
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-[#262626] px-2.5 text-xs font-medium text-white hover:bg-[#323232]"
                  >
                    <Edit3 className="size-3" aria-hidden />
                    Edit
                  </Link>
                  <form action={deleteUserArticle}>
                    <input type="hidden" name="id" value={article.id} />
                    <button
                      type="submit"
                      aria-label={`Delete ${article.title}`}
                      className="inline-flex size-8 items-center justify-center rounded-md bg-[#262626] text-muted hover:text-[#f0c5ba]"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : (
        <div className="px-4 py-12 text-center">
          <p className="text-base font-semibold text-paper">Share your first article</p>
          <p className="mt-1 text-xs text-muted">
            Posts you publish appear in your grid.
          </p>
          <Link
            href="/write"
            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#262626] px-4 text-xs font-semibold text-white hover:bg-[#323232]"
          >
            <PenSquare className="size-3.5" aria-hidden />
            New post
          </Link>
        </div>
      )}
    </div>
  );
}

export function ProfileTabs({
  profileName,
  bio,
  location,
  joinedAt,
  gender,
  isOwner,
  topics,
  socialItems,
  articles,
  collabArticles = [],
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
  gender?: string | null;
  isOwner: boolean;
  viewerId?: string | null;
  topics: CreatorTopic[];
  socialItems: CreatorSocialItem[];
  articles: PublicArticle[];
  collabArticles?: PublicArticle[];
  repostedArticles?: PublicArticle[];
  comments?: PublicProfileComment[];
  reviews?: PublicProfileReview[];
  mentions?: PublicProfileComment[];
  friendDiaryPages?: FriendDiaryPage[];
  ownerStudio: OwnerStudioData | null;
  activeTab: ProfileTabKey;
  onTabChange: (tab: ProfileTabKey) => void;
  onOpenEditor: (section: "profile" | "account") => void;
}) {
  const [selectedSeries, setSelectedSeries] = useState<string>("all");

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

  type TabDef = {
    key: ProfileTabKey;
    icon: LucideIcon;
    label: string;
  };

  // Pure Instagram icon-only tab strip with bottom active indicator.
  const tabs: TabDef[] = [{ key: "articles", icon: Grid, label: "Posts" }];

  if (collabArticles.length > 0) {
    tabs.push({ key: "collab", icon: Users, label: "Collab" });
  }

  if (isOwner && ownerStudio) {
    tabs.push({ key: "saves", icon: Bookmark, label: "Saved" });
  }

  tabs.push({ key: "reposts", icon: Repeat2, label: "Reposts" });

  if (!isOwner) {
    tabs.push({ key: "comments", icon: MessageSquare, label: "Activity" });
  }

  if (mentions.length > 0) {
    tabs.push({ key: "mentions", icon: AtSign, label: "Tagged" });
  }

  return (
    <div id="profile-tabs" className="mx-auto max-w-[935px]">
      {/* Icon-only tab row with crisp bottom white underline */}
      <div
        role="tablist"
        aria-label="Profile sections"
        className="flex items-center justify-center border-b border-white/10"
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
              aria-label={tab.label}
              title={tab.label}
              onClick={() => onTabChange(tab.key)}
              className={cn(
                "flex h-12 flex-1 items-center justify-center border-b-2 transition-colors sm:max-w-[140px]",
                selected
                  ? "border-paper text-paper"
                  : "border-transparent text-muted/75 hover:text-paper",
              )}
            >
              <tab.icon
                className={cn("size-[22px]", selected && tab.key === "saves" ? "fill-paper" : "")}
                strokeWidth={selected ? 2 : 1.6}
                aria-hidden
              />
            </button>
          );
        })}
      </div>

      {/* Posts Grid */}
      <div
        id="panel-articles"
        role="tabpanel"
        aria-labelledby="tab-articles"
        hidden={activeTab !== "articles"}
        className="pt-2 sm:pt-3"
      >
        {isOwner && ownerStudio ? (
          <OwnerArticleManager ownerStudio={ownerStudio} />
        ) : (
          <div className="space-y-3">
            {seriesList.length > 0 ? (
              <div className="flex items-center gap-1.5 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:px-0">
                <button
                  type="button"
                  onClick={() => setSelectedSeries("all")}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                    selectedSeries === "all"
                      ? "bg-white text-black"
                      : "bg-[#262626] text-muted hover:text-white",
                  )}
                >
                  All
                </button>
                {seriesList.map((series) => (
                  <button
                    key={series.slug}
                    type="button"
                    onClick={() => setSelectedSeries(series.slug)}
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      selectedSeries === series.slug
                        ? "bg-white text-black"
                        : "bg-[#262626] text-muted hover:text-white",
                    )}
                  >
                    {series.title}
                  </button>
                ))}
              </div>
            ) : null}

            {visibleArticles.length > 0 ? (
              <div className="grid grid-cols-3 gap-1">
                {visibleArticles.map((article) => (
                  <InstagramPostTile key={article.id} article={article} />
                ))}
              </div>
            ) : (
              <div className="px-4 py-12 text-center">
                <p className="text-sm font-semibold text-paper">No posts yet</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Saved Collections (Exact Instagram Saved UI) */}
      {isOwner ? (
        <div
          id="panel-saves"
          role="tabpanel"
          aria-labelledby="tab-saves"
          hidden={activeTab !== "saves"}
          className="px-3 pt-4 sm:px-0"
        >
          <SavedCollections />
        </div>
      ) : null}

      {/* Collab Grid */}
      {collabArticles.length > 0 ? (
        <div
          id="panel-collab"
          role="tabpanel"
          aria-labelledby="tab-collab"
          hidden={activeTab !== "collab"}
          className="pt-2 sm:pt-3"
        >
          <div className="grid grid-cols-3 gap-1">
            {collabArticles.map((article) => (
              <InstagramPostTile key={article.id} article={article} />
            ))}
          </div>
        </div>
      ) : null}

      {/* Reposts Grid */}
      <div
        id="panel-reposts"
        role="tabpanel"
        aria-labelledby="tab-reposts"
        hidden={activeTab !== "reposts"}
        className="pt-2 sm:pt-3"
      >
        {repostedArticles.length > 0 ? (
          <div className="grid grid-cols-3 gap-1">
            {repostedArticles.map((article) => (
              <InstagramPostTile key={article.id} article={article} />
            ))}
          </div>
        ) : (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-semibold text-paper">No reposts yet</p>
          </div>
        )}
      </div>

      {/* Owner-only Private Diary (cover-only) */}
      {isOwner && ownerStudio ? (
        <div
          id="panel-diary"
          role="tabpanel"
          aria-labelledby="tab-diary"
          hidden={activeTab !== "diary"}
          className="px-4 pt-6"
        >
          {!ownerStudio.account.hasPassword ? (
            <EmptyState
              title="Set a password to unlock your diary"
              description="Add a password so this account can keep private pages."
              action={
                <Link href="/start?next=/diary" className={buttonStyles({ variant: "primary" })}>
                  Set a password
                </Link>
              }
            />
          ) : (
            <div className="mx-auto max-w-sm space-y-3">
              <section
                aria-label="Your diary book"
                className="overflow-hidden rounded-2xl border border-line bg-card"
              >
                <div className="relative flex min-h-72 flex-col justify-between overflow-hidden bg-forest p-6">
                  {ownerStudio.diaryBook?.coverMimeType ? (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-cover bg-center opacity-60"
                      style={{
                        backgroundImage: `url(/api/diary/cover?v=${encodeURIComponent(ownerStudio.diaryBook.updatedAt)})`,
                      }}
                    />
                  ) : null}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/50"
                  />
                  <div className="relative flex items-center justify-between text-lime">
                    <BookOpen className="size-5" aria-hidden />
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em]">
                      Private diary
                    </span>
                  </div>
                  <div className="relative">
                    <h2 className="font-serif text-3xl text-paper">
                      {ownerStudio.diaryBook?.title || "My Diary"}
                    </h2>
                    <p className="mt-1.5 text-xs text-paper/75">
                      {ownerStudio.diaryLocked
                        ? "Locked · Unlock with PIN, password, face or fingerprint"
                        : "Open your diary to read, write, rename or change the cover."}
                    </p>
                    <div className="mt-4">
                      <Link
                        href="/diary"
                        className={buttonStyles({ variant: "primary", size: "sm" })}
                      >
                        Open diary
                      </Link>
                    </div>
                  </div>
                </div>
              </section>

              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href={ownerStudio.account.verifiedBadge ? "/diary" : "/subscription"}
                  className="group flex flex-col gap-1.5 rounded-xl border border-line bg-[#141618] p-3.5 transition-colors hover:border-paper/30"
                >
                  <div className="flex items-center justify-between">
                    <Users className="size-4 text-lime" aria-hidden />
                    {!ownerStudio.account.verifiedBadge ? (
                      <Lock className="size-3.5 text-muted" aria-hidden />
                    ) : null}
                  </div>
                  <p className="text-sm font-semibold text-paper">Collab diary</p>
                  <p className="text-[11px] leading-snug text-muted">
                    {ownerStudio.account.verifiedBadge
                      ? "Group diary with Blue & Yellow members"
                      : "Verified plan required"}
                  </p>
                </Link>

                <Link
                  href={ownerStudio.account.verifiedBadge ? "/diary" : "/subscription"}
                  className="group flex flex-col gap-1.5 rounded-xl border border-line bg-[#141618] p-3.5 transition-colors hover:border-paper/30"
                >
                  <div className="flex items-center justify-between">
                    <Heart className="size-4 text-lime" aria-hidden />
                    {!ownerStudio.account.verifiedBadge ? (
                      <Lock className="size-3.5 text-muted" aria-hidden />
                    ) : null}
                  </div>
                  <p className="text-sm font-semibold text-paper">Partner diary</p>
                  <p className="text-[11px] leading-snug text-muted">
                    {ownerStudio.account.verifiedBadge
                      ? "Private 1-on-1 diary with anyone"
                      : "Verified plan required"}
                  </p>
                </Link>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Owner-only Notifications & Following */}
      {isOwner && ownerStudio ? (
        <div
          id="panel-alerts"
          role="tabpanel"
          aria-labelledby="tab-alerts"
          hidden={activeTab !== "alerts"}
          className="space-y-6 px-4 pt-5 sm:px-0"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-paper">Notifications</h2>
              {ownerStudio.unreadNotifications > 0 ? (
                <form action={markNotificationsRead}>
                  <Button type="submit" variant="outline" size="sm">
                    Mark all read
                  </Button>
                </form>
              ) : null}
            </div>

            {ownerStudio.notifications.length > 0 ? (
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-[#141618]">
                {ownerStudio.notifications.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.readAt ? <Badge tone="lime">New</Badge> : null}
                        <span className="text-[11px] text-muted">
                          {formatDate(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-muted">{item.message}</p>
                      <Link
                        href={`/articles/${item.articleSlug}`}
                        className="inline-block font-serif text-base text-paper hover:text-lime"
                      >
                        {item.title}
                      </Link>
                    </div>
                    <Link
                      href={`/articles/${item.articleSlug}`}
                      className={buttonStyles({ variant: "outline", size: "sm" })}
                    >
                      Read
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="All caught up"
                description="Follow creators to get notified when they post."
                action={
                  <Link href="/articles" className={buttonStyles({ variant: "outline", size: "sm" })}>
                    <Bell className="size-3.5" aria-hidden />
                    Browse creators
                  </Link>
                }
              />
            )}
          </div>

          <div className="space-y-3 border-t border-line pt-5">
            <h2 className="text-sm font-semibold text-paper">
              Following ({ownerStudio.followingCreators.length})
            </h2>
            {ownerStudio.followingCreators.length > 0 ? (
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-[#141618]">
                {ownerStudio.followingCreators.map((creator) => (
                  <li
                    key={creator.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/u/${creator.username}`}
                        className="text-sm font-semibold text-paper hover:text-lime"
                      >
                        {creator.name}
                      </Link>
                      <p className="text-xs text-muted">@{creator.username}</p>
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
              <p className="text-xs text-muted">Not following anyone yet.</p>
            )}
          </div>
        </div>
      ) : null}

      {/* Mentions */}
      {mentions.length > 0 ? (
        <div
          id="panel-mentions"
          role="tabpanel"
          aria-labelledby="tab-mentions"
          hidden={activeTab !== "mentions"}
          className="px-4 pt-5 sm:px-0"
        >
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-[#141618]">
            {mentions.map((mention) => (
              <li key={mention.id} className="space-y-1.5 p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span className="truncate">{mention.targetTitle ?? "Comment"}</span>
                  <span className="shrink-0">{formatDate(mention.createdAt)}</span>
                </div>
                <p className="text-sm leading-relaxed text-paper/90">{mention.body}</p>
                {mention.targetUrl ? (
                  <Link
                    href={mention.targetUrl}
                    className="inline-flex items-center gap-1 text-xs font-medium text-lime hover:underline"
                  >
                    Open
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Visitor Activity */}
      <div
        id="panel-comments"
        role="tabpanel"
        aria-labelledby="tab-comments"
        hidden={activeTab !== "comments"}
        className="space-y-4 px-4 pt-5 sm:px-0"
      >
        {comments.length > 0 || reviews.length > 0 ? (
          <>
            {comments.length > 0 ? (
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-[#141618]">
                {comments.map((comment) => (
                  <li key={comment.id} className="space-y-1.5 p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="truncate">{comment.targetTitle ?? "Comment"}</span>
                      <span className="shrink-0">{formatDate(comment.createdAt)}</span>
                    </div>
                    <p className="text-sm leading-relaxed text-paper/90">{comment.body}</p>
                    {comment.targetUrl ? (
                      <Link
                        href={comment.targetUrl}
                        className="inline-flex items-center gap-1 text-xs font-medium text-lime hover:underline"
                      >
                        Open
                        <ArrowUpRight className="size-3.5" aria-hidden />
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}

            {reviews.length > 0 ? (
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-[#141618]">
                {reviews.map((review) => (
                  <li key={review.id} className="space-y-1.5 p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="inline-flex items-center gap-1.5 text-lime">
                        <Star className="size-3.5 fill-lime" aria-hidden />
                        {review.rating}/5
                      </span>
                      <span>{formatDate(review.createdAt)}</span>
                    </div>
                    <p className="text-sm leading-relaxed text-paper/90">{review.body}</p>
                    {review.resourceSlug ? (
                      <Link
                        href={`/library/${review.resourceSlug}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-lime hover:underline"
                      >
                        {review.resourceTitle ?? "Resource"}
                        <ArrowUpRight className="size-3.5" aria-hidden />
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-semibold text-paper">No activity yet</p>
          </div>
        )}
      </div>

      {/* About Tab */}
      <div
        id="panel-about"
        role="tabpanel"
        aria-labelledby="tab-about"
        hidden={activeTab !== "about"}
        className="px-4 pt-5 sm:px-0"
      >
        <div className="grid gap-4 md:grid-cols-[1.3fr_1fr]">
          <div className="space-y-4 rounded-xl border border-line bg-[#141618] p-5">
            <h2 className="text-sm font-semibold text-paper">About {profileName}</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-paper/85">
              {bio || "Contributor on BlackStudy."}
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line/70 pt-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5 text-paper/85">
                <CalendarDays className="size-3.5 text-lime" aria-hidden />
                Joined {formatDate(joinedAt, "long")}
              </span>
              {location ? (
                <span className="inline-flex items-center gap-1.5 text-paper/85">
                  <MapPin className="size-3.5 text-lime" aria-hidden />
                  {location}
                </span>
              ) : null}
              {gender ? <span>{gender}</span> : null}
            </div>
            {topics.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 border-t border-line/70 pt-3">
                {topics.map((topic) => (
                  <Link
                    key={topic.id}
                    href={`/subjects/${topic.slug}`}
                    className="rounded-full bg-[#262626] px-3 py-1 text-xs text-paper hover:text-lime"
                  >
                    {topic.code} · {topic.name}
                  </Link>
                ))}
              </div>
            ) : null}
            {isOwner ? (
              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="button" variant="outline" size="sm" onClick={() => onOpenEditor("profile")}>
                  <Settings className="size-3.5" aria-hidden />
                  Edit profile
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => onOpenEditor("account")}>
                  Account &amp; password
                </Button>
              </div>
            ) : null}
          </div>

          <div className="space-y-3 rounded-xl border border-line bg-[#141618] p-5">
            <h2 className="text-sm font-semibold text-paper">Links</h2>
            {socialItems.length > 0 ? (
              <ul className="space-y-2">
                {socialItems.map((item) => (
                  <li key={`${item.label}-${item.href}`}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#202327] px-3 py-2 text-sm text-paper hover:text-lime"
                    >
                      <span className="truncate font-medium">{item.label}</span>
                      <ArrowUpRight className="size-3.5 shrink-0 text-muted" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">No links added.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
