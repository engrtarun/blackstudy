import "server-only";
import { and, asc, desc, eq, inArray, like, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "./index";
import {
  articleCollaborators,
  articleReposts,
  articles,
  comments,
  notifications,
  resources,
  reviews,
  subjects,
  userFollows,
  users,
  type ArticleRow,
  type Subject,
  type UserRow,
} from "./schema";
import { parseTags } from "@/lib/utils";
import { likePattern } from "@/lib/sql-like";
import {
  MAX_ARTICLE_COAUTHORS,
  MAX_ARTICLE_TAGS,
  parseSocialLinks,
  type UserSocialLinks,
} from "@/lib/validation/articles";

export type ArticleAuthorSummary = Pick<
  UserRow,
  "id" | "name" | "username" | "avatarUrl" | "avatarUrlSecondary" | "bio" | "role" | "verifiedBadge" | "yellowBadge"
>;
export type ArticleCollaboratorSummary = ArticleAuthorSummary & {
  collaboratorRole: string;
};
export type ArticleSubjectSummary = Pick<Subject, "id" | "slug" | "name" | "code" | "semester">;

const authorSummarySelect = {
  id: users.id,
  name: users.name,
  username: users.username,
  avatarUrl: users.avatarUrl,
  avatarUrlSecondary: sql<string | null>`CASE WHEN ${users.verifiedBadge} = 1 THEN ${users.avatarUrlSecondary} ELSE NULL END`,
  bio: users.bio,
  role: users.role,
  verifiedBadge: users.verifiedBadge,
  yellowBadge: users.yellowBadge,
};

const subjectSummarySelect = {
  id: subjects.id,
  slug: subjects.slug,
  name: subjects.name,
  code: subjects.code,
  semester: subjects.semester,
};

export type PublicProfileComment = {
  id: string;
  targetType: "article" | "review";
  targetId: string;
  body: string;
  createdAt: string;
  targetTitle: string | null;
  targetUrl: string | null;
};

export type PublicProfileReview = {
  id: string;
  course: string | null;
  rating: number;
  body: string;
  createdAt: string;
  resourceTitle: string | null;
  resourceSlug: string | null;
};

export type PublicProfile = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  avatarUrlSecondary: string | null;
  bio: string | null;
  gender: string | null;
  pronouns: string | null;
  website: string | null;
  location: string | null;
  socialLinks: UserSocialLinks;
  verifiedBadge: boolean;
  yellowBadge: boolean;
  role: "member" | "trusted" | "banned";
  createdAt: string;
  publishedCount: number;
  followerCount: number;
  followingCount: number;
  viewerFollowing: boolean;
  viewerNotifyEmail: boolean;
  articles: PublicArticle[];
  collabArticles: PublicArticle[];
  repostedArticles: PublicArticle[];
  comments: PublicProfileComment[];
  reviews: PublicProfileReview[];
  /** Comments by other people that @-mention this profile. Empty = no tab. */
  mentions: PublicProfileComment[];
};

export type PublicArticle = Omit<ArticleRow, "tags"> & {
  tags: string[];
  author: ArticleAuthorSummary;
  collaborators: ArticleCollaboratorSummary[];
  subject: ArticleSubjectSummary | null;
  commentCount: number;
  repostCount: number;
  viewerReposted: boolean;
  viewerQuoteNote?: string | null;
  repostQuoteNote?: string | null;
  repostedAt?: string | null;
};

export const ARTICLES_PAGE_SIZE = 12;

function mapArticleRow(row: {
  article: ArticleRow;
  author: ArticleAuthorSummary;
  subject: ArticleSubjectSummary | null;
}): PublicArticle {
  return {
    ...row.article,
    tags: parseTags(row.article.tags).slice(0, MAX_ARTICLE_TAGS),
    author: row.author,
    collaborators: [],
    subject: row.subject?.id ? row.subject : null,
    commentCount: 0,
    repostCount: 0,
    viewerReposted: false,
  };
}

