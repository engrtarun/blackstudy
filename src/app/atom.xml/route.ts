import { listArticles } from "@/db/article-queries";
import { listPublicSubjects } from "@/db/catalog-queries";
import { listResources } from "@/db/queries";
import { absoluteUrl, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
}

/**
 * /atom.xml — Atom 1.0 feed uniting newly published articles, verified study
 * resources, and recently updated subjects so feed readers & bots see every delta.
 */
export async function GET() {
  const [articlesRes, resourcesRes, subjectsRes] = await Promise.all([
    listArticles({ pageSize: 25 }),
    listResources({ pageSize: 25, sort: "newest" }),
    listPublicSubjects({ pageSize: 20 }),
  ]);

  type Entry = {
    id: string;
    title: string;
    url: string;
    updated: string;
    summary: string;
    author: string;
    categories: string[];
  };

  const entries: Entry[] = [
    ...articlesRes.items.map((a) => ({
      id: absoluteUrl(`/articles/${a.slug}`),
      title: a.title,
      url: absoluteUrl(`/articles/${a.slug}`),
      updated: a.updatedAt || a.publishedAt || a.createdAt,
      summary: a.metaDescription || a.summary,
      author: a.author.name,
      categories: ["article", ...a.tags],
    })),
    ...resourcesRes.items.map((r) => ({
      id: absoluteUrl(`/library/${r.slug}`),
      title: `${r.title} (${r.subject.code})`,
      url: absoluteUrl(`/library/${r.slug}`),
      updated: r.updatedAt || r.createdAt,
      summary: r.description,
      author: r.sourcePublisher || r.contributorName,
      categories: [r.kind, r.subject.programme, ...r.tags],
    })),
    ...subjectsRes.items.map((s) => ({
      id: absoluteUrl(`/subjects/${s.slug}`),
      title: `${s.name} (${s.code}) — ${s.programme}`,
      url: absoluteUrl(`/subjects/${s.slug}`),
      updated: s.updatedAt || s.createdAt,
      summary: s.description,
      author: s.university ?? s.programme,
      categories: ["subject", s.programme],
    })),
  ]
    .sort((a, b) => b.updated.localeCompare(a.updated))
    .slice(0, 60);

  const feedUpdated = entries[0]?.updated ?? new Date().toISOString();
  const selfUrl = absoluteUrl("/atom.xml");
  const siteUrl = absoluteUrl("/");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `  <id>${escapeXml(siteUrl)}</id>`,
    `  <title>${escapeXml(SITE_NAME)} Updates</title>`,
    `  <subtitle>${escapeXml(SITE_DESCRIPTION)}</subtitle>`,
    `  <link href="${escapeXml(siteUrl)}" />`,
    `  <link href="${escapeXml(selfUrl)}" rel="self" type="application/atom+xml" />`,
    `  <updated>${new Date(feedUpdated).toISOString()}</updated>`,
    ...entries.map((entry) =>
      [
        "  <entry>",
        `    <id>${escapeXml(entry.id)}</id>`,
        `    <title>${escapeXml(entry.title)}</title>`,
        `    <link href="${escapeXml(entry.url)}" rel="alternate" />`,
        `    <updated>${new Date(entry.updated).toISOString()}</updated>`,
        `    <author><name>${escapeXml(entry.author)}</name></author>`,
        `    <summary>${escapeXml(entry.summary)}</summary>`,
        ...entry.categories
          .slice(0, 8)
          .map((cat) => `    <category term="${escapeXml(cat)}" />`),
        "  </entry>",
      ].join("\n"),
    ),
    "</feed>",
    "",
  ].join("\n");

  return new Response(xml, {
    headers: {
      "content-type": "application/atom+xml; charset=utf-8",
      "cache-control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
