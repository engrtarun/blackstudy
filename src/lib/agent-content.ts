/**
 * Agent-facing representations of published articles.
 *
 * Search engines and AI agents should be able to read BlackStudy without
 * executing JavaScript. Article pages are already server-rendered; these
 * helpers add the two machine-friendly entry points on top:
 *
 *   /llms.txt                                  an index of every article
 *   /articles/<slug>/index.md                  the full article as Markdown
 *
 * Serialization lives here (instead of inside the route handlers) so the
 * output format is deterministic and easy to test.
 */

import { FOUNDER_SENTENCE } from "@/lib/brand";
import { SITE_DESCRIPTION } from "@/lib/seo/site";

export type AgentArticleSummary = {
  slug: string;
  title: string;
  summary: string;
  metaDescription: string | null;
  tags: string[];
  publishedAt: string | null;
  updatedAt: string;
  authorName: string;
  authorUsername: string;
};

export type AgentArticleMarkdown = AgentArticleSummary & {
  content: string;
};

/** Canonical origin for generated URLs, with a local-dev fallback. */
export function resolveSiteBase(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const fallback = new URL(request.url).origin;
  return (configured || fallback).replace(/\/+$/, "");
}

export function articleHtmlUrl(base: string, slug: string): string {
  return `${base.replace(/\/+$/, "")}/articles/${encodeURIComponent(slug)}`;
}

export function articleMarkdownUrl(base: string, slug: string): string {
  return `${articleHtmlUrl(base, slug)}/index.md`;
}

export function articleDescription(
  article: Pick<AgentArticleSummary, "metaDescription" | "summary" | "title">,
  maxLength = 280,
): string {
  const title = oneLine(article.title);
  const source = cleanDescription(article.metaDescription?.trim() || article.summary);
  const cleaned = excerpt(stripLeadingTitle(source, title), maxLength);
  // A summary made only of links (or too short to say anything) reads as spam
  // in a search snippet; the site description is a safer fallback.
  return cleaned.length >= 40 ? cleaned : excerpt(SITE_DESCRIPTION, maxLength);
}

/** Markdown for one published article, with YAML front matter for metadata. */
export function buildArticleMarkdown(article: AgentArticleMarkdown, base: string): string {
  const htmlUrl = articleHtmlUrl(base, article.slug);
  const markdownUrl = articleMarkdownUrl(base, article.slug);
  const authorUrl = `${base.replace(/\/+$/, "")}/u/${encodeURIComponent(article.authorUsername)}`;
  const published = article.publishedAt ?? article.updatedAt;
  const tags = article.tags.map((tag) => yamlString(tag)).join(", ");

  const frontMatter = [
    "---",
    `title: ${yamlString(article.title)}`,
    `description: ${yamlString(articleDescription(article))}`,
    `url: ${yamlString(htmlUrl)}`,
    `markdown: ${yamlString(markdownUrl)}`,
    `author: ${yamlString(article.authorName)}`,
    `author_username: ${yamlString(article.authorUsername)}`,
    `author_url: ${yamlString(authorUrl)}`,
    `published: ${yamlString(published)}`,
    `updated: ${yamlString(article.updatedAt)}`,
    `tags: [${tags}]`,
    "---",
  ].join("\n");

  const body = article.content.replace(/\r\n?/g, "\n").trim();

  return `${frontMatter}\n\n${body}\n`;
}

export type AgentSiteIndex = {
  articles: AgentArticleSummary[];
  subjects: {
    slug: string;
    name: string;
    code: string;
    programme: string;
    semester: number;
    resourceCount: number;
  }[];
  programmes: {
    slug: string;
    name: string;
    subjectCount: number;
    resourceCount: number;
  }[];
  cbseSubjects: { slug: string; name: string; code: string }[];
  cbse10Subjects?: { slug: string; name: string; code: string }[];
};

/**
 * llms.txt index: short, absolute links, Markdown targets first.
 * The file describes the whole site, not only articles, because an agent that
 * arrives here should be able to reach every course and subject in one read.
 */