async function attachArticleEngagement(
  items: PublicArticle[],
  viewerUserId?: string,
): Promise<PublicArticle[]> {
  if (items.length === 0) return items;

  const db = await getDb();
  const ids = Array.from(new Set(items.map((item) => item.id)));

  const [commentCounts, repostCounts, viewerReposts, collabRows] = await Promise.all([
    db
      .select({
        articleId: comments.targetId,
        count: sql<number>`count(*)`,
      })
      .from(comments)
      .where(
        and(
          eq(comments.targetType, "article"),
          eq(comments.status, "approved"),
          inArray(comments.targetId, ids),
        ),
      )
      .groupBy(comments.targetId),
    db
      .select({
        articleId: articleReposts.articleId,
        count: sql<number>`count(*)`,
      })
      .from(articleReposts)
      .where(inArray(articleReposts.articleId, ids))
      .groupBy(articleReposts.articleId),
    viewerUserId
      ? db
          .select({
            articleId: articleReposts.articleId,
            quoteNote: articleReposts.quoteNote,
          })
          .from(articleReposts)
          .where(
            and(
              eq(articleReposts.userId, viewerUserId),
              inArray(articleReposts.articleId, ids),
            ),
          )
      : Promise.resolve([]),
    db
      .select({
        articleId: articleCollaborators.articleId,
        collaboratorRole: articleCollaborators.role,
        id: users.id,
        name: users.name,
        username: users.username,
        avatarUrl: users.avatarUrl,
        avatarUrlSecondary: sql<string | null>`CASE WHEN ${users.verifiedBadge} = 1 THEN ${users.avatarUrlSecondary} ELSE NULL END`,
        bio: users.bio,
        role: users.role,
        verifiedBadge: users.verifiedBadge,
        yellowBadge: users.yellowBadge,
      })
      .from(articleCollaborators)
      .innerJoin(users, eq(articleCollaborators.userId, users.id))
      .where(and(inArray(articleCollaborators.articleId, ids), ne(users.role, "banned")))
      .orderBy(asc(articleCollaborators.position), asc(articleCollaborators.createdAt)),
  ]);

  const commentsByArticle = new Map(
    commentCounts.map((row) => [row.articleId, Number(row.count ?? 0)]),
  );
  const repostsByArticle = new Map(
    repostCounts.map((row) => [row.articleId, Number(row.count ?? 0)]),
  );
  const viewerMap = new Map(viewerReposts.map((row) => [row.articleId, row.quoteNote ?? null]));
  const collabsByArticle = new Map<string, ArticleCollaboratorSummary[]>();
  for (const row of collabRows) {
    const existing = collabsByArticle.get(row.articleId) ?? [];
    if (existing.some((c) => c.id === row.id)) continue;
    existing.push({
      id: row.id,
      name: row.name,
      username: row.username,
      avatarUrl: row.avatarUrl,
      avatarUrlSecondary: row.avatarUrlSecondary,
      bio: row.bio,
      role: row.role,
      verifiedBadge: row.verifiedBadge,
      yellowBadge: row.yellowBadge,
      collaboratorRole: row.collaboratorRole,
    });
    collabsByArticle.set(row.articleId, existing);
  }

  return items.map((item) => ({
    ...item,
    collaborators: (collabsByArticle.get(item.id) ?? [])
      .filter((c) => c.id !== item.author.id)
      .slice(0, MAX_ARTICLE_COAUTHORS),
    commentCount: commentsByArticle.get(item.id) ?? 0,
    repostCount: repostsByArticle.get(item.id) ?? 0,
    viewerReposted: viewerMap.has(item.id),
    viewerQuoteNote: viewerMap.get(item.id) ?? null,
  }));
}

export type ArticleFilters = {
  q?: string;
  subject?: string;
  author?: string;
  mineUserId?: string;
  viewerUserId?: string;
  excludeId?: string;
  sort?: "newest" | "oldest";
  page?: number;
  pageSize?: number;
};

