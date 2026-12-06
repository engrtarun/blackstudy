import { apiJson, apiOptions } from "@/lib/api/response";
import { AGENT_ENDPOINTS, SITE_DESCRIPTION, SITE_NAME, siteBase } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

/**
 * /api/v1 — the entry point an agent reads first.
 *
 * The public API is read-only. Every endpoint returns JSON over GET, is
 * CORS-open and carries a cache header; writes live behind the signed-in app
 * actions and are deliberately not exposed here.
 */
export async function GET() {
  const base = siteBase();
  return apiJson(
    {
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      version: "1.0.0",
      readOnly: true,
      authentication: "none",
      rateLimit: "120 requests per minute per IP",
      formats: ["application/json", "text/markdown (articles)"],
      entrypoints: {
        openapi: `${base}${AGENT_ENDPOINTS.openapi}`,
        docs: `${base}${AGENT_ENDPOINTS.apiDocs}`,
        mcp: `${base}${AGENT_ENDPOINTS.mcp}`,
        llms: `${base}${AGENT_ENDPOINTS.llms}`,
        rss: `${base}${AGENT_ENDPOINTS.rss}`,
        sitemap: `${base}${AGENT_ENDPOINTS.sitemap}`,
        robots: `${base}${AGENT_ENDPOINTS.robots}`,
      },
      endpoints: [
        { method: "GET", path: "/api/v1/programmes", description: "Every programme in the catalogue." },
        { method: "GET", path: "/api/v1/universities", description: "Universities and boards with subject counts." },
        { method: "GET", path: "/api/v1/subjects", description: "Subjects, filterable by programme, university, semester and query." },
        { method: "GET", path: "/api/v1/subjects/{slug}", description: "One subject with its published resources and syllabus units." },
        { method: "GET", path: "/api/v1/resources", description: "Published notes, papers, videos and reference links." },
        { method: "GET", path: "/api/v1/resources/{slug}", description: "One resource with provenance and link status." },
        { method: "GET", path: "/api/v1/articles", description: "Published community articles." },
        { method: "GET", path: "/api/v1/articles/{slug}", description: "One published article, including Markdown source." },
        { method: "GET", path: "/api/v1/profiles/{username}", description: "Public creator profile: bio, links and published articles." },
        { method: "GET", path: "/api/v1/exams", description: "Exam sessions and papers, in IST." },
        { method: "GET", path: "/api/v1/search?q=...", description: "Search subjects, resources, articles and creators." },
      ],
      notes: [
        "Responses use { data, meta } on success and { error: { code, message } } on failure.",
        "Personal account data (email, phone, password, sessions) is never exposed.",
        "Article Markdown is available at /articles/{slug}/index.md.",
      ],
    },
    undefined,
    { maxAge: 300, sMaxAge: 600 },
  );
}

export const OPTIONS = apiOptions;
