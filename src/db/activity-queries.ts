import "server-only";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "./index";
import {
  articleReposts,
  articles,
  comments,
  resources,
  reviews,
  subjects,
  users,
} from "./schema";

export type ActivityCommentItem = {
  id: string;
  body: string;
  status: string;
  createdAt: string;
  targetType: "article" | "review";
  targetTitle: string;
  targetHref: string;
};

export type ActivityRepostItem = {
  id: string;
  quoteNote: string | null;
  createdAt: string;
  articleSlug: string;
  articleTitle: string;
  articleSummary: string;
  coverImageUrl: string | null;
  authorName: string;
  authorUsername: string;
};

export type ActivityReviewItem = {
  id: string;
  body: string;
  rating: number;
  course: string | null;
  status: string;
  createdAt: string;
  resourceTitle: string | null;
  resourceSlug: string | null;
};

export type ActivityArticleItem = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  status: string;
  coverImageUrl: string | null;
  subjectCode: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

export type UserActivityData = {
  account: {
    id: string;
    name: string;
    username: string;
    email: string | null;
    role: string;
    verified: boolean;
    createdAt: string;
    updatedAt: string;
  };
  comments: ActivityCommentItem[];
  reposts: ActivityRepostItem[];
  reviews: ActivityReviewItem[];
  articles: ActivityArticleItem[];
};

export async function getUserActivityData(userId: string): Promise<UserActivityData | null> {
  const db = await getDb();

  const [account] = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
      role: users.role,
      verifiedBadge: users.verifiedBadge,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!account) return null;

  const [userComments, userReposts, userReviews, userArticles] = await Promise.all([
    db
      .select({
        id: comments.id,
        body: comments.body,
        status: comments.status,
        createdAt: comments.createdAt,
        targetType: comments.targetType,
        targetId: comments.targetId,
      })
      .from(comments)
      .where(eq(comments.userId, userId))
      .orderBy(desc(comments.createdAt))
      .limit(100),

    db
      .select({
        id: articleReposts.id,
        quoteNote: articleReposts.quoteNote,
        createdAt: articleReposts.createdAt,
        articleSlug: articles.slug,
        articleTitle: articles.title,
        articleSummary: articles.summary,
        coverImageUrl: articles.coverImageUrl,
        authorName: users.name,
        authorUsername: users.username,
      })
      .from(articleReposts)
      .innerJoin(articles, eq(articleReposts.articleId, articles.id))
      .innerJoin(users, eq(articles.authorId, users.id))
      .where(eq(articleReposts.userId, userId))
      .orderBy(desc(articleReposts.createdAt))
      .limit(100),

    db
      .select({
        id: reviews.id,
        body: reviews.body,
        rating: reviews.rating,
        course: reviews.course,
        status: reviews.status,
        createdAt: reviews.createdAt,
        resourceTitle: resources.title,
        resourceSlug: resources.slug,
      })
      .from(reviews)
      .leftJoin(resources, eq(reviews.resourceId, resources.id))
      .where(eq(reviews.userId, userId))
      .orderBy(desc(reviews.createdAt))
      .limit(100),

    db
      .select({
        id: articles.id,
        slug: articles.slug,
        title: articles.title,
        summary: articles.summary,
        status: articles.status,
        coverImageUrl: articles.coverImageUrl,
        subjectCode: subjects.code,
        createdAt: articles.createdAt,
        updatedAt: articles.updatedAt,
        publishedAt: articles.publishedAt,
      })
      .from(articles)
      .leftJoin(subjects, eq(articles.subjectId, subjects.id))
      .where(eq(articles.authorId, userId))
      .orderBy(desc(articles.updatedAt))
      .limit(100),
  ]);

  const articleIds = Array.from(
    new Set(userComments.filter((c) => c.targetType === "article").map((c) => c.targetId)),
  );
  const articleMap = new Map<string, { title: string; slug: string }>();
  if (articleIds.length > 0) {
    const rows = await db
      .select({ id: articles.id, title: articles.title, slug: articles.slug })
      .from(articles)
      .where(inArray(articles.id, articleIds));
    for (const row of rows) {
      articleMap.set(row.id, { title: row.title, slug: row.slug });
    }
  }

  return {
    account: {
      id: account.id,
      name: account.name,
      username: account.username,
      email: account.email,
      role: account.role,
      verified: account.verifiedBadge === 1,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    },
    comments: userComments.map((comment) => {
      if (comment.targetType === "article") {
        const target = articleMap.get(comment.targetId);
        return {
          id: comment.id,
          body: comment.body,
          status: comment.status,
          createdAt: comment.createdAt,
          targetType: "article",
          targetTitle: target?.title ?? "Article",
          targetHref: target ? `/articles/${target.slug}#comments` : "/articles",
        };
      }
      return {
        id: comment.id,
        body: comment.body,
        status: comment.status,
        createdAt: comment.createdAt,
        targetType: "review",
        targetTitle: "Student review",
        targetHref: "/reviews",
      };
    }),
    reposts: userReposts,
    reviews: userReviews,
    articles: userArticles,
  };
}
