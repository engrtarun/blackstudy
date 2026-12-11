import type { ArticleRow, Resource, Subject } from "@/db/schema";
import type { CatalogResource } from "@/db/queries";
import type { PublicArticle, PublicProfile } from "@/db/article-queries";
import { absoluteUrl, siteBase } from "@/lib/seo/site";

/**
 * Public shapes for /api/v1. These strip internal-only columns (for example
 * `subjects.indexable`) and group provenance so an agent does not have to know
 * the database layout.
 */

export type SubjectResourceCount = { resourceCount?: number };

export function publicSubject(subject: Subject, extra: SubjectResourceCount = {}) {
  return {
    id: subject.id,
    slug: subject.slug,
    name: subject.name,
    code: subject.code,
    programme: subject.programme,
    university: subject.university,
    semester: subject.semester,
    description: subject.description,
    academicYear: subject.academicYear,
    syllabusUrl: subject.syllabusUrl,
    resourceCount: extra.resourceCount ?? 0,
    createdAt: subject.createdAt,
    updatedAt: subject.updatedAt || subject.createdAt,
    links: {
      html: `/subjects/${subject.slug}`,
      api: `/api/v1/subjects/${subject.slug}`,
      programme: `/courses/${programmeSlugSafe(subject.programme)}`,
    },
  };
}

export function publicResource(resource: CatalogResource | (Resource & { subject?: Subject })) {
  const subject = resource.subject;
  // A video is downloaded through our own endpoint (yt-dlp), everything else
  // points at the file the catalog recorded. Relative catalog paths become
  // absolute so an API or MCP client can fetch them directly.
  const externalUrl = resource.externalUrl ? absoluteUrl(resource.externalUrl) : null;
  const downloadUrl =
    resource.kind === "video" && resource.youtubeId
      ? `${siteBase()}/api/videos/${resource.youtubeId}/download`
      : externalUrl;
  return {
    id: resource.id,
    slug: resource.slug,
    kind: resource.kind,
    title: resource.title,
    description: resource.description,
    semester: resource.semester,
    chapter: resource.chapter,
    topic: resource.topic,
    tags: Array.isArray(resource.tags) ? resource.tags : [],
    difficulty: resource.difficulty,
    examType: resource.examType,
    academicYear: resource.academicYear,
    maxMarks: resource.maxMarks,
    university: resource.university ?? subject?.university ?? null,
    subject: subject
      ? {
          id: subject.id,
          slug: subject.slug,
          name: subject.name,
          code: subject.code,
          programme: subject.programme,
          semester: subject.semester,
          university: subject.university,
          html: `/subjects/${subject.slug}`,
        }
      : null,
    links: {
      html: `/library/${resource.slug}`,
      markdown: `/library/${resource.slug}/index.md`,
      api: `/api/v1/resources/${resource.slug}`,
      external: externalUrl,
      download: downloadUrl,
      youtubeId: resource.youtubeId,
      channel: resource.channel,
    },
    provenance: {
      contributorName: resource.contributorName,
      sourcePublisher: resource.sourcePublisher,
      sourceInstitution: resource.sourceInstitution,
      sourceAuthor: resource.sourceAuthor,
      licence: resource.licence,
      copyrightStatus: resource.copyrightStatus,
      verificationStatus: resource.verificationStatus,
      lastVerifiedAt: resource.lastVerifiedAt,
      nextReviewAt: resource.nextReviewAt,
      linkStatus: resource.linkStatus,
      linkCheckedAt: resource.linkCheckedAt,
    },
    featured: resource.featured,
    createdAt: resource.createdAt,
    updatedAt: resource.updatedAt,
  };
}

type ArticleLike = PublicArticle | ArticleRow;

export function publicArticle(article: ArticleLike, options: { content?: boolean } = {}) {
  const enriched = article as PublicArticle;
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    summary: article.summary,
    metaDescription: article.metaDescription,
    tags: Array.isArray(article.tags) ? article.tags : [],
    coverImageUrl: article.coverImageUrl,
    series:
      article.seriesSlug && article.seriesTitle
        ? {
            slug: article.seriesSlug,
            title: article.seriesTitle,
            order: article.seriesOrder,
          }
        : null,
    subject: enriched.subject
      ? {
          slug: enriched.subject.slug,
          name: enriched.subject.name,
          code: enriched.subject.code,
          semester: enriched.subject.semester,
        }
      : null,
    author: enriched.author
      ? {
          name: enriched.author.name,
          username: enriched.author.username,
          avatarUrl: enriched.author.avatarUrl,
          bio: enriched.author.bio,
          verified: Boolean(enriched.author.verifiedBadge),
          yellowVerified: Boolean(enriched.author.yellowBadge),
          html: `/u/${enriched.author.username}`,
        }
      : null,
    engagement: {
      comments: enriched.commentCount ?? 0,
      reposts: enriched.repostCount ?? 0,
      views: article.viewCount,
    },
    ...(options.content ? { contentMarkdown: article.content } : {}),
    links: {
      html: `/articles/${article.slug}`,
      markdown: `/articles/${article.slug}/index.md`,
      api: `/api/v1/articles/${article.slug}`,
    },
    publishedAt: article.publishedAt,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
  };
}

/**
 * Public profile shape. Never returns email, phone, password hash, session
 * data or notification settings: the query does not select them and this
 * serializer only copies the documented fields.
 */
export function publicProfile(profile: PublicProfile) {
  return {
    name: profile.name,
    username: profile.username,
    avatarUrl: profile.avatarUrl,
    bio: profile.bio,
    website: profile.website,
    location: profile.location,
    socialLinks: profile.socialLinks,
    verified: profile.verifiedBadge,
    yellowVerified: profile.yellowBadge,
    role: profile.role,
    joinedAt: profile.createdAt,
    stats: {
      publishedArticles: profile.publishedCount,
      followers: profile.followerCount,
      following: profile.followingCount,
      comments: profile.comments.length,
      reviews: profile.reviews.length,
    },
    articles: profile.articles.map((article) => publicArticle(article)),
    repostedArticles: profile.repostedArticles.map((article) => publicArticle(article)),
    comments: profile.comments.map((c) => ({
      id: c.id,
      targetType: c.targetType,
      body: c.body,
      targetTitle: c.targetTitle,
      targetUrl: c.targetUrl,
      createdAt: c.createdAt,
    })),
    reviews: profile.reviews.map((r) => ({
      id: r.id,
      course: r.course,
      rating: r.rating,
      body: r.body,
      resourceTitle: r.resourceTitle,
      resourceSlug: r.resourceSlug,
      createdAt: r.createdAt,
    })),
    links: {
      html: `/u/${profile.username}`,
      api: `/api/v1/profiles/${profile.username}`,
    },
  };
}

function programmeSlugSafe(name: string) {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 70);
}
