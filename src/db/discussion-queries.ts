import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { articles, comments, contentReports, reviews, users } from "@/db/schema";

export type CommentAuthor = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  avatarUrlSecondary: string | null;
  verifiedBadge: boolean;
  yellowBadge: boolean;
};

export type CommentNode = {
  id: string;
  targetType: "article" | "review";
  targetId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: CommentAuthor;
  replies: CommentNode[];
  totalDescendants: number;
};

export type ThreadBundle = {
  nodes: CommentNode[];
  totalCount: number;
};

type FlatCommentRow = {
  id: string;
  targetType: "article" | "review";
  targetId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  updatedAt: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatarUrl: string | null;
  authorAvatarUrlSecondary: string | null;
  authorVerifiedBadge: number;
  authorYellowBadge: number;
};

function sortNodes(nodes: CommentNode[], isRootLevel: boolean) {
  nodes.sort((a, b) => {
    const rank = (n: CommentNode) => (n.author.verifiedBadge ? 2 : n.author.yellowBadge ? 1 : 0);
    const vDiff = rank(b) - rank(a);
    if (vDiff !== 0) return vDiff;
    return isRootLevel
      ? b.createdAt.localeCompare(a.createdAt)
      : a.createdAt.localeCompare(b.createdAt);
  });
  for (const node of nodes) {
    if (node.replies.length > 0) {
      sortNodes(node.replies, false);
    }
  }
}

function countDescendants(node: CommentNode): number {
  let count = node.replies.length;
  for (const child of node.replies) {
    count += countDescendants(child);
  }
  node.totalDescendants = count;
  return count;
}

export function buildCommentTree(rows: FlatCommentRow[]): ThreadBundle {
  const byId = new Map<string, CommentNode>();
  for (const row of rows) {
    byId.set(row.id, {
      id: row.id,
      targetType: row.targetType,
      targetId: row.targetId,
      parentId: row.parentId,
      body: row.body,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      author: {
        id: row.authorId,
        name: row.authorName,
        username: row.authorUsername,
        avatarUrl: row.authorAvatarUrl,
        avatarUrlSecondary: row.authorAvatarUrlSecondary,
        verifiedBadge: row.authorVerifiedBadge === 1,
        yellowBadge: row.authorYellowBadge === 1,
      },
      replies: [],
      totalDescendants: 0,
    });
  }

  const roots: CommentNode[] = [];
  for (const node of byId.values()) {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId)!.replies.push(node);
    } else if (!node.parentId) {
      roots.push(node);
    }
  }

  sortNodes(roots, true);
  for (const root of roots) {
    countDescendants(root);
  }

  return {
    nodes: roots,
    totalCount: byId.size,
  };
}

