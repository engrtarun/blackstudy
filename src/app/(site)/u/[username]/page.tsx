import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  getPublicProfileByUsername,
  getUserDashboardArticles,
  getUserFollowingCreators,
  getUserNotifications,
} from "@/db/article-queries";
import { getDb } from "@/db";
import { diaryBookSettings, diaryEntries } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isDiaryOpen } from "@/lib/diary-access";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { parseSocialLinks } from "@/lib/validation/articles";
import { CreatorProfileShell } from "@/components/profile/creator-profile-shell";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbJsonLd, jsonLdGraph, profilePageJsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { getDiaryStreak } from "@/lib/diary-streak";
import { getFriendDiaryPages } from "@/db/diary-friend-queries";
import type {
  CreatorSocialItem,
  CreatorTopic,
  OwnerStudioData,
  ProfileTabKey,
} from "@/components/profile/profile-tabs";

export const dynamic = "force-dynamic";

type Params = Promise<{ username: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function extractHost(href: string) {
  try {
    return new URL(href).hostname.replace(/^www\./, "");
  } catch {
    return href;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { username } = await params;
  const profile = await getPublicProfileByUsername(username);
  if (!profile) {
    return { title: "Author not found", robots: { index: false, follow: false } };
  }

  const description =
    profile.bio?.slice(0, 155) ??
    `Study articles and guides published by ${profile.name} on BlackStudy.`;

  return pageMetadata({
    title: `${profile.name} (@${profile.username})`,
    description,
    path: `/u/${profile.username}`,
    type: "profile",
    image: profile.avatarUrl ?? undefined,
    ogEyebrow: "CREATOR PROFILE",
    ogCode: `@${profile.username}`,
  });
}

export default async function PublicProfilePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const [{ username }, sp, viewer] = await Promise.all([
    params,
    searchParams,
    getCurrentUser(),
  ]);
  const profile = await getPublicProfileByUsername(username, viewer?.id);

  if (!profile) notFound();

  const isOwner = Boolean(viewer && viewer.id === profile.id);
  const avatarSrc = profile.avatarUrl
    ? optimizeImageUrl(profile.avatarUrl, { width: 320, height: 320, face: true })
    : null;
  const avatarSecondarySrc = profile.verifiedBadge && profile.avatarUrlSecondary
    ? optimizeImageUrl(profile.avatarUrlSecondary, { width: 320, height: 320, face: true })
    : null;

  const rawLinks = [
    ...(profile.website ? [{ label: "Website", href: profile.website }] : []),
    ...(profile.socialLinks.github ? [{ label: "GitHub", href: profile.socialLinks.github }] : []),
    ...(profile.socialLinks.linkedin ? [{ label: "LinkedIn", href: profile.socialLinks.linkedin }] : []),
    ...(profile.socialLinks.instagram ? [{ label: "Instagram", href: profile.socialLinks.instagram }] : []),
    ...(profile.socialLinks.youtube ? [{ label: "YouTube", href: profile.socialLinks.youtube }] : []),
    ...(profile.socialLinks.x ? [{ label: "X", href: profile.socialLinks.x }] : []),
    ...(profile.socialLinks.customLinks ?? []).map((item) => ({
      label: item.label,
      href: item.url,
    })),
  ];

  const socialItems: CreatorSocialItem[] = rawLinks.map((item) => ({
    ...item,
    host: extractHost(item.href),
  }));

  const topicMap = new Map<string, CreatorTopic>();
  for (const article of profile.articles) {
    if (!article.subject) continue;
    const prev = topicMap.get(article.subject.id);
    if (prev) {
      prev.count += 1;
    } else {
      topicMap.set(article.subject.id, {
        id: article.subject.id,
        slug: article.subject.slug,
        code: article.subject.code,
        name: article.subject.name,
        count: 1,
      });
    }
  }
  const topics = Array.from(topicMap.values());

  // Strictly only fetch private studio, drafts, pending items and contact details
  // when the viewer owns this profile — never leak private fields to visitors.
  let ownerStudio: OwnerStudioData | null = null;
  if (isOwner && viewer) {
    const [articlesData, notificationFeed, followingCreators] = await Promise.all([
      getUserDashboardArticles(viewer.id),
      getUserNotifications(viewer.id),
      getUserFollowingCreators(viewer.id),
    ]);
    const db = await getDb();
    const diaryOpen = viewer.hasPassword ? await isDiaryOpen(viewer.id) : false;
    const [diaryCountRows, diaryBookRows, allDiaryDates] = await Promise.all([
      viewer.hasPassword && diaryOpen
        ? db
          .select({ count: sql<number>`count(*)` })
          .from(diaryEntries).where(and(eq(diaryEntries.userId, viewer.id), eq(diaryEntries.status, "sealed")))
        : Promise.resolve([]),
      diaryOpen
        ? db.select({ title: diaryBookSettings.title, coverMimeType: diaryBookSettings.coverMimeType, updatedAt: diaryBookSettings.updatedAt })
            .from(diaryBookSettings).where(eq(diaryBookSettings.userId, viewer.id)).limit(1)
        : Promise.resolve([]),
      diaryOpen
        ? db.select({ entryDate: diaryEntries.entryDate }).from(diaryEntries)
            .where(and(eq(diaryEntries.userId, viewer.id), eq(diaryEntries.status, "sealed"))).orderBy(desc(diaryEntries.entryDate)).limit(10_000)
        : Promise.resolve([]),
    ]);
    const diaryBook = diaryBookRows[0] ?? null;
    const diaryStreak = getDiaryStreak(allDiaryDates.map((entry) => entry.entryDate));
    ownerStudio = {
      account: {
        id: viewer.id,
        name: viewer.name,
        username: viewer.username,
        email: viewer.email,
        phone: viewer.phone,
        avatarUrl: viewer.avatarUrl,
        avatarUrlSecondary: viewer.avatarUrlSecondary,
        bio: viewer.bio,
        gender: viewer.gender,
        pronouns: viewer.pronouns,
        location: viewer.location,
        website: viewer.website,
        socialLinks: parseSocialLinks(viewer.socialLinks),
        googleConnected: Boolean(viewer.googleId),
        hasPassword: viewer.hasPassword,
        role: viewer.role,
        verifiedBadge: viewer.verifiedBadge,
        yellowBadge: viewer.yellowBadge,
      },
      allArticles: articlesData.items,
      counts: articlesData.counts,
      notifications: notificationFeed.items,
      unreadNotifications: notificationFeed.unreadCount,
      followingCreators,
      diaryPageCount: diaryCountRows[0]?.count ?? 0,
      diaryLocked: !diaryOpen,
      diaryBook,
      diaryStreak,
    };
  }

  const rawTab = typeof sp.tab === "string" ? sp.tab : "articles";
  // Friends-tier diary pages: fetched only for a signed-in mutual follower of
  // a non-owner profile. Empty for everyone else, so the tab never renders.
  const friendDiaryPages = isOwner ? [] : await getFriendDiaryPages(profile.id, viewer?.id);
  const initialTab: ProfileTabKey =
    rawTab === "collab" ||
    rawTab === "reposts" ||
    rawTab === "comments" ||
    rawTab === "diary" ||
    rawTab === "alerts" ||
    rawTab === "about" ||
    rawTab === "mentions" ||
    (rawTab === "friends" && friendDiaryPages.length > 0) ||
    (rawTab === "saves" && isOwner)
      ? rawTab
      : "articles";
  const rawEdit = typeof sp.edit === "string" ? sp.edit : "";
  const initialEditSection =
    rawEdit === "profile" || rawEdit === "account" ? rawEdit : null;
  const deletedNotice = isOwner && sp.deleted === "1";

  const jsonLd = jsonLdGraph([
    profilePageJsonLd({
      username: profile.username,
      name: profile.name,
      description:
        profile.bio ??
        `${profile.publishedCount} published article${profile.publishedCount === 1 ? "" : "s"} on BlackStudy.`,
      avatarUrl: avatarSrc,
      sameAs: [
        ...(profile.website ? [profile.website] : []),
        ...socialItems.map((item) => item.href),
      ],
      followerCount: profile.followerCount,
    }),
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Articles", path: "/articles" },
      { name: profile.name, path: `/u/${profile.username}` },
    ]),
  ]);

  return (
    <>
      <JsonLd data={jsonLd} />

      <CreatorProfileShell
        key={profile.username}
        profileId={profile.id}
        name={profile.name}
        username={profile.username}
        avatarSrc={avatarSrc}
        avatarSecondarySrc={avatarSecondarySrc}
        gender={profile.gender}
        pronouns={profile.pronouns}
        bio={profile.bio}
        location={profile.location}
        website={profile.website}
        createdAt={profile.createdAt}
        verifiedBadge={profile.verifiedBadge}
        yellowBadge={profile.yellowBadge}
        publishedCount={profile.publishedCount}
        followerCount={profile.followerCount}
        followingCount={profile.followingCount}
        viewerFollowing={profile.viewerFollowing}
        viewerSignedIn={Boolean(viewer)}
        isOwner={isOwner}
        viewerId={viewer?.id}
        topics={topics}
        socialItems={socialItems}
        articles={profile.articles}
        collabArticles={profile.collabArticles}
        repostedArticles={profile.repostedArticles}
        comments={profile.comments}
        reviews={profile.reviews}
        mentions={profile.mentions}
        friendDiaryPages={friendDiaryPages}
        ownerStudio={ownerStudio}
        initialTab={initialTab}
        initialEditSection={initialEditSection}
        deletedNotice={deletedNotice}
      />
    </>
  );
}