export async function listArticles(filters: ArticleFilters = {}) {
  const db = await getDb();
  const pageSize = filters.pageSize ?? ARTICLES_PAGE_SIZE;
  const page = Math.max(1, filters.page ?? 1);

  const conditions: SQL[] = [];
  if (filters.mineUserId) {
    conditions.push(eq(articles.authorId, filters.mineUserId));
  } else {
    conditions.push(eq(articles.status, "published"));
  }

  if (filters.excludeId) {
    conditions.push(ne(articles.id, filters.excludeId));
  }
  if (filters.subject) {
    conditions.push(eq(subjects.slug, filters.subject));
  }
  if (filters.author) {
    conditions.push(sql`lower(${users.username}) = ${filters.author.trim().toLowerCase()}`);
  }
  if (filters.q) {
    const term = likePattern(filters.q);
    const search = or(
      like(articles.title, term),
      like(articles.summary, term),
      like(articles.tags, term),
      like(users.name, term),
      like(users.username, term),
      like(subjects.name, term),
      like(subjects.code, term),
    );
    if (search) conditions.push(search);
  }

  const where = and(...conditions);
  const recencyOrder = desc(sql`coalesce(${articles.publishedAt}, ${articles.createdAt})`);
  const orderBy =
    filters.sort === "oldest"
      ? [asc(articles.createdAt)]
      : [recencyOrder];

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .leftJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(where);

  const total = countRow?.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);

  const effectiveOrder = filters.q?.trim()
    ? [desc(users.verifiedBadge), ...orderBy]
    : orderBy;

  const rows = await db
    .select({
      article: articles,
      author: authorSummarySelect,
      subject: subjectSummarySelect,
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .leftJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(where)
    .orderBy(...effectiveOrder)
    .limit(pageSize)
    .offset((safePage - 1) * pageSize);

  const viewerId = filters.viewerUserId ?? filters.mineUserId;
  const items = await attachArticleEngagement(rows.map(mapArticleRow), viewerId);

  return {
    items,
    total,
    page: safePage,
    pageCount,
    pageSize,
  };
}

export async function getFeaturedArticle(viewerUserId?: string): Promise<PublicArticle | null> {
  const db = await getDb();
  const [row] = await db
    .select({
      article: articles,
      author: authorSummarySelect,
      subject: subjectSummarySelect,
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .leftJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(eq(articles.status, "published"))
    .orderBy(
      desc(sql`case when ${articles.coverImageUrl} is not null then 1 else 0 end`),
      desc(sql`coalesce(${articles.publishedAt}, ${articles.createdAt})`),
    )
    .limit(1);

  if (!row) return null;
  const [enriched] = await attachArticleEngagement([mapArticleRow(row)], viewerUserId);
  return enriched ?? null;
}

export async function getPublishedArticleSubjects(): Promise<
  (ArticleSubjectSummary & { count: number })[]
> {
  const db = await getDb();
  const rows = await db
    .select({
      id: subjects.id,
      slug: subjects.slug,
      name: subjects.name,
      code: subjects.code,
      semester: subjects.semester,
      count: sql<number>`count(*)`,
    })
    .from(articles)
    .innerJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(eq(articles.status, "published"))
    .groupBy(subjects.id)
    .orderBy(desc(sql`count(*)`), asc(subjects.semester), asc(subjects.code))
    .limit(8);

  return rows;
}

export async function getArticleBySlug(slug: string, viewerUserId?: string) {
  const db = await getDb();
  const [row] = await db
    .select({
      article: articles,
      author: authorSummarySelect,
      subject: subjectSummarySelect,
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .leftJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(eq(articles.slug, slug))
    .limit(1);

  if (!row) return null;
  const isOwner = Boolean(viewerUserId && row.article.authorId === viewerUserId);
  if (row.article.status !== "published" && !isOwner) return null;
  const [enriched] = await attachArticleEngagement([mapArticleRow(row)], viewerUserId);
  return enriched ?? null;
}

export async function getEditableArticleById(articleId: string, authorId: string) {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(articles)
    .where(and(eq(articles.id, articleId), eq(articles.authorId, authorId)))
    .limit(1);
  if (!row) return null;

  const collabRows = await db
    .select({ username: users.username })
    .from(articleCollaborators)
    .innerJoin(users, eq(articleCollaborators.userId, users.id))
    .where(
      and(
        eq(articleCollaborators.articleId, row.id),
        ne(users.id, authorId),
        ne(users.role, "banned"),
      ),
    )
    .orderBy(asc(articleCollaborators.position), asc(articleCollaborators.createdAt))
    .limit(MAX_ARTICLE_COAUTHORS);

  return {
    ...row,
    tags: parseTags(row.tags).slice(0, MAX_ARTICLE_TAGS),
    collaboratorUsernames: collabRows.map((c) => c.username),
  };
}

export async function listAdminArticles(status?: ArticleRow["status"]) {
  const db = await getDb();
  const rows = await db
    .select({
      article: articles,
      author: authorSummarySelect,
      subject: subjectSummarySelect,
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .leftJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(status ? eq(articles.status, status) : undefined)
    .orderBy(desc(articles.createdAt))
    .limit(100);
  return rows.map(mapArticleRow);
}

export async function getPublishedArticleSitemapEntries() {
  const db = await getDb();
  return db
    .select({ slug: articles.slug, updatedAt: articles.updatedAt })
    .from(articles)
    .where(eq(articles.status, "published"))
    .orderBy(desc(articles.updatedAt));
}

const agentArticleSelect = {
  slug: articles.slug,
  title: articles.title,
  summary: articles.summary,
  metaDescription: articles.metaDescription,
  tags: articles.tags,
  publishedAt: articles.publishedAt,
  updatedAt: articles.updatedAt,
  authorName: users.name,
  authorUsername: users.username,
};

/** Published articles for /llms.txt. No article body, so the index stays cheap. */
export async function getPublishedArticleAgentEntries() {
  const db = await getDb();
  const rows = await db
    .select(agentArticleSelect)
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .where(eq(articles.status, "published"))
    .orderBy(desc(articles.publishedAt), desc(articles.updatedAt));

  return rows.map((row) => ({ ...row, tags: parseTags(row.tags) }));
}

/** One published article with its Markdown source, for /articles/<slug>/index.md. */
export async function getPublishedArticleMarkdownBySlug(slug: string) {
  const db = await getDb();
  const [row] = await db
    .select({ ...agentArticleSelect, content: articles.content })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .where(and(eq(articles.slug, slug), eq(articles.status, "published")))
    .limit(1);

  if (!row) return null;
  return { ...row, tags: parseTags(row.tags) };
}

export async function getPublicProfileSitemapEntries() {
  const db = await getDb();
  return db
    .select({
      username: users.username,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(ne(users.role, "banned"))
    .orderBy(desc(users.updatedAt));
}

export async function getPublicProfileByUsername(
  username: string,
  viewerUserId?: string,
): Promise<PublicProfile | null> {
  const db = await getDb();
  const normalized = username.trim().toLowerCase();
  if (!normalized) return null;

  const [userRow] = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      avatarUrl: users.avatarUrl,
      avatarUrlSecondary: users.avatarUrlSecondary,
      bio: users.bio,
      gender: users.gender,
      pronouns: users.pronouns,
      website: users.website,
      location: users.location,
      socialLinks: users.socialLinks,
      verifiedBadge: users.verifiedBadge,
      yellowBadge: users.yellowBadge,
      followerOffset: users.followerOffset,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(sql`lower(${users.username}) = ${normalized}`)
    .limit(1);

  if (!userRow || userRow.role === "banned") return null;

  const [
    rows,
    collabRows,
    repostRows,
    commentRows,
    mentionRows,
    reviewRows,
    followerCountRow,
    followingCountRow,
    viewerFollowRow,
  ] = await Promise.all([
    db
      .select({
        article: articles,
        author: authorSummarySelect,
        subject: subjectSummarySelect,
      })
      .from(articles)
      .innerJoin(users, eq(articles.authorId, users.id))
      .leftJoin(subjects, eq(articles.subjectId, subjects.id))
      .where(and(eq(articles.authorId, userRow.id), eq(articles.status, "published")))
      .orderBy(desc(sql`coalesce(${articles.publishedAt}, ${articles.createdAt})`))
      .limit(60),
    db
      .select({
        article: articles,
        author: authorSummarySelect,
        subject: subjectSummarySelect,
      })
      .from(articleCollaborators)
      .innerJoin(articles, eq(articleCollaborators.articleId, articles.id))
      .innerJoin(users, eq(articles.authorId, users.id))
      .leftJoin(subjects, eq(articles.subjectId, subjects.id))
      .where(
        and(
          eq(articleCollaborators.userId, userRow.id),
          ne(articles.authorId, userRow.id),
          eq(articles.status, "published"),
        ),
      )
      .orderBy(desc(sql`coalesce(${articles.publishedAt}, ${articles.createdAt})`))
      .limit(40),
    db
      .select({
        article: articles,
        author: authorSummarySelect,
        subject: subjectSummarySelect,
        repostQuoteNote: articleReposts.quoteNote,
        repostedAt: articleReposts.createdAt,
      })
      .from(articleReposts)
      .innerJoin(articles, eq(articleReposts.articleId, articles.id))
      .innerJoin(users, eq(articles.authorId, users.id))
      .leftJoin(subjects, eq(articles.subjectId, subjects.id))
      .where(and(eq(articleReposts.userId, userRow.id), eq(articles.status, "published")))
      .orderBy(desc(articleReposts.createdAt))
      .limit(40),
    db
      .select({
        id: comments.id,
        targetType: comments.targetType,
        targetId: comments.targetId,
        body: comments.body,
        createdAt: comments.createdAt,
        articleSlug: articles.slug,
        articleTitle: articles.title,
      })
      .from(comments)
      .leftJoin(
        articles,
        and(eq(comments.targetType, "article"), eq(comments.targetId, articles.id)),
      )
      .where(and(eq(comments.userId, userRow.id), eq(comments.status, "approved")))
      .orderBy(desc(comments.createdAt))
      .limit(40),
    // Mentions: approved comments by other people that @-mention this
    // profile. Backs the conditional Instagram-style "Mentions" tab.
    db
      .select({
        id: comments.id,
        targetType: comments.targetType,
        targetId: comments.targetId,
        body: comments.body,
        createdAt: comments.createdAt,
        articleSlug: articles.slug,
        articleTitle: articles.title,
      })
      .from(comments)
      .leftJoin(
        articles,
        and(eq(comments.targetType, "article"), eq(comments.targetId, articles.id)),
      )
      .where(
        and(
          ne(comments.userId, userRow.id),
          eq(comments.status, "approved"),
          like(comments.body, likePattern(`@${userRow.username}`)),
        ),
      )
      .orderBy(desc(comments.createdAt))
      .limit(40),
    db
      .select({
        id: reviews.id,
        course: reviews.course,
        rating: reviews.rating,
        body: reviews.body,
        createdAt: reviews.createdAt,
        resourceTitle: resources.title,
        resourceSlug: resources.slug,
      })
      .from(reviews)
      .leftJoin(resources, eq(reviews.resourceId, resources.id))
      .where(and(eq(reviews.userId, userRow.id), eq(reviews.status, "approved")))
      .orderBy(desc(reviews.createdAt))
      .limit(40),
    db
      .select({ count: sql<number>`count(*)` })
      .from(userFollows)
      .where(eq(userFollows.followingId, userRow.id)),
    db
      .select({ count: sql<number>`count(*)` })
      .from(userFollows)
      .where(eq(userFollows.followerId, userRow.id)),
    viewerUserId && viewerUserId !== userRow.id
      ? db
          .select({ id: userFollows.id, notifyEmail: userFollows.notifyEmail })
          .from(userFollows)
          .where(and(eq(userFollows.followerId, viewerUserId), eq(userFollows.followingId, userRow.id)))
          .limit(1)
      : Promise.resolve([]),
  ]);

  const [mapped, mappedCollabs, mappedReposts] = await Promise.all([
    attachArticleEngagement(rows.map(mapArticleRow), viewerUserId),
    attachArticleEngagement(collabRows.map(mapArticleRow), viewerUserId),
    attachArticleEngagement(repostRows.map(mapArticleRow), viewerUserId),
  ]);

  const repostMetaByArticle = new Map(
    repostRows.map((row) => [
      row.article.id,
      { quoteNote: row.repostQuoteNote ?? null, repostedAt: row.repostedAt },
    ]),
  );
  const repostedArticlesWithQuotes = mappedReposts.map((item) => {
    const meta = repostMetaByArticle.get(item.id);
    return {
      ...item,
      repostQuoteNote: meta?.quoteNote ?? null,
      repostedAt: meta?.repostedAt ?? null,
    };
  });

  const mapProfileComment = (row: (typeof commentRows)[number]): PublicProfileComment => ({
    id: row.id,
    targetType: row.targetType,
    targetId: row.targetId,
    body: row.body,
    createdAt: row.createdAt,
    targetTitle:
      row.targetType === "article"
        ? (row.articleTitle ?? "Article comment")
        : "Review discussion",
    targetUrl:
      row.targetType === "article" && row.articleSlug
        ? `/articles/${row.articleSlug}#discussion`
        : "/reviews",
  });

  const publicComments: PublicProfileComment[] = commentRows.map(mapProfileComment);

  // LIKE `%@name%` over-matches: an email (`hi@name.dev`) or a longer handle
  // (`@namebot`) contains the same substring. Re-check real word boundaries
  // so the Mentions tab only shows genuine @-mentions.
  const mentionRe = new RegExp(
    `(^|[^A-Za-z0-9_-])@${userRow.username.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9_-])`,
    "i",
  );
  const publicMentions: PublicProfileComment[] = mentionRows
    .filter((row) => mentionRe.test(row.body))
    .map(mapProfileComment);

  return {
    id: userRow.id,
    name: userRow.name,
    username: userRow.username,
    avatarUrl: userRow.avatarUrl,
    avatarUrlSecondary: userRow.avatarUrlSecondary,
    bio: userRow.bio,
    gender: userRow.gender,
    pronouns: userRow.pronouns,
    website: userRow.website,
    location: userRow.location,
    socialLinks: parseSocialLinks(userRow.socialLinks),
    verifiedBadge: userRow.verifiedBadge === 1,
    yellowBadge: userRow.yellowBadge === 1,
    role: userRow.role,
    createdAt: userRow.createdAt,
    publishedCount: mapped.length,
    followerCount: (followerCountRow[0]?.count ?? 0) + (userRow.followerOffset ?? 0),
    followingCount: followingCountRow[0]?.count ?? 0,
    viewerFollowing: Boolean(viewerFollowRow[0]),
    viewerNotifyEmail: viewerFollowRow[0]?.notifyEmail === 1,
    articles: mapped,
    collabArticles: mappedCollabs,
    repostedArticles: repostedArticlesWithQuotes,
    comments: publicComments,
    reviews: reviewRows,
    mentions: publicMentions,
  };
}

export async function getUserSeriesOptions(userId: string) {
  const db = await getDb();
  const rows = await db
    .select({
      seriesSlug: articles.seriesSlug,
      seriesTitle: articles.seriesTitle,
      count: sql<number>`count(*)`,
      nextOrder: sql<number>`coalesce(max(${articles.seriesOrder}), 0) + 1`,
    })
    .from(articles)
    .where(and(eq(articles.authorId, userId), sql`${articles.seriesSlug} IS NOT NULL`))
    .groupBy(articles.seriesSlug)
    .orderBy(desc(sql`max(${articles.updatedAt})`))
    .limit(25);

  return rows.filter((r): r is { seriesSlug: string; seriesTitle: string; count: number; nextOrder: number } =>
    Boolean(r.seriesSlug && r.seriesTitle),
  );
}

export async function getArticleSeriesParts(
  authorId: string,
  seriesSlug: string,
  viewerUserId?: string,
) {
  const db = await getDb();
  const isOwner = Boolean(viewerUserId && viewerUserId === authorId);
  const rows = await db
    .select({
      id: articles.id,
      slug: articles.slug,
      title: articles.title,
      status: articles.status,
      seriesOrder: articles.seriesOrder,
      seriesTitle: articles.seriesTitle,
      publishedAt: articles.publishedAt,
      createdAt: articles.createdAt,
    })
    .from(articles)
    .where(
      isOwner
        ? and(eq(articles.authorId, authorId), eq(articles.seriesSlug, seriesSlug))
        : and(
            eq(articles.authorId, authorId),
            eq(articles.seriesSlug, seriesSlug),
            eq(articles.status, "published"),
          ),
    )
    .orderBy(asc(sql`coalesce(${articles.seriesOrder}, 999)`), asc(articles.createdAt))
    .limit(50);

  return rows;
}

export async function getFollowStateForAuthor(authorId: string, viewerUserId?: string) {
  const db = await getDb();
  const [[countRow], [authorRow]] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(userFollows)
      .where(eq(userFollows.followingId, authorId)),
    db
      .select({ followerOffset: users.followerOffset })
      .from(users)
      .where(eq(users.id, authorId))
      .limit(1),
  ]);
  const followerCount = (countRow?.count ?? 0) + (authorRow?.followerOffset ?? 0);

  if (!viewerUserId || viewerUserId === authorId) {
    return { followerCount, following: false };
  }

  const [row] = await db
    .select({ id: userFollows.id })
    .from(userFollows)
    .where(and(eq(userFollows.followerId, viewerUserId), eq(userFollows.followingId, authorId)))
    .limit(1);

  return {
    followerCount,
    following: Boolean(row),
  };
}

export async function getUserNotifications(userId: string) {
  const db = await getDb();
  const [items, unreadRow] = await Promise.all([
    db
      .select({
        id: notifications.id,
        kind: notifications.kind,
        title: notifications.title,
        message: notifications.message,
        emailStatus: notifications.emailStatus,
        readAt: notifications.readAt,
        createdAt: notifications.createdAt,
        articleSlug: articles.slug,
        actorName: users.name,
        actorUsername: users.username,
        actorAvatarUrl: users.avatarUrl,
      })
      .from(notifications)
      .innerJoin(articles, eq(notifications.articleId, articles.id))
      .innerJoin(users, eq(notifications.actorId, users.id))
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(40),
    db
      .select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), sql`${notifications.readAt} IS NULL`)),
  ]);

  return {
    items,
    unreadCount: unreadRow[0]?.count ?? 0,
  };
}

export async function getUserFollowingCreators(userId: string) {
  const db = await getDb();
  return db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      notifyEmail: userFollows.notifyEmail,
      followedAt: userFollows.createdAt,
    })
    .from(userFollows)
    .innerJoin(users, eq(userFollows.followingId, users.id))
    .where(eq(userFollows.followerId, userId))
    .orderBy(desc(userFollows.createdAt))
    .limit(50);
}

export async function getUserDashboardArticles(userId: string) {
  const db = await getDb();
  const rows = await db
    .select({
      article: articles,
      author: authorSummarySelect,
      subject: subjectSummarySelect,
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .leftJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(eq(articles.authorId, userId))
    .orderBy(desc(articles.updatedAt))
    .limit(100);

  const items = rows.map(mapArticleRow);
  const counts = {
    all: items.length,
    published: items.filter((a) => a.status === "published").length,
    scheduled: items.filter((a) => a.status === "scheduled").length,
    pending: items.filter((a) => a.status === "pending").length,
    draft: items.filter((a) => a.status === "draft").length,
    rejected: items.filter((a) => a.status === "rejected").length,
  };

  return { items, counts };
}

export async function getRelatedArticles(
  articleId: string,
  subjectId: string | null,
  limit = 3,
): Promise<PublicArticle[]> {
  const db = await getDb();
  const baseWhere = subjectId
    ? and(
        eq(articles.status, "published"),
        ne(articles.id, articleId),
        eq(articles.subjectId, subjectId),
      )
    : and(eq(articles.status, "published"), ne(articles.id, articleId));

  const rows = await db
    .select({
      article: articles,
      author: authorSummarySelect,
      subject: subjectSummarySelect,
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .leftJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(baseWhere)
    .orderBy(desc(sql`coalesce(${articles.publishedAt}, ${articles.createdAt})`))
    .limit(limit);

  if (rows.length >= limit || !subjectId) {
    return attachArticleEngagement(rows.map(mapArticleRow));
  }

  const seenIds = new Set([articleId, ...rows.map((r) => r.article.id)]);
  const extra = await db
    .select({
      article: articles,
      author: authorSummarySelect,
      subject: subjectSummarySelect,
    })
    .from(articles)
    .innerJoin(users, eq(articles.authorId, users.id))
    .leftJoin(subjects, eq(articles.subjectId, subjects.id))
    .where(eq(articles.status, "published"))
    .orderBy(desc(sql`coalesce(${articles.publishedAt}, ${articles.createdAt})`))
    .limit(limit + 3);

  const combined = [...rows];
  for (const row of extra) {
    if (!seenIds.has(row.article.id)) {
      combined.push(row);
      seenIds.add(row.article.id);
      if (combined.length >= limit) break;
    }
  }
  return attachArticleEngagement(combined.map(mapArticleRow));
}

export type PublicCreatorSearchItem = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  avatarUrlSecondary: string | null;
  bio: string | null;
  verifiedBadge: boolean;
  yellowBadge: boolean;
};

export async function searchPublicCreators(q: string, limit = 8): Promise<PublicCreatorSearchItem[]> {
  const trimmed = q.trim().replace(/^@+/, "");
  if (!trimmed) return [];
  const db = await getDb();
  const term = likePattern(trimmed);
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      avatarUrl: users.avatarUrl,
      avatarUrlSecondary: sql<string | null>`CASE WHEN ${users.verifiedBadge} = 1 THEN ${users.avatarUrlSecondary} ELSE NULL END`,
      bio: users.bio,
      verifiedBadge: users.verifiedBadge,
      yellowBadge: users.yellowBadge,
    })
    .from(users)
    .where(
      and(
        ne(users.role, "banned"),
        or(like(users.username, term), like(users.name, term), like(users.bio, term)),
      ),
    )
    .orderBy(desc(users.verifiedBadge), desc(users.yellowBadge), desc(users.followerOffset), desc(users.createdAt))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    verifiedBadge: r.verifiedBadge === 1,
    yellowBadge: r.yellowBadge === 1,
  }));
}