export function buildLlmsTxt(data: AgentSiteIndex, base: string): string {
  const root = base.replace(/\/+$/, "");
  const lines = [
    "# BlackStudy",
    "",
    "> BlackStudy is a free academic study library for every course it can verify: notes, previous-year papers, videos, books, exam dates and community articles. Pages are server-rendered HTML; articles also have a plain Markdown version. No login is required to read.",
    "",
    FOUNDER_SENTENCE,
    "",
    "## Start here",
    "",
    `- [All courses](${root}/courses)`,
    `- [Subjects](${root}/subjects)`,
    `- [Library](${root}/library)`,
    `- [Exams](${root}/exams)`,
    `- [Articles](${root}/articles)`,
    `- [Developer portal](${root}/developer)`,
    `- [Documentation portal](${root}/docs)`,
    `- [Public API docs](${root}/api-docs)`,
    `- [OpenAPI 3.1](${root}/openapi.json)`,
    `- [MCP endpoint](${root}/mcp)`,
    `- [Creator MCP (authenticated)](${root}/creator-mcp)`,
    `- [RSS feed](${root}/feed.xml)`,
    `- [Atom feed](${root}/atom.xml)`,
    `- [Sitemap](${root}/sitemap.xml)`,
    `- [Robots](${root}/robots.txt)`,
    "",
  ];

  if (data.programmes.length > 0) {
    lines.push("## Courses", "");
    for (const programme of data.programmes) {
      lines.push(
        `- [${escapeLinkLabel(programme.name)}](${root}/courses/${programme.slug}): ${programme.subjectCount} subjects, ${programme.resourceCount} published items.`,
      );
    }
    lines.push("");
  }

  if (data.cbseSubjects.length > 0) {
    lines.push("## Class 12 CBSE", "");
    for (const subject of data.cbseSubjects) {
      lines.push(
        `- [${escapeLinkLabel(subject.name)}](${root}/cbse/class-12/${subject.slug}): CBSE Class 12 ${subject.code}.`,
      );
    }
    lines.push("");
  }

  if (data.cbse10Subjects && data.cbse10Subjects.length > 0) {
    lines.push("## Class 10 CBSE", "");
    for (const subject of data.cbse10Subjects) {
      lines.push(
        `- [${escapeLinkLabel(subject.name)}](${root}/cbse/class-10/${subject.slug}): CBSE Class 10 ${subject.code}.`,
      );
    }
    lines.push("");
  }

  if (data.subjects.length > 0) {
    lines.push("## Subjects", "");
    for (const subject of data.subjects) {
      lines.push(
        `- [${escapeLinkLabel(`${subject.name} (${subject.code})`)}](${root}/subjects/${subject.slug}) ([Markdown](${root}/subjects/${subject.slug}.md)): ${subject.programme}, semester ${subject.semester}, ${subject.resourceCount} published items.`,
      );
    }
    lines.push("");
  }

  lines.push("## Articles", "");
  if (data.articles.length === 0) {
    lines.push("No published articles yet.");
  } else {
    for (const article of data.articles) {
      const label = escapeLinkLabel(article.title);
      const url = articleMarkdownUrl(root, article.slug);
      const description = articleDescription(article, 180);
      lines.push(`- [${label}](${url})${description ? `: ${description}` : ""}`);
    }
  }

  lines.push(
    "",
    "## For agents",
    "",
    `- JSON API: ${root}/api/v1 (read-only, no key, 120 requests/minute per IP; includes /api/v1/papers & /api/v1/questions).`,
    `- OpenAPI 3.1: ${root}/openapi.json. A readable version is at ${root}/api-docs.`,
    `- MCP: POST JSON-RPC 2.0 to ${root}/mcp. Tools: search_catalog, list_programmes, list_universities, list_subjects, get_subject, get_syllabus, get_question_papers, get_resource, download_resource, list_articles, get_article, get_exam_schedule, get_exam_paper, get_paper_solutions, get_solved_questions, get_profile, get_studio_identity, get_site_index.`,
    `- Creator MCP: OAuth 2.1 + PKCE at ${root}/mcp/creator for signed-in authors. Discovery starts at ${root}/.well-known/oauth-authorization-server; setup is documented at ${root}/creator-mcp. Draft first; publishing or scheduling is the user's explicit call and a first article enters moderation.`,
    "- Public pages are server-rendered; clean Markdown is available via `/articles/<slug>.md`, `/subjects/<slug>.md`, `/library/<slug>.md` (or `/index.md`).",
    "- Provenance is explicit. A resource without a verified source says so; do not present it as official.",
    "",
    "## Content policy",
    "",
    `- [About BlackStudy](${root}/about)`,
    `- [Terms of use](${root}/terms)`,
    `- [Privacy policy](${root}/privacy)`,
    `- [Security policy](${root}/security)`,
    "",
  );

  return lines.join("\n");
}

function yamlString(value: string): string {
  // JSON string literals are valid YAML double-quoted scalars and escape every
  // control character that could otherwise break the front matter.
  return JSON.stringify(value);
}

function oneLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Some summaries are pasted embed URLs (`https://www.youtube
 * nocookie.com/embed/...`). Strip full URLs, bare domains that follow a broken
 * paste and any stray markup before the text becomes a snippet or front matter.
 */
function cleanDescription(value: string): string {
  return oneLine(
    value
      .replace(/\bhttps?:\/\/\S+/gi, " ")
      .replace(/\bwww\.\S+/gi, " ")
      .replace(/\b[\w-]+(?:\.[\w-]+)*\.(?:com|be|org|net|in|io|dev)\/\S*/gi, " ")
      .replace(/<[^>]*>/g, " "),
  );
}

/**
 * Auto-generated summaries start with the article title. Repeating it in a
 * one-line description wastes the limited space agents and search snippets get.
 */
function stripLeadingTitle(text: string, title: string): string {
  if (!title || !text.toLowerCase().startsWith(title.toLowerCase())) return text;
  const rest = text
    .slice(title.length)
    .replace(/^[\s.!?:;,"'()[\]\u2013\u2014-]+/, "")
    .trim();
  return rest || text;
}

/**
 * Clips to a complete sentence when possible. Raw excerpts end with an ellipsis
 * mid-word, which reads badly in llms.txt and meta descriptions.
 */
function excerpt(value: string, maxLength: number): string {
  const limit = Math.max(40, maxLength);
  const truncated = value.length > limit;
  const visible = (truncated ? value.slice(0, limit) : value).trimEnd();
  const endsOpen = truncated || /(\.\.\.|\u2026)$/.test(visible);
  if (!endsOpen) return visible;

  const boundary = Math.max(
    visible.lastIndexOf(". "),
    visible.lastIndexOf("! "),
    visible.lastIndexOf("? "),
  );
  if (boundary >= Math.min(visible.length, limit) * 0.45) {
    return visible.slice(0, boundary + 1).trim();
  }

  const withoutEllipsis = visible.replace(/(\.\.\.|\u2026)$/, "").trimEnd();
  const lastSpace = withoutEllipsis.lastIndexOf(" ");
  const core = lastSpace > 0 ? withoutEllipsis.slice(0, lastSpace) : withoutEllipsis;
  return `${core.trimEnd()}...`;
}

function escapeLinkLabel(value: string): string {
  return oneLine(value).replace(/([\\[\]])/g, "\\$1");
}
