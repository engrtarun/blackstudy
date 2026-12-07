"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  AtSign,
  Bell,
  Camera,
  CheckCircle2,
  Link2,
  MapPin,
  Settings,
} from "lucide-react";
import type {
  PublicArticle,
  PublicProfileComment,
  PublicProfileReview,
} from "@/db/article-queries";
import { FollowButton } from "@/components/profile/follow-button";
import { ProfileEditorDialog } from "@/components/profile/profile-editor-dialog";
import {
  ProfileTabs,
  type CreatorSocialItem,
  type CreatorTopic,
  type OwnerStudioData,
  type ProfileTabKey,
} from "@/components/profile/profile-tabs";
import { ShareProfileButton } from "@/components/profile/share-profile-button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { cn, formatCompactCount, formatDate, initials } from "@/lib/utils";

export function CreatorProfileShell({
  profileId,
  name,
  username,
  avatarSrc,
  bio,
  location,
  website,
  createdAt,
  verifiedBadge,
  publishedCount,
  followerCount,
  followingCount,
  viewerFollowing,
  viewerSignedIn,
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
  initialTab,
  initialEditSection,
  deletedNotice,
}: {
  profileId: string;
  name: string;
  username: string;
  avatarSrc: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  createdAt: string;
  verifiedBadge: boolean;
  publishedCount: number;
  followerCount: number;
  followingCount: number;
  viewerFollowing: boolean;
  viewerSignedIn: boolean;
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
  initialTab: ProfileTabKey;
  initialEditSection: "profile" | "account" | null;
  deletedNotice: boolean;
}) {
  // Owner-only tabs (Saves/Archive/Alerts) need studio data — the exact gate
  // the tab registry uses, so the initial tab can never point at a button
  // that does not exist.
  const ownerTabs = isOwner && ownerStudio !== null;
  const baseTab: ProfileTabKey =
    (!ownerTabs &&
      (initialTab === "archive" || initialTab === "alerts" || initialTab === "saves")) ||
    (initialTab === "mentions" && mentions.length === 0)
      ? "articles"
      : initialTab;
  // Owner sees Saves where visitors see Comments (Instagram's private
  // Saved-tab logic), so an old ?tab=comments URL lands on Saves instead.
  const safeInitialTab: ProfileTabKey = ownerTabs && baseTab === "comments" ? "saves" : baseTab;

  const [activeTab, setActiveTab] = useState<ProfileTabKey>(safeInitialTab);
  const [editorOpen, setEditorOpen] = useState(Boolean(isOwner && initialEditSection));
  const [editorSection, setEditorSection] = useState<"profile" | "account">(
    initialEditSection ?? "profile",
  );
  const [linksExpanded, setLinksExpanded] = useState(false);

  const primaryLink = socialItems[0] ?? null;
  const secondaryLinks = socialItems.slice(1);
  const handleLink =
    socialItems.find((item) => item.label === "Instagram" || item.label === "X") ?? null;

  const selectTab = (next: ProfileTabKey) => {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "articles") url.searchParams.delete("tab");
      else url.searchParams.set("tab", next);
      url.searchParams.delete("edit");
      url.searchParams.delete("deleted");
      window.history.replaceState(null, "", url.pathname + url.search);
    }
  };

  const openEditor = (section: "profile" | "account") => {
    if (!isOwner || !ownerStudio) return;
    setEditorSection(section);
    setEditorOpen(true);
  };

  const openArchiveTab = () => {
    selectTab("archive");
    if (typeof document !== "undefined") {
      document.getElementById("profile-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const renderAvatar = () => {
    const core = avatarSrc ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarSrc}
        alt={name}
        referrerPolicy="no-referrer"
        className="size-20 rounded-full border-2 border-line bg-forest object-cover sm:size-32 md:size-36"
      />
    ) : (
      <div className="flex size-20 items-center justify-center rounded-full border-2 border-line bg-forest font-serif text-3xl text-lime sm:size-32 sm:text-4xl md:size-36">
        {initials(name)}
      </div>
    );

    if (!isOwner) return core;

    return (
      <button
        type="button"
        onClick={() => openEditor("profile")}
        aria-label="Update profile picture"
        className="group relative block rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
      >
        {core}
        <span className="absolute bottom-1 right-1 inline-flex size-8 items-center justify-center rounded-full border border-line bg-ink/90 text-paper shadow-md transition-colors group-hover:border-lime group-hover:text-lime sm:size-9">
          <Camera className="size-4" aria-hidden />
        </span>
      </button>
    );
  };

  return (
    <>
      <section className="px-5 pb-5 pt-4 md:px-10 md:pt-8">
        <div className="mx-auto max-w-4xl">
          {/* Row 1 — Instagram-style handle bar */}
          <div className="flex h-11 items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="truncate font-sans text-base font-bold tracking-tight text-paper sm:text-lg">
                {username}
              </h1>
              {verifiedBadge ? <VerifiedBadge size="md" /> : null}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {isOwner && ownerStudio ? (
                <>
                  <button
                    type="button"
                    onClick={() => selectTab("alerts")}
                    aria-label="Open drop alerts"
                    className={cn(
                      "relative inline-flex size-10 items-center justify-center rounded-sm border transition-colors",
                      activeTab === "alerts"
                        ? "border-lime/50 bg-lime/10 text-lime"
                        : "border-line bg-forest/60 text-muted hover:text-paper",
                    )}
                  >
                    <Bell className="size-4" aria-hidden />
                    {(ownerStudio?.unreadNotifications ?? 0) > 0 ? (
                      <span className="absolute right-1 top-1 inline-flex size-4 items-center justify-center rounded-full bg-lime font-mono text-[0.65rem] font-semibold text-ink">
                        {ownerStudio!.unreadNotifications}
                      </span>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditor("account")}
                    aria-label="Account and password settings"
                    title="Account & password"
                    className="inline-flex size-10 items-center justify-center rounded-sm border border-line bg-forest/60 text-muted transition-colors hover:border-paper/40 hover:text-paper"
                  >
                    <Settings className="size-4" aria-hidden />
                  </button>
                </>
              ) : null}
              <ShareProfileButton path={`/u/${username}`} label="Share" iconOnly />
            </div>
          </div>

          {/* Row 2 — avatar left, three stat columns right (Instagram) */}
          <div className="mt-2 flex items-center gap-4 sm:gap-8">
            <div className="shrink-0">{renderAvatar()}</div>

            <div className="flex min-w-0 flex-1 items-center justify-between gap-2 sm:justify-start sm:gap-14">
              <div className="flex flex-col items-center gap-1">
                <span className="text-base font-semibold leading-none text-paper tabular-nums">
                  {formatCompactCount(publishedCount)}
                </span>
                <span className="label text-muted">
                  {publishedCount === 1 ? "article" : "articles"}
                </span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <span className="text-base font-semibold leading-none text-paper tabular-nums">
                  {formatCompactCount(followerCount)}
                </span>
                <span className="label text-muted">
                  {followerCount === 1 ? "follower" : "followers"}
                </span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <span className="text-base font-semibold leading-none text-paper tabular-nums">
                  {formatCompactCount(followingCount)}
                </span>
                <span className="label text-muted">following</span>
              </div>
            </div>
          </div>

          {/* Rows 3–5 — name + location, bio, link (Instagram order) */}
          <div className="mt-3 space-y-2 sm:max-w-xl">
            {/* Name + location (Instagram: name, then category line) */}
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-paper">{name}</p>
              {location ? (
                <p className="flex items-center gap-1 text-xs text-muted">
                  <MapPin className="size-3 text-lime" aria-hidden />
                  {location}
                </p>
              ) : null}
            </div>

            {/* Bio */}
            {bio ? (
              <p className="whitespace-pre-line text-sm leading-relaxed text-paper/90">
                {bio}
              </p>
            ) : null}

            {/* Link + joined */}
            {primaryLink || handleLink ? (
              <div className="space-y-1.5 text-sm">
                {primaryLink ? (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <a
                      href={primaryLink.href}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex items-center gap-1.5 font-medium text-lime hover:underline"
                    >
                      <Link2 className="size-3.5 shrink-0" aria-hidden />
                      <span>{website ? primaryLink.host : primaryLink.label}</span>
                    </a>
                    {secondaryLinks.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setLinksExpanded((prev) => !prev)}
                        className="text-xs font-medium text-paper/80 hover:text-lime"
                      >
                        {linksExpanded ? "hide links" : `and ${secondaryLinks.length} more`}
                      </button>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-3 text-xs text-paper/85">
                  <span className="inline-flex items-center gap-1">
                    <AtSign className="size-3.5 text-muted" aria-hidden />
                    <span>{username}</span>
                  </span>
                  <span className="label text-muted">Joined {formatDate(createdAt)}</span>
                </div>

                {linksExpanded && secondaryLinks.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1.5">
                    {secondaryLinks.map((item) => (
                      <a
                        key={`${item.label}-${item.href}`}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-forest/70 px-3 py-1 text-xs text-paper transition-colors hover:border-lime/50 hover:text-lime"
                      >
                        <span>{item.label}</span>
                        <span className="label text-muted">{item.host}</span>
                        <ArrowUpRight className="size-3" aria-hidden />
                      </a>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="label text-muted">Joined {formatDate(createdAt)}</p>
            )}
          </div>

          {/* Row 6 — full-width action buttons (Instagram order) */}
          <div className="mt-4 flex gap-2 sm:gap-3">
            {!isOwner ? (
              <div className="grid flex-1">
                <FollowButton
                  targetUserId={profileId}
                  targetUsername={username}
                  initialFollowing={viewerFollowing}
                  initialFollowerCount={followerCount}
                  viewerSignedIn={viewerSignedIn}
                  showCount={false}
                  size="md"
                />
              </div>
            ) : ownerStudio ? (
              <>
                <button
                  type="button"
                  onClick={() => openEditor("profile")}
                  className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg border border-line bg-card/85 px-2 text-sm font-semibold text-paper transition-colors hover:border-paper/30 hover:bg-card"
                >
                  Edit profile
                </button>
                <button
                  type="button"
                  onClick={openArchiveTab}
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-card/85 px-2 text-sm font-semibold text-paper transition-colors hover:border-paper/30 hover:bg-card"
                >
                  <span>Archive</span>
                  {ownerStudio.counts.draft + ownerStudio.counts.pending > 0 ? (
                    <span className="rounded-full bg-forest px-1.5 py-0.5 font-mono text-[0.6875rem] text-lime">
                      {ownerStudio.counts.draft + ownerStudio.counts.pending}
                    </span>
                  ) : null}
                </button>
              </>
            ) : null}
          </div>

          {/* Row 7 — story-style topic highlights (Instagram highlights) */}
          {topics.length > 0 ? (
            <nav aria-label="Topics" className="mt-5 flex gap-4 overflow-x-auto pb-1">
              {topics.map((topic) => (
                <Link
                  key={topic.id}
                  href={`/subjects/${topic.slug}`}
                  className="group flex w-16 shrink-0 flex-col items-center gap-1.5"
                >
                  <span className="flex size-16 items-center justify-center rounded-full border border-line bg-forest transition-colors group-hover:border-lime">
                    <span className="block w-full truncate px-2 text-center font-mono text-xs text-paper transition-colors group-hover:text-lime">
                      {topic.code}
                    </span>
                  </span>
                  <span className="w-full truncate text-center text-xs text-muted transition-colors group-hover:text-paper">
                    {topic.name}
                  </span>
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
      </section>

      <section className="px-5 pb-14 pt-2 md:px-10">
        {deletedNotice ? (
          <div className="mx-auto mb-5 flex max-w-4xl gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
            <span>Article deleted.</span>
          </div>
        ) : null}

        <ProfileTabs
          profileName={name}
          username={username}
          bio={bio}
          location={location}
          joinedAt={createdAt}
          publishedCount={publishedCount}
          followerCount={followerCount}
          isOwner={isOwner}
          viewerId={viewerId}
          topics={topics}
          socialItems={socialItems}
          articles={articles}
          repostedArticles={repostedArticles}
          comments={comments}
          reviews={reviews}
          mentions={mentions}
          ownerStudio={ownerStudio}
          activeTab={activeTab}
          onTabChange={selectTab}
          onOpenEditor={openEditor}
        />
      </section>

      {isOwner && ownerStudio ? (
        <ProfileEditorDialog
          open={editorOpen}
          activeSection={editorSection}
          onSectionChange={setEditorSection}
          onClose={() => setEditorOpen(false)}
          account={ownerStudio.account}
        />
      ) : null}
    </>
  );
}
