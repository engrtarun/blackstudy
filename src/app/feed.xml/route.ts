import { listArticles } from "@/db/article-queries";
import { listPublicSubjects } from "@/db/catalog-queries";
import { listResources } from "@/db/queries";
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

/**
 * /feed.xml — RSS 2.0 combining published articles, newly published study
 * resources, and updated subject syllabi so subscribers see every catalog update.
 */
export async function GET() {
  const [articlesRes, resourcesRes, subjectsRes] = await Promise.all([
    listArticles({ pageSize: 25 }),
    listResources({ pageSize: 25, sort: "newest" }),
    listPublicSubjects({ pageSize: 20 }),
  ]);

  const feedUrl = absoluteUrl("/feed.xml");
  const siteUrl = absoluteUrl("/");

  type RssItem = {
    title: string;
    url: string;
    description: string;
    date: string;
    creator: string;
    categories: string[];
  };

  const combined: RssItem[] = [
    ...articlesRes.items.map((article) => ({
      title: article.title,
      url: absoluteUrl(`/articles/${article.slug}`),
      description: article.metaDescription || article.summary,
      date: article.updatedAt || article.publishedAt || article.createdAt,
      creator: article.author.name,
      categories: ["article", ...article.tags],
    })),
    ...resourcesRes.items.map((resource) => ({
      title: `${resource.title} (${resource.subject.code})`,
      url: absoluteUrl(`/library/${resource.slug}`),
      description: resource.description,
      date: resource.updatedAt || resource.createdAt,
      creator: resource.sourcePublisher || resource.contributorName,
      categories: [resource.kind, resource.subject.programme, ...resource.tags],
    })),
    ...subjectsRes.items.map((subject) => ({
      title: `${subject.name} (${subject.code}) — ${subject.programme}`,
      url: absoluteUrl(`/subjects/${subject.slug}`),
      description: subject.description,
      date: subject.updatedAt || subject.createdAt,
      creator: subject.university ?? subject.programme,
      categories: ["subject", subject.programme],
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 60);

  const lastBuild = combined[0]?.date ?? null;

  const entries = combined
    .map((item) =>
      [
        "    <item>",
        `      <title>${escapeXml(item.title)}</title>`,
        `      <link>${escapeXml(item.url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(item.url)}</guid>`,
        `      <description>${escapeXml(item.description)}</description>`,
        `      <pubDate>${new Date(item.date).toUTCString()}</pubDate>`,
        "      <author>noreply@blackstudy.pages.dev</author>",
        `      <dc:creator>${escapeXml(item.creator)}</dc:creator>`,
        ...item.categories.slice(0, 8).map((tag) => `      <category>${escapeXml(tag)}</category>`),
        "    </item>",
      ].join("\n"),
    )
    .join("\n");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    `    <title>${escapeXml(SITE_NAME)} catalog &amp; articles</title>`,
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
