import { getPublishedArticleMarkdownBySlug } from "@/db/article-queries";
import { buildArticleMarkdown, resolveSiteBase } from "@/lib/agent-content";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

/**
 * /articles/<slug>/index.md — the full published article as Markdown.
 *
 * `articles.content` is the Markdown source of record (the editor converts it
 * to Tiptap JSON for rendering), so this route serves the author's original
 * text with YAML front matter instead of scraping HTML back into Markdown.
 */
export async function GET(request: Request, ctx: { params: Params }) {
  const { slug } = await ctx.params;
  const base = resolveSiteBase(request);
  const article = await getPublishedArticleMarkdownBySlug(slug);

  if (!article) {
    return new Response("Article not found.\n", {
      status: 404,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  }

  return new Response(buildArticleMarkdown(article, base), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
      "link": `<${base}/articles/${encodeURIComponent(article.slug)}>; rel="canonical"`,
      "x-content-type-options": "nosniff",
    },
  });
}
