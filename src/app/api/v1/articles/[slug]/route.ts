import { getArticleBySlug } from "@/db/article-queries";
import { getCommentTreesForTargets, type CommentNode } from "@/db/discussion-queries";
import { apiError, apiJson, apiOptions, apiRateLimit } from "@/lib/api/response";
import { publicArticle } from "@/lib/api/serialize";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

function serializeCommentNode(node: CommentNode): Record<string, unknown> {
  return {
    id: node.id,
    body: node.body,
    createdAt: node.createdAt,
    author: {
      name: node.author.name,
      username: node.author.username,
      avatarUrl: node.author.avatarUrl,
      verified: node.author.verifiedBadge,
      html: `/u/${node.author.username}`,
    },
    replies: node.replies.map(serializeCommentNode),
  };
}

export async function GET(_request: Request, context: { params: Params }) {
  const limited = await apiRateLimit("api:v1:article");
  if (limited) return limited;

  const { slug } = await context.params;
  const article = await getArticleBySlug(slug);
  if (!article || article.status !== "published") {
    return apiError(404, "not_found", "No published article with that slug.");
  }

  const threads = await getCommentTreesForTargets({
    targetType: "article",
    targetIds: [article.id],
  });
  const bundle = threads[article.id] ?? { nodes: [], totalCount: 0 };

  return apiJson({
    ...publicArticle(article, { content: true }),
    comments: {
      total: bundle.totalCount,
      items: bundle.nodes.map(serializeCommentNode),
    },
  });
}

export const OPTIONS = apiOptions;