export async function countPendingArticles() {
  const db = await getDb();
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(articles)
    .where(eq(articles.status, "pending"));
  return row?.count ?? 0;
}

export type AdminUserItem = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  role: "member" | "trusted" | "banned";
  verifiedBadge: boolean;
  yellowBadge: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
  createdAt: string;
  articleCount: number;
  followerCount: number;
};

export async function listAdminUsers({
  q,
  filter = "all",
}: {
  q?: string;
  filter?: "all" | "verified" | "trusted" | "member" | "banned";
} = {}): Promise<{
  items: AdminUserItem[];
  stats: { total: number; verified: number; trusted: number; member: number; banned: number };
}> {
  const db = await getDb();
  const conditions: SQL[] = [];

  if (filter === "verified") conditions.push(eq(users.verifiedBadge, 1));
  else if (filter === "trusted") conditions.push(eq(users.role, "trusted"));
  else if (filter === "member") conditions.push(eq(users.role, "member"));
  else if (filter === "banned") conditions.push(eq(users.role, "banned"));

  if (q) {
    const term = likePattern(q);
    const match = or(
      like(users.name, term),
      like(users.username, term),
      like(users.email, term),
      like(users.phone, term),
    );
    if (match) conditions.push(match);
  }

  const [rows, articleCounts, followerCounts, statsRows] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        phone: users.phone,
        avatarUrl: users.avatarUrl,
        bio: users.bio,
        location: users.location,
        website: users.website,
        role: users.role,
        verifiedBadge: users.verifiedBadge,
        yellowBadge: users.yellowBadge,
        passwordHash: users.passwordHash,
        googleId: users.googleId,
        followerOffset: users.followerOffset,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(users.createdAt))
      .limit(150),
    db
      .select({
        authorId: articles.authorId,
        count: sql<number>`count(*)`,
      })
      .from(articles)
      .groupBy(articles.authorId),
    db
      .select({
        followingId: userFollows.followingId,
        count: sql<number>`count(*)`,
      })
      .from(userFollows)
      .groupBy(userFollows.followingId),
    db
      .select({
        total: sql<number>`count(*)`,
        verified: sql<number>`coalesce(sum(case when ${users.verifiedBadge} = 1 then 1 else 0 end), 0)`,
        trusted: sql<number>`coalesce(sum(case when ${users.role} = 'trusted' then 1 else 0 end), 0)`,
        member: sql<number>`coalesce(sum(case when ${users.role} = 'member' then 1 else 0 end), 0)`,
        banned: sql<number>`coalesce(sum(case when ${users.role} = 'banned' then 1 else 0 end), 0)`,
      })
      .from(users),
  ]);

  const articleMap = new Map(articleCounts.map((r) => [r.authorId, r.count]));
  const followerMap = new Map(followerCounts.map((r) => [r.followingId, r.count]));
  const st = statsRows[0];

  return {
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      username: row.username,
      email: row.email,
      phone: row.phone,
      avatarUrl: row.avatarUrl,
      bio: row.bio,
      location: row.location,
      website: row.website,
      role: row.role,
      verifiedBadge: row.verifiedBadge === 1,
      yellowBadge: row.yellowBadge === 1,
      hasPassword: Boolean(row.passwordHash),
      hasGoogle: Boolean(row.googleId),
      createdAt: row.createdAt,
      articleCount: articleMap.get(row.id) ?? 0,
      followerCount: (followerMap.get(row.id) ?? 0) + (row.followerOffset ?? 0),
    })),
    stats: {
      total: st?.total ?? 0,
      verified: st?.verified ?? 0,
      trusted: st?.trusted ?? 0,
      member: st?.member ?? 0,
      banned: st?.banned ?? 0,
    },
  };
}

export type CollaboratorCandidate = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  verifiedBadge: number;
};

/** Active student accounts shown in the article editor's co-author picker. */
export async function getCollaboratorCandidateUsers(
  excludeUserId?: string,
): Promise<CollaboratorCandidate[]> {
  const db = await getDb();
  return db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      avatarUrl: users.avatarUrl,
      verifiedBadge: users.verifiedBadge,
    })
    .from(users)
    .where(
      excludeUserId
        ? and(ne(users.id, excludeUserId), ne(users.role, "banned"))
        : ne(users.role, "banned"),
    )
    .orderBy(desc(users.verifiedBadge), asc(users.name))
    .limit(60);
}
