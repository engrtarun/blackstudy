import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getPublicProfileByUsername,
  getUserDashboardArticles,
  getUserFollowingCreators,
  getUserNotifications,
} from "@/db/article-queries";
import { getCurrentUser } from "@/lib/auth";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { parseSocialLinks } from "@/lib/validation/articles";
import { CreatorProfileShell } from "@/components/profile/creator-profile-shell";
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
  if (!profile) return { title: "Author not found" };

  return {
    title: `${profile.name} (@${profile.username})`,
    description:
      profile.bio?.slice(0, 155) ??
      `Study articles and guides published by ${profile.name} on BlackStudy.`,
    alternates: { canonical: `/u/${profile.username}` },
    openGraph: {
      title: `${profile.name} (@${profile.username}) — BlackStudy`,
      description:
        profile.bio?.slice(0, 190) ??
        `Read study guides published by ${profile.name} on BlackStudy.`,
      type: "profile",
    },
  };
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
    ownerStudio = {
      account: {
        id: viewer.id,
        name: viewer.name,
        username: viewer.username,
        email: viewer.email,
        phone: viewer.phone,
        avatarUrl: viewer.avatarUrl,
        bio: viewer.bio,
        location: viewer.location,
        website: viewer.website,
        socialLinks: parseSocialLinks(viewer.socialLinks),
        googleConnected: Boolean(viewer.googleId),
        hasPassword: viewer.hasPassword,
        role: viewer.role,
        verifiedBadge: viewer.verifiedBadge,
      },
      allArticles: articlesData.items,
      counts: articlesData.counts,
      notifications: notificationFeed.items,
      unreadNotifications: notificationFeed.unreadCount,
      followingCreators,
    };
  }

  const rawTab = typeof sp.tab === "string" ? sp.tab : "articles";
  const initialTab: ProfileTabKey =
    rawTab === "archive" || rawTab === "alerts" || rawTab === "about"
      ? rawTab
      : "articles";
  const rawEdit = typeof sp.edit === "string" ? sp.edit : "";
  const initialEditSection =
    rawEdit === "profile" || rawEdit === "account" ? rawEdit : null;
  const deletedNotice = isOwner && sp.deleted === "1";

  const siteBase = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const profileUrl = `${siteBase}/u/${profile.username}`;
  const profileJsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@id": `${profileUrl}#person`,
      "@type": "Person",
      name: profile.name,
      alternateName: `@${profile.username}`,
      description:
        profile.bio ??
        `${profile.publishedCount} published article${profile.publishedCount === 1 ? "" : "s"} on BlackStudy.`,
      url: profileUrl,
      ...(avatarSrc
        ? { image: avatarSrc.startsWith("/") ? `${siteBase}${avatarSrc}` : avatarSrc }
        : {}),
      ...(profile.website ? { sameAs: [profile.website, ...socialItems.map((item) => item.href)].filter(Boolean) } : { sameAs: socialItems.map((item) => item.href) }),
      interactionStatistic: {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/FollowAction",
        userInteractionCount: profile.followerCount,
      },
    },
  };
  const profileBreadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${siteBase}/` },
      { "@type": "ListItem", position: 2, name: "Articles", item: `${siteBase}/articles` },
      { "@type": "ListItem", position: 3, name: profile.name, item: profileUrl },
    ],
  };

  return (
    <>
      <script type="application/ld+json">
        {JSON.stringify(profileJsonLd).replace(/</g, "\\u003c")}
      </script>
      <script type="application/ld+json">
        {JSON.stringify(profileBreadcrumbJsonLd).replace(/</g, "\\u003c")}
      </script>

      <CreatorProfileShell
        key={profile.username}
        profileId={profile.id}
        name={profile.name}
        username={profile.username}
        avatarSrc={avatarSrc}
        bio={profile.bio}
        location={profile.location}
        website={profile.website}
        createdAt={profile.createdAt}
        verifiedBadge={profile.verifiedBadge}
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
        ownerStudio={ownerStudio}
        initialTab={initialTab}
        initialEditSection={initialEditSection}
        deletedNotice={deletedNotice}
      />
    </>
  );
}
