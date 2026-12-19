"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  Camera,
  CheckCircle2,
  Info,
  Link2,
  PenSquare,
  Settings,
} from "lucide-react";
import type {
  PublicArticle,
  PublicProfileComment,
  PublicProfileReview,
} from "@/db/article-queries";
import type { FriendDiaryPage } from "@/db/diary-friend-queries";
import { FollowButton } from "@/components/profile/follow-button";
import { ProfileEditorDialog } from "@/components/profile/profile-editor-dialog";
import { ProfileAccountSwitcher } from "@/components/profile/profile-account-switcher";
import {
  ProfileTabs,
  type CreatorSocialItem,
  type CreatorTopic,
  type OwnerStudioData,
  type ProfileTabKey,
} from "@/components/profile/profile-tabs";
import { ShareProfileButton } from "@/components/profile/share-profile-button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { YellowVerifiedBadge } from "@/components/ui/yellow-verified-badge";
import { AvatarCycle } from "@/components/ui/avatar-cycle";
import { cn, formatCompactCount, initials } from "@/lib/utils";

export function CreatorProfileShell({
  profileId,
  name,
  username,
  avatarSrc,
  avatarSecondarySrc,
  gender,
  pronouns,
  bio,
  location,
  website,
  createdAt,
  verifiedBadge,
  yellowBadge,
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
  collabArticles = [],
  repostedArticles = [],
  comments = [],
  reviews = [],
  mentions = [],
  friendDiaryPages = [],
  ownerStudio,
  initialTab,
  initialEditSection,
  deletedNotice,
}: {
  profileId: string;
  name: string;
  username: string;
  avatarSrc: string | null;
  avatarSecondarySrc: string | null;
  gender: string | null;
  pronouns: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  createdAt: string;
  verifiedBadge: boolean;
  yellowBadge: boolean;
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
  collabArticles?: PublicArticle[];
  repostedArticles?: PublicArticle[];
  comments?: PublicProfileComment[];
  reviews?: PublicProfileReview[];
  mentions?: PublicProfileComment[];
  friendDiaryPages?: FriendDiaryPage[];
  ownerStudio: OwnerStudioData | null;
  initialTab: ProfileTabKey;
  initialEditSection: "profile" | "account" | null;
  deletedNotice: boolean;
}) {
  const ownerTabs = isOwner && ownerStudio !== null;
  const baseTab: ProfileTabKey =
    (!ownerTabs &&
      (initialTab === "diary" || initialTab === "alerts" || initialTab === "saves")) ||
    (initialTab === "collab" && collabArticles.length === 0) ||
    (initialTab === "mentions" && mentions.length === 0) ||
    (initialTab === "friends" && friendDiaryPages.length === 0)
      ? "articles"
      : initialTab;
  const safeInitialTab: ProfileTabKey = ownerTabs && baseTab === "comments" ? "saves" : baseTab;

  const [activeTab, setActiveTab] = useState<ProfileTabKey>(safeInitialTab);
  const [editorOpen, setEditorOpen] = useState(Boolean(isOwner && initialEditSection));
  const [editorSection, setEditorSection] = useState<"profile" | "account">(
    initialEditSection ?? "profile",
  );
  const [linksExpanded, setLinksExpanded] = useState(false);

  const primaryLink = socialItems[0] ?? null;
  const secondaryLinks = socialItems.slice(1);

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

  const openDiaryTab = () => {
    selectTab("diary");
    if (typeof document !== "undefined") {
      document.getElementById("profile-tabs")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const renderAvatar = (sizeClass: string) => {
    const core = avatarSrc ? (
      <AvatarCycle
        src={avatarSrc}
        secondarySrc={avatarSecondarySrc}
        alt={name}
        className={cn(sizeClass, "rounded-full bg-forest object-cover")}
      />
    ) : (
      <div
        className={cn(
          sizeClass,
          "flex items-center justify-center rounded-full bg-forest font-serif text-3xl text-lime sm:text-5xl",
        )}
      >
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
        <span className="absolute bottom-1 right-1 inline-flex size-7 items-center justify-center rounded-full bg-black/80 text-white opacity-90 transition-opacity group-hover:opacity-100 sm:size-8 sm:opacity-0">
          <Camera className="size-3.5" aria-hidden />
        </span>
      </button>
    );
  };

  const bioAndLinks = (
    <div className="space-y-1 text-sm">
      {bio ? (
        <p className="max-w-lg whitespace-pre-line leading-[1.45] text-paper/90">
          {bio}
        </p>
      ) : null}

      {primaryLink ? (
        <div className="space-y-1.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px]">
            <a
              href={primaryLink.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1 font-medium text-paper hover:underline"
            >
              <Link2 className="size-3.5 shrink-0 text-muted" aria-hidden />
              <span>{website ? primaryLink.host : primaryLink.label}</span>
            </a>
            {secondaryLinks.length > 0 ? (
              <button
                type="button"
                onClick={() => setLinksExpanded((prev) => !prev)}
                className="font-medium text-muted hover:text-paper"
              >
                {linksExpanded ? "hide" : `and ${secondaryLinks.length} more`}
              </button>
            ) : null}
          </div>

          {linksExpanded && secondaryLinks.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {secondaryLinks.map((item) => (
                <a
                  key={`${item.label}-${item.href}`}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1 rounded-md bg-white/8 px-2.5 py-1 text-xs text-paper hover:bg-white/14"
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="size-3 text-muted" aria-hidden />
                </a>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  // Full-width 2-button bar matching Instagram's "Edit profile" | "View archive".
  const renderPrimaryActions = (withIds: boolean) => (
    <div className="grid grid-cols-2 gap-2">
      {!isOwner ? (
        <>
          <div className="grid">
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
          <button
            type="button"
            id={withIds ? "tab-about" : undefined}
            aria-controls="panel-about"
            aria-pressed={activeTab === "about"}
            onClick={() => selectTab("about")}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-[#262626] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#323232]"
          >
            About
          </button>
        </>
      ) : ownerStudio ? (
        <>
          <button
            type="button"
            onClick={() => openEditor("profile")}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-[#262626] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#323232]"
          >
            Edit profile
          </button>
          <button
            type="button"
            id={withIds ? "tab-diary" : undefined}
            aria-controls="panel-diary"
            aria-pressed={activeTab === "diary"}
            onClick={openDiaryTab}
            className={cn(
              "inline-flex h-9 items-center justify-center rounded-lg px-4 text-[13px] font-semibold transition-colors",
              activeTab === "diary"
                ? "bg-white/20 text-white"
                : "bg-[#262626] text-white hover:bg-[#323232]",
            )}
          >
            Open diary
          </button>
        </>
      ) : null}
    </div>
  );

  const renderUtilityIcons = (withIds: boolean) => (
    <div className="flex shrink-0 items-center gap-0.5">
      {isOwner && ownerStudio ? (
        <>
          <Link
            href="/write"
            aria-label="New post"
            title="New post"
            className="inline-flex size-9 items-center justify-center rounded-lg text-paper transition-colors hover:bg-white/10"
          >
            <PenSquare className="size-[18px]" aria-hidden />
          </Link>
          <button
            type="button"
            id={withIds ? "tab-alerts" : undefined}
            aria-label="Notifications"
            aria-controls="panel-alerts"
            aria-pressed={activeTab === "alerts"}
            title="Notifications"
            onClick={() => selectTab("alerts")}
            className={cn(
              "relative inline-flex size-9 items-center justify-center rounded-lg transition-colors hover:bg-white/10",
              activeTab === "alerts" ? "text-paper" : "text-muted hover:text-paper",
            )}
          >
            <Bell className="size-[18px]" aria-hidden />
            {ownerStudio.unreadNotifications > 0 ? (
              <span className="absolute right-2 top-2 size-1.5 rounded-full bg-lime" />
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => openEditor("account")}
            aria-label="Settings"
            title="Settings"
            className="inline-flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-white/10 hover:text-paper"
          >
            <Settings className="size-[18px]" aria-hidden />
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => selectTab("about")}
          aria-label="About"
          title="About"
          className="inline-flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-white/10 hover:text-paper"
        >
          <Info className="size-[18px]" aria-hidden />
        </button>
      )}
      <ShareProfileButton path={`/u/${username}`} label="Share" iconOnly />
    </div>
  );

  return (
    <>
      <section className="px-4 pb-5 pt-4 sm:px-6 md:px-10 md:pb-6 md:pt-8">
        <div className="mx-auto max-w-[935px]">
          {/* Mobile Handle Bar */}
          <div className="flex h-10 items-center justify-between gap-2 md:hidden">
            <div className="flex min-w-0 items-center gap-1.5">
              {isOwner ? (
                <ProfileAccountSwitcher
                  account={{
                    id: profileId,
                    name,
                    username,
                    avatarUrl: avatarSrc,
                    avatarUrlSecondary: avatarSecondarySrc,
                  }}
                />
              ) : (
                <h1 className="truncate font-sans text-lg font-bold tracking-tight text-paper">
                  {username}
                </h1>
              )}
              {verifiedBadge ? (
                <VerifiedBadge size="md" />
              ) : yellowBadge ? (
                <YellowVerifiedBadge size="md" />
              ) : null}
            </div>
            {renderUtilityIcons(false)}
          </div>

          {/* Mobile Instagram Layout */}
          <div className="mt-3 space-y-3 md:hidden">
            <div className="flex items-center gap-5">
              <div className="shrink-0">{renderAvatar("size-20")}</div>
              <div className="grid flex-1 grid-cols-3 text-center">
                <div>
                  <p className="text-[15px] font-bold leading-tight text-paper tabular-nums">
                    {formatCompactCount(publishedCount)}
                  </p>
                  <p className="text-xs text-muted">posts</p>
                </div>
                <div>
                  <p className="text-[15px] font-bold leading-tight text-paper tabular-nums">
                    {formatCompactCount(followerCount)}
                  </p>
                  <p className="text-xs text-muted">followers</p>
                </div>
                <div>
                  <p className="text-[15px] font-bold leading-tight text-paper tabular-nums">
                    {formatCompactCount(followingCount)}
                  </p>
                  <p className="text-xs text-muted">following</p>
                </div>
              </div>
            </div>

            <div className="space-y-0.5">
              <div className="flex items-baseline gap-2">
                <p className="text-sm font-semibold text-paper">{name}</p>
                {pronouns ? <span className="text-xs text-muted">{pronouns}</span> : null}
              </div>
              {bioAndLinks}
            </div>

            {renderPrimaryActions(false)}
          </div>

          {/* Desktop Instagram Layout (matches reference screenshot) */}
          <div className="hidden md:block">
            <div className="mx-auto max-w-[740px] space-y-6">
              <div className="grid grid-cols-[170px_minmax(0,1fr)] items-center gap-10">
                <div className="flex justify-center">
                  {renderAvatar("size-[150px]")}
                </div>

                <div className="min-w-0 space-y-2.5">
                  {/* Line 1: username + tick + quiet utility icons */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      {isOwner ? (
                        <ProfileAccountSwitcher
                          account={{
                            id: profileId,
                            name,
                            username,
                            avatarUrl: avatarSrc,
                            avatarUrlSecondary: avatarSecondarySrc,
                          }}
                        />
                      ) : (
                        <h1 className="truncate font-sans text-xl font-bold tracking-tight text-paper">
                          {username}
                        </h1>
                      )}
                      {verifiedBadge ? (
                        <VerifiedBadge size="md" />
                      ) : yellowBadge ? (
                        <YellowVerifiedBadge size="md" />
                      ) : null}
                    </div>
                    {renderUtilityIcons(true)}
                  </div>

                  {/* Line 2: Display name + pronouns */}
                  <div className="flex items-baseline gap-2">
                    <p className="text-sm font-semibold text-paper">{name}</p>
                    {pronouns ? <span className="text-xs text-muted">{pronouns}</span> : null}
                  </div>

                  {/* Line 3: Inline stats */}
                  <div className="flex items-center gap-6 text-sm">
                    <p className="text-muted">
                      <span className="font-semibold text-paper tabular-nums">
                        {formatCompactCount(publishedCount)}
                      </span>{" "}
                      {publishedCount === 1 ? "post" : "posts"}
                    </p>
                    <p className="text-muted">
                      <span className="font-semibold text-paper tabular-nums">
                        {formatCompactCount(followerCount)}
                      </span>{" "}
                      {followerCount === 1 ? "follower" : "followers"}
                    </p>
                    <p className="text-muted">
                      <span className="font-semibold text-paper tabular-nums">
                        {formatCompactCount(followingCount)}
                      </span>{" "}
                      following
                    </p>
                  </div>

                  {/* Line 4+: Bio + links */}
                  {bioAndLinks}
                </div>
              </div>

              {/* Full-width 2-button bar */}
              {renderPrimaryActions(true)}
            </div>
          </div>
        </div>
      </section>

      <section className="px-0 pb-16 sm:px-6 md:px-10">
        {deletedNotice ? (
          <div className="mx-auto mb-4 flex max-w-[935px] items-center gap-2.5 rounded-lg border border-lime/30 bg-lime/8 px-4 py-2.5 text-sm text-paper">
            <CheckCircle2 className="size-4 shrink-0 text-lime" aria-hidden />
            <span>Article deleted.</span>
          </div>
        ) : null}

        <ProfileTabs
          profileName={name}
          username={username}
          bio={bio}
          location={location}
          joinedAt={createdAt}
          gender={gender}
          isOwner={isOwner}
          viewerId={viewerId}
          topics={topics}
          socialItems={socialItems}
          articles={articles}
          collabArticles={collabArticles}
          repostedArticles={repostedArticles}
          comments={comments}
          reviews={reviews}
          mentions={mentions}
          friendDiaryPages={friendDiaryPages}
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
