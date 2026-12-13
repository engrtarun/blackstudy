/**
 * One place for the public origin, crawler policy and machine-readable route
 * names. Keeping these constants together means robots.txt, sitemap.xml,
 * llms.txt, RSS, OpenAPI and MCP all describe the same site.
 */

export const SITE_NAME = "BlackStudy";
export const SITE_TAGLINE = "Free notes, papers and videos for every course.";
export const SITE_DESCRIPTION =
  "BlackStudy is a shared academic study library: notes, previous-year papers, videos, books and exam dates for BCA, CBSE Class 12 and other programmes. Free, no login.";

/** Canonical public origin, without a trailing slash. */
export function siteBase(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** Absolute URL for a site-relative path. Query strings are preserved. */
export function absoluteUrl(path = "/"): string {
  const base = siteBase();
  if (/^https?:\/\//i.test(path)) return path;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Paths that must never appear in search results. These are conventions, not
 * authentication: every private route also checks a session on the server.
 */
export const PRIVATE_PATHS = [
  "/admin",
  "/admin/",
  "/api/",
  "/bookmarks",
  "/dashboard",
  "/write",
  "/login",
  "/signup",
  "/u/*/settings",
] as const;

/**
 * Crawlers that fetch pages to answer a user's search or browse request.
 * Allowing these is a discovery decision, not a training licence.
 */
export const SEARCH_CRAWLERS = [
  "*",
  "Googlebot",
  "Bingbot",
  "DuckDuckBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Claude-SearchBot",
  "Claude-User",
  "Perplexity-User",
] as const;

/**
 * Crawlers whose primary purpose is building model-training corpora. They are
 * listed separately so a future owner decision can flip one switch without
 * accidentally removing Search access.
 */
export const AI_TRAINING_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "Google-Extended",
  "CCBot",
  "Applebot-Extended",
  "Bytespider",
  "meta-externalagent",
] as const;

/**
 * Training is opt-in. Set `AI_TRAINING_CRAWLERS=allow` in the Worker vars only
 * after the content/licensing decision is recorded in docs/CONTENT-POLICY.md.
 */
export function trainingCrawlersAllowed(): boolean {
  return (process.env.AI_TRAINING_CRAWLERS ?? "").trim().toLowerCase() === "allow";
}

/** Human-readable crawler registry used by docs and the admin health page. */
export const CRAWLER_REGISTRY = [
  { userAgent: "Googlebot", owner: "Google", purpose: "search", policy: "allow" },
  { userAgent: "Bingbot", owner: "Microsoft", purpose: "search", policy: "allow" },
  { userAgent: "OAI-SearchBot", owner: "OpenAI", purpose: "ai-search", policy: "allow" },
  { userAgent: "ChatGPT-User", owner: "OpenAI", purpose: "user-fetch", policy: "allow" },
  { userAgent: "GPTBot", owner: "OpenAI", purpose: "training", policy: "env" },
  { userAgent: "Claude-SearchBot", owner: "Anthropic", purpose: "ai-search", policy: "allow" },
  { userAgent: "Claude-User", owner: "Anthropic", purpose: "user-fetch", policy: "allow" },
  { userAgent: "ClaudeBot", owner: "Anthropic", purpose: "training", policy: "env" },
  { userAgent: "PerplexityBot", owner: "Perplexity", purpose: "ai-search", policy: "allow" },
  { userAgent: "Perplexity-User", owner: "Perplexity", purpose: "user-fetch", policy: "allow" },
] as const;

/** Public machine-readable endpoints advertised in llms.txt and OpenAPI. */
export const AGENT_ENDPOINTS = {
  developer: "/developer",
  docs: "/docs",
  openapi: "/openapi.json",
  apiDocs: "/api-docs",
  api: "/api/v1",
  mcp: "/mcp",
  llms: "/llms.txt",
  rss: "/feed.xml",
  atom: "/atom.xml",
  sitemap: "/sitemap.xml",
  robots: "/robots.txt",
  indexNowKey: "/indexnow-key.txt",
} as const;

/**
 * Route registry for static pages. `lastModified` is the last editorial review,
 * not the build time; changing copy should update it deliberately.
 */
export const STATIC_SEO_ROUTES = [
  { path: "/", changeFrequency: "weekly", priority: 1, lastModified: "2026-12-06" },
  { path: "/feed", changeFrequency: "daily", priority: 0.9, lastModified: "2026-12-13" },
  { path: "/courses", changeFrequency: "weekly", priority: 0.9, lastModified: "2026-12-06" },
  { path: "/subjects", changeFrequency: "weekly", priority: 0.8, lastModified: "2026-12-06" },
  { path: "/library", changeFrequency: "daily", priority: 0.9, lastModified: "2026-12-06" },
  { path: "/articles", changeFrequency: "daily", priority: 0.9, lastModified: "2026-12-06" },
  { path: "/exams", changeFrequency: "daily", priority: 0.9, lastModified: "2026-12-06" },
  { path: "/calendar", changeFrequency: "monthly", priority: 0.7, lastModified: "2026-12-11" },
  { path: "/notes", changeFrequency: "weekly", priority: 0.8, lastModified: "2026-12-06" },
  { path: "/papers", changeFrequency: "weekly", priority: 0.8, lastModified: "2026-12-06" },
  { path: "/videos", changeFrequency: "weekly", priority: 0.7, lastModified: "2026-12-06" },
  { path: "/resources", changeFrequency: "weekly", priority: 0.7, lastModified: "2026-12-06" },
  { path: "/reviews", changeFrequency: "daily", priority: 0.6, lastModified: "2026-12-06" },
  { path: "/subscription", changeFrequency: "monthly", priority: 0.5, lastModified: "2026-12-07" },
  { path: "/contribute", changeFrequency: "monthly", priority: 0.6, lastModified: "2026-12-06" },
  { path: "/about", changeFrequency: "monthly", priority: 0.4, lastModified: "2026-12-06" },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.3, lastModified: "2026-12-06" },
  { path: "/terms", changeFrequency: "yearly", priority: 0.3, lastModified: "2026-12-06" },
  { path: "/security", changeFrequency: "yearly", priority: 0.3, lastModified: "2026-12-06" },
  { path: "/api-docs", changeFrequency: "monthly", priority: 0.5, lastModified: "2026-12-06" },
  { path: "/developer", changeFrequency: "weekly", priority: 0.6, lastModified: "2026-12-06" },
  { path: "/creator-mcp", changeFrequency: "weekly", priority: 0.6, lastModified: "2026-12-07" },
  { path: "/docs", changeFrequency: "weekly", priority: 0.6, lastModified: "2026-12-06" },
] as const;
