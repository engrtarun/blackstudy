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
      formats: ["application/json", "text/markdown (articles, subjects, library items)"],
      entrypoints: {
        openapi: `${base}${AGENT_ENDPOINTS.openapi}`,
        docs: `${base}${AGENT_ENDPOINTS.apiDocs}`,
        mcp: `${base}${AGENT_ENDPOINTS.mcp}`,
        llms: `${base}${AGENT_ENDPOINTS.llms}`,
        rss: `${base}${AGENT_ENDPOINTS.rss}`,
        atom: `${base}${AGENT_ENDPOINTS.atom}`,
        sitemap: `${base}${AGENT_ENDPOINTS.sitemap}`,
        robots: `${base}${AGENT_ENDPOINTS.robots}`,
      },
      endpoints: [
        { method: "GET", path: "/api/v1/programmes", description: "Every programme in the catalogue." },
        { method: "GET", path: "/api/v1/universities", description: "Universities and boards with subject counts." },
        { method: "GET", path: "/api/v1/subjects", description: "Subjects, filterable by programme, university, semester and query." },
        { method: "GET", path: "/api/v1/subjects/{slug}", description: "One subject with resources, syllabus units, solved questions, and solutions." },
        { method: "GET", path: "/api/v1/resources", description: "Published notes, papers, videos and reference links (cursor & page pagination)." },
        { method: "GET", path: "/api/v1/resources/{slug}", description: "One resource with provenance, solutions, and approved reviews." },
        { method: "GET", path: "/api/v1/papers", description: "Previous-year question papers paired with marking schemes & worked solutions." },
        { method: "GET", path: "/api/v1/questions", description: "Solved exam questions filterable by subject, marks, examYear, and unit." },
        { method: "GET", path: "/api/v1/articles", description: "Published community articles." },
        { method: "GET", path: "/api/v1/articles/{slug}", description: "One published article with Markdown source and approved discussion comments." },
        { method: "GET", path: "/api/v1/profiles/{username}", description: "Public creator profile: avatar, bio, articles, comments and reviews." },
        { method: "GET", path: "/api/v1/exams", description: "Exam sessions and papers across BCA and CBSE boards, in IST." },
        { method: "GET", path: "/api/v1/search", description: "Search subjects, resources, articles and creators with optional programme/university/semester/subject filters." },
        { method: "GET", path: "/api/v1/skills", description: "Public downloadable agent skills registry." },
      ],
      notes: [
        "Responses use { data, meta } on success and { error: { code, message } } on failure.",
        "Personal account data (email, phone, password, sessions) is never exposed.",
        "Clean Markdown is available at /articles/{slug}.md, /subjects/{slug}.md, and /library/{slug}.md (or /index.md).",
      ],
    },
    undefined,
    { maxAge: 300, sMaxAge: 600 },
  );
}

export const OPTIONS = apiOptions;
