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
  PenSquare,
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
  ownerStudio: OwnerStudioData | null;
  initialTab: ProfileTabKey;
  initialEditSection: "profile" | "account" | null;
  deletedNotice: boolean;
}) {
  const safeInitialTab: ProfileTabKey =
    !isOwner && (initialTab === "archive" || initialTab === "alerts")
      ? "articles"
      : initialTab;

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
        className="size-24 rounded-full border-2 border-line bg-forest object-cover sm:size-36 md:size-40"
      />
    ) : (
      <div className="flex size-24 items-center justify-center rounded-full border-2 border-line bg-forest font-serif text-3xl text-lime sm:size-36 sm:text-4xl md:size-40">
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
      <section className="px-5 pb-6 pt-8 md:px-10 md:pt-12">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-start gap-5 sm:gap-10 md:gap-12">
            <div className="shrink-0">{renderAvatar()}</div>

            <div className="min-w-0 flex-1 space-y-2.5 sm:space-y-3">
              {/* Row 1: Bold handle + Blue Verified Tick + actions */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <h1 className="truncate font-sans text-xl font-bold tracking-tight text-paper sm:text-2xl">
                    {username}
                  </h1>
                  {verifiedBadge ? <VerifiedBadge size="md" /> : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isOwner ? (
                    <FollowButton
                      targetUserId={profileId}
                      targetUsername={username}
                      initialFollowing={viewerFollowing}
                      initialFollowerCount={followerCount}
                      viewerSignedIn={viewerSignedIn}
                      showCount={false}
                    />
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => selectTab("alerts")}
                        aria-label="Open drop alerts"
                        className={cn(
                          "relative inline-flex h-9 items-center gap-1.5 rounded-sm border px-2.5 text-xs font-medium transition-colors",
                          activeTab === "alerts"
                            ? "border-lime/50 bg-lime/10 text-lime"
                            : "border-line bg-forest/60 text-muted hover:text-paper",
                        )}
                      >
                        <Bell className="size-3.5" aria-hidden />
                        <span className="hidden sm:inline">Alerts</span>
                        {(ownerStudio?.unreadNotifications ?? 0) > 0 ? (
                          <span className="inline-flex size-4 items-center justify-center rounded-full bg-lime font-mono text-[0.65rem] font-semibold text-ink">
                            {ownerStudio!.unreadNotifications}
                          </span>
                        ) : null}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditor("account")}
                        aria-label="Account and password settings"
                        title="Account & password"
                        className="inline-flex size-9 items-center justify-center rounded-sm border border-line bg-forest/60 text-muted transition-colors hover:border-paper/40 hover:text-paper"
                      >
                        <Settings className="size-3.5" aria-hidden />
                      </button>
                    </>
                  )}
                  <ShareProfileButton path={`/u/${username}`} label="Share" />
                </div>
              </div>

              {/* Row 2: Full display name + subtle location */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="text-sm font-semibold text-paper sm:text-base">{name}</p>
                {location ? (
                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                    <MapPin className="size-3 text-lime" aria-hidden />
                    {location}
                  </span>
                ) : null}
              </div>

              {/* Row 3: Inline Instagram metrics strip */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                <span>
                  <strong className="font-semibold text-paper">
                    {formatCompactCount(publishedCount)}
                  </strong>{" "}
                  <span className="text-muted">
                    {publishedCount === 1 ? "article" : "articles"}
                  </span>
                </span>
                <span>
                  <strong className="font-semibold text-paper">
                    {formatCompactCount(followerCount)}
                  </strong>{" "}
                  <span className="text-muted">
                    {followerCount === 1 ? "follower" : "followers"}
                  </span>
                </span>
                <span>
                  <strong className="font-semibold text-paper">
                    {formatCompactCount(followingCount)}
                  </strong>{" "}
                  <span className="text-muted">following</span>
                </span>
              </div>

              {/* Row 4: Crisp multi-line bio */}
              {bio ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-paper/90">
                  {bio}
                </p>
              ) : null}

              {/* Row 5: Instagram-style compact link + handle row */}
              {primaryLink || handleLink ? (
                <div className="space-y-1.5 pt-0.5 text-sm">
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
          </div>

          {/* Full-width Instagram-style Action Buttons Row */}
          {isOwner && ownerStudio ? (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <button
                type="button"
                onClick={() => openEditor("profile")}
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-line bg-card/85 px-4 text-sm font-semibold text-paper transition-colors hover:border-paper/30 hover:bg-card"
              >
                Edit profile
              </button>
              <button
                type="button"
                onClick={openArchiveTab}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-line bg-card/85 px-4 text-sm font-semibold text-paper transition-colors hover:border-paper/30 hover:bg-card"
              >
                <span>View archive</span>
                {ownerStudio.counts.draft + ownerStudio.counts.pending > 0 ? (
                  <span className="rounded-full bg-forest px-2 py-0.5 font-mono text-[0.6875rem] text-lime">
                    {ownerStudio.counts.draft + ownerStudio.counts.pending}
                  </span>
                ) : null}
              </button>
              <Link
                href="/write"
                className="col-span-2 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-lime px-4 text-sm font-semibold text-ink transition-colors hover:bg-lime/90 sm:col-span-1"
              >
                <PenSquare className="size-4" aria-hidden />
                <span>Write</span>
              </Link>
            </div>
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
