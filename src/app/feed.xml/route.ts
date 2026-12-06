import { listArticles } from "@/db/article-queries";
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

/**
 * /feed.xml — RSS 2.0 for published articles.
 *
 * The full article body is not duplicated in the feed: readers get the summary
 * and a canonical link, and the Markdown version is advertised through the
 * `alternate` relation in llms.txt and the API.
 */
export async function GET() {
  const { items } = await listArticles({ pageSize: 50 });
  const feedUrl = absoluteUrl("/feed.xml");
  const siteUrl = absoluteUrl("/");

  const lastBuild = items.reduce<string | null>((latest, article) => {
    const stamp = article.updatedAt || article.publishedAt;
    if (!stamp) return latest;
    return !latest || stamp > latest ? stamp : latest;
  }, null);

  const entries = items
    .map((article) => {
      const url = absoluteUrl(`/articles/${article.slug}`);
      const published = article.publishedAt ?? article.createdAt;
      return [
        "    <item>",
        `      <title>${escapeXml(article.title)}</title>`,
        `      <link>${escapeXml(url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
        `      <description>${escapeXml(article.metaDescription || article.summary)}</description>`,
        `      <pubDate>${new Date(published).toUTCString()}</pubDate>`,
        "      <author>noreply@blackstudy.pages.dev</author>",
        `      <dc:creator>${escapeXml(article.author.name)}</dc:creator>`,
        ...article.tags.map((tag) => `      <category>${escapeXml(tag)}</category>`),
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    `    <title>${escapeXml(SITE_NAME)} articles</title>`,
    `    <link>${escapeXml(siteUrl)}</link>`,
    `    <description>${escapeXml(SITE_DESCRIPTION)}</description>`,
    "    <language>en-in</language>",
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    ...(lastBuild ? [`    <lastBuildDate>${new Date(lastBuild).toUTCString()}</lastBuildDate>`] : []),
    entries,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");

  return new Response(xml, {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
      "x-content-type-options": "nosniff",
    },
  });
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // Strip control characters that are illegal in XML 1.0.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}