export async function getCommentTree({
  targetType,
  targetId,
  limit = 250,
}: {
  targetType: "article" | "review";
  targetId: string;
  limit?: number;
}): Promise<ThreadBundle> {
  const db = await getDb();
  const rows = await db
    .select({
      id: comments.id,
      targetType: comments.targetType,
      targetId: comments.targetId,
      parentId: comments.parentId,
      body: comments.body,
      createdAt: comments.createdAt,
      updatedAt: comments.updatedAt,
      authorId: users.id,
      authorName: users.name,
      authorUsername: users.username,
      authorAvatarUrl: users.avatarUrl,
      authorAvatarUrlSecondary: sql<string | null>`CASE WHEN ${users.verifiedBadge} = 1 THEN ${users.avatarUrlSecondary} ELSE NULL END`,
      authorVerifiedBadge: users.verifiedBadge,
      authorYellowBadge: users.yellowBadge,
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .where(
      and(
        eq(comments.targetType, targetType),
        eq(comments.targetId, targetId),
        eq(comments.status, "approved"),
        sql`${users.role} != 'banned'`,
      ),
    )
    .orderBy(desc(users.verifiedBadge), desc(users.yellowBadge), asc(comments.createdAt))
    .limit(limit);

  return buildCommentTree(rows);
}

export async function getCommentTreesForTargets({
  targetType,
  targetIds,
  limit = 600,
}: {
  targetType: "article" | "review";
  targetIds: string[];
  limit?: number;
}): Promise<Record<string, ThreadBundle>> {
  const result: Record<string, ThreadBundle> = {};
  const uniqueIds = Array.from(new Set(targetIds.filter(Boolean)));
  if (uniqueIds.length === 0) return result;

  const db = await getDb();
  const rows = await db
    .select({
      id: comments.id,
      targetType: comments.targetType,
      targetId: comments.targetId,
      parentId: comments.parentId,
      body: comments.body,
      createdAt: comments.createdAt,
      updatedAt: comments.updatedAt,
      authorId: users.id,
      authorName: users.name,
      authorUsername: users.username,
      authorAvatarUrl: users.avatarUrl,
      authorAvatarUrlSecondary: sql<string | null>`CASE WHEN ${users.verifiedBadge} = 1 THEN ${users.avatarUrlSecondary} ELSE NULL END`,
      authorVerifiedBadge: users.verifiedBadge,
      authorYellowBadge: users.yellowBadge,
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .where(
      and(
        eq(comments.targetType, targetType),
        inArray(comments.targetId, uniqueIds),
        eq(comments.status, "approved"),
        sql`${users.role} != 'banned'`,
      ),
    )
    .orderBy(desc(users.verifiedBadge), desc(users.yellowBadge), asc(comments.createdAt))
    .limit(limit);

  const grouped = new Map<string, FlatCommentRow[]>();
  for (const row of rows) {
    const bucket = grouped.get(row.targetId) ?? [];
    bucket.push(row);
    grouped.set(row.targetId, bucket);
  }

  for (const id of uniqueIds) {
    result[id] = buildCommentTree(grouped.get(id) ?? []);
  }

  return result;
}

export type AdminReportItem = {
  id: string;
  targetType: "review" | "comment";
  targetId: string;
  reason: string;
  details: string | null;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
  reporterUsername: string | null;
  targetSnippet: string;
  targetAuthor: string;
  targetAuthorUsername: string | null;
  targetStatus: string;
  articleSlug: string | null;
  resourceSlug: string | null;
};

export async function listAdminReports(limit = 60): Promise<AdminReportItem[]> {
  const db = await getDb();
  const reportRows = await db
    .select({
      id: contentReports.id,
      targetType: contentReports.targetType,
      targetId: contentReports.targetId,
      reason: contentReports.reason,
      details: contentReports.details,
      status: contentReports.status,
      createdAt: contentReports.createdAt,
      reporterUsername: users.username,
    })
    .from(contentReports)
    .leftJoin(users, eq(contentReports.reporterUserId, users.id))
    .orderBy(
      sql`case when ${contentReports.status} = 'open' then 0 else 1 end`,
      desc(contentReports.createdAt),
    )
    .limit(limit);

  const reviewIds = reportRows.filter((r) => r.targetType === "review").map((r) => r.targetId);
  const commentIds = reportRows.filter((r) => r.targetType === "comment").map((r) => r.targetId);

  const reviewMap = new Map<
    string,
    { body: string; name: string; username: string | null; status: string; resourceSlug: string | null }
  >();
  if (reviewIds.length > 0) {
    const revRows = await db
      .select({
        id: reviews.id,
        body: reviews.body,
        name: reviews.name,
        username: users.username,
        status: reviews.status,
      })
      .from(reviews)
      .leftJoin(users, eq(reviews.userId, users.id))
      .where(inArray(reviews.id, reviewIds));
    for (const r of revRows) {
      reviewMap.set(r.id, {
        body: r.body,
        name: r.name,
        username: r.username,
        status: r.status,
        resourceSlug: null,
      });
    }
  }

  const commentMap = new Map<
    string,
    {
      body: string;
      name: string;
      username: string;
      status: string;
      targetType: string;
      targetId: string;
    }
  >();
  const articleIds = new Set<string>();
  if (commentIds.length > 0) {
    const cRows = await db
      .select({
        id: comments.id,
        body: comments.body,
        status: comments.status,
        targetType: comments.targetType,
        targetId: comments.targetId,
        name: users.name,
        username: users.username,
      })
      .from(comments)
      .innerJoin(users, eq(comments.userId, users.id))
      .where(inArray(comments.id, commentIds));
    for (const c of cRows) {
      commentMap.set(c.id, c);
      if (c.targetType === "article") articleIds.add(c.targetId);
    }
  }

  const articleSlugMap = new Map<string, string>();
  if (articleIds.size > 0) {
    const aRows = await db
      .select({ id: articles.id, slug: articles.slug })
      .from(articles)
      .where(inArray(articles.id, Array.from(articleIds)));
    for (const a of aRows) {
      articleSlugMap.set(a.id, a.slug);
    }
  }

  return reportRows.map((row) => {
    if (row.targetType === "review") {
      const target = reviewMap.get(row.targetId);
      return {
        ...row,
        targetSnippet: target?.body ?? "(Review removed)",
        targetAuthor: target?.name ?? "Unknown",
        targetAuthorUsername: target?.username ?? null,
        targetStatus: target?.status ?? "deleted",
        articleSlug: null,
        resourceSlug: target?.resourceSlug ?? null,
      };
    }

    const commentTarget = commentMap.get(row.targetId);
    const articleSlug =
      commentTarget?.targetType === "article"
        ? (articleSlugMap.get(commentTarget.targetId) ?? null)
        : null;
    return {
      ...row,
      targetSnippet: commentTarget?.body ?? "(Comment removed)",
      targetAuthor: commentTarget?.name ?? "Unknown",
      targetAuthorUsername: commentTarget?.username ?? null,
      targetStatus: commentTarget?.status ?? "deleted",
      articleSlug,
      resourceSlug: null,
    };
  });
}
