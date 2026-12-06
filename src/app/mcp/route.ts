import {
  getSyllabusUnits,
  listProgrammeSummaries,
  listPublicPapersWithSolutions,
  listPublicSolvedQuestions,
  listPublicSubjects,
  listUniversitySummaries,
} from "@/db/catalog-queries";
import { getArticleBySlug, getPublicProfileByUsername, listArticles } from "@/db/article-queries";
import { getResourceBySlug, getSubjectBySlug, listResources } from "@/db/queries";
import { getExamData } from "@/db/site-queries";
import { apiRateLimit } from "@/lib/api/response";
import {
  publicArticle,
  publicProfile,
  publicResource,
  publicSubject,
} from "@/lib/api/serialize";
import { CBSE_CLASS10_SUBJECT_ROUTES, CBSE_SUBJECT_ROUTES } from "@/lib/cbse-routes";
import { CBSE_PROGRAMME, CLASS10_PROGRAMME } from "@/lib/courses";
import { siteBase } from "@/lib/seo/site";
import { rankResourcesByRelevance, rankSubjectsByRelevance } from "@/lib/search-intelligence";
import { logSearchQuery } from "@/lib/search-telemetry";

export const dynamic = "force-dynamic";

/**
 * /mcp — a read-only Model Context Protocol server over Streamable HTTP.
 *
 * Design choices follow the Cloudflare MCP guidance and the 2026-07-28 MCP
 * spec: one POST endpoint, JSON-RPC 2.0, no sessions, no writes, no admin
 * surface, accurate input schemas and a cap on response size.
 *
 * The endpoint is intentionally dual-era. Modern clients (2026-07-28) use
 * `server/discover`, per-request `_meta`, the `MCP-Protocol-Version` /
 * `Mcp-Method` / `Mcp-Name` headers and `resultType`. Legacy clients still get
 * the `initialize` handshake and `ping`, because a stateless endpoint cannot
 * know which era a bare request belongs to until it reads the request.
 *
 * Clients that only need JSON can call this directly:
 *   POST /mcp  {"jsonrpc":"2.0","id":1,"method":"tools/list"}
 */

type JsonRpcId = string | number | null;

type JsonRpcRequest = {
  jsonrpc: "2.0";
  id?: JsonRpcId;
  method: string;
  params?: Record<string, unknown>;
};

const SERVER_INFO = {
  name: "blackstudy",
  version: "1.0.0",
  title: "BlackStudy academic catalog",
};

const PROTOCOL_VERSION_KEY = "io.modelcontextprotocol/protocolVersion";
const CLIENT_CAPABILITIES_KEY = "io.modelcontextprotocol/clientCapabilities";
const SERVER_INFO_KEY = "io.modelcontextprotocol/serverInfo";

const CURRENT_PROTOCOL_VERSION = "2026-07-28";
const LEGACY_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18"] as const;
const SUPPORTED_PROTOCOL_VERSIONS: string[] = [
  CURRENT_PROTOCOL_VERSION,
  ...LEGACY_PROTOCOL_VERSIONS,
];

const INSTRUCTIONS =
  "Read-only academic catalog for BCA, CBSE Class 12 and other programmes. Use search_catalog first, then get_subject or get_resource. Never expect write tools.";

/** Spec-defined protocol error codes. */
const HEADER_MISMATCH = -32020;
const UNSUPPORTED_PROTOCOL_VERSION = -32022;

/** Application error outside the JSON-RPC reserved range (2026-07-28 rules). */
const RATE_LIMITED = -1001;

const CACHE_TTL_MS = 3_600_000;

const TOOLS = [
  {
    name: "search_catalog",
    title: "Search the study catalog",
    description:
      "Search published subjects, notes, papers, videos, links and community articles, optionally filtered by programme, university, semester or subject.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 2, maxLength: 80, description: "Search text, e.g. \"DBMS\" or \"Normalisation\"." },
        programme: { type: "string", maxLength: 80 },
        university: { type: "string", maxLength: 120 },
        semester: { type: "integer", minimum: 1, maximum: 20 },
        subject: { type: "string", maxLength: 80 },
      },
      required: ["query"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "list_programmes",
    title: "List programmes",
    description: "Every programme in the catalog, with subject/resource counts and university names.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "list_universities",
    title: "List universities and boards",
    description: "Universities/boards with the number of programmes, subjects and semesters they cover.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "list_subjects",
    title: "List subjects",
    description: "Subjects, filterable by programme, university, semester or a text query.",
    inputSchema: {
      type: "object",
      properties: {
        programme: { type: "string", maxLength: 80 },
        university: { type: "string", maxLength: 120 },
        semester: { type: "integer", minimum: 1, maximum: 20 },
        query: { type: "string", maxLength: 80 },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_subject",
    title: "Get one subject",
    description:
      "One subject with its published study material, syllabus URL and syllabus units. Use the slug from list_subjects.",
    inputSchema: {
      type: "object",
      properties: { slug: { type: "string", description: "Subject slug, e.g. \"dbms\"." } },
      required: ["slug"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_syllabus",
    title: "Get a subject syllabus",
    description:
      "Official syllabus units for a subject, versioned by academic year. Returns an empty list when no units have been verified yet; it does not invent a syllabus.",
    inputSchema: {
      type: "object",
      properties: { subject: { type: "string", description: "Subject slug." } },
      required: ["subject"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_question_papers",
    title: "Get question papers",
    description: "Published previous-year papers, filterable by subject, programme and academic year.",
    inputSchema: {
      type: "object",
      properties: {
        subject: { type: "string", maxLength: 80 },
        programme: { type: "string", maxLength: 80 },
        year: { type: "integer", minimum: 2000, maximum: 2100 },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_resource",
    title: "Get one study resource",
    description: "A note, paper, video or reference link with provenance, licence and link status.",
    inputSchema: {
      type: "object",
      properties: { slug: { type: "string" } },
      required: ["slug"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "list_articles",
    title: "List community articles",
    description: "Published community articles, newest first.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", maxLength: 80 },
        subject: { type: "string", maxLength: 80 },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 10 },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_article",
    title: "Get one article",
    description: "One published article with its full Markdown body.",
    inputSchema: {
      type: "object",
      properties: { slug: { type: "string" } },
      required: ["slug"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_exam_schedule",
    title: "Get exam dates",
    description:
      "Exam sessions and papers with dates in IST, optional programme filter. Only dates recorded from an official date sheet are returned.",
    inputSchema: {
      type: "object",
      properties: { programme: { type: "string", maxLength: 80 } },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_paper_solutions",
    title: "Get previous-year papers and mapped solutions",
    description: "Published question papers paired with official marking schemes, worked PDFs, or walkthrough links.",
    inputSchema: {
      type: "object",
      properties: {
        subject: { type: "string", maxLength: 80 },
        programme: { type: "string", maxLength: 80 },
        examYear: { type: "integer", minimum: 1990, maximum: 2100 },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 10 },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_solved_questions",
    title: "Get exam-style solved questions",
    description: "Solved university questions with step-by-step Markdown answers filterable by subject slug, marks (2/5/10), year, or query.",
    inputSchema: {
      type: "object",
      properties: {
        subject: { type: "string", maxLength: 80 },
        programme: { type: "string", maxLength: 80 },
        marks: { type: "integer", minimum: 1, maximum: 100 },
        examYear: { type: "integer", minimum: 1990, maximum: 2100 },
        query: { type: "string", maxLength: 80 },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 10 },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_profile",
    title: "Get public creator profile",
    description: "Read-only public creator profile: avatar DP, bio, social links, published articles, approved comments, and reviews (zero private/personal fields).",
    inputSchema: {
      type: "object",
      properties: { username: { type: "string", maxLength: 30 } },
      required: ["username"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_site_index",
    title: "Get the machine-readable site index",
    description: "Links to the sitemap, RSS, llms.txt, OpenAPI document and public API.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
] as const;

export async function POST(request: Request) {
  const badOrigin = validateOrigin(request);
  if (badOrigin) return badOrigin;

  const limited = await apiRateLimit("mcp:tools", 60, 60);
  if (limited) {
    return rpcError(null, RATE_LIMITED, "Rate limit exceeded. Retry after the window.", undefined, 429, {
      "retry-after": "60",
    });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }

  if (Array.isArray(payload)) {
    return rpcError(null, -32600, "Batch requests are not supported; send one JSON-RPC object.");
  }
  if (!isRequest(payload)) {
    return rpcError(null, -32600, "Invalid Request");
  }

  const { id, method, params } = payload;
  const meta = isRecord(params?._meta) ? params._meta : undefined;
  const bodyVersion =
    typeof meta?.[PROTOCOL_VERSION_KEY] === "string"
      ? (meta[PROTOCOL_VERSION_KEY] as string)
      : undefined;
  const headerVersion = request.headers.get("mcp-protocol-version") ?? undefined;

  const versionError = validateVersion(bodyVersion, headerVersion);
  if (versionError) return versionError(id);

  if (method.startsWith("notifications/")) {
    return new Response(null, { status: 202, headers: corsHeaders() });
  }

  const modern = bodyVersion === CURRENT_PROTOCOL_VERSION;

  if (bodyVersion && !isRecord(meta?.[CLIENT_CAPABILITIES_KEY])) {
    return rpcError(
      id,
      -32602,
      `Invalid params: _meta must include ${CLIENT_CAPABILITIES_KEY} when a protocol version is declared.`,
      undefined,
      400,
    );
  }

  const headerError = validateRequestHeaders(request, method, params, modern);
  if (headerError) return headerError(id);

  if (method === "server/discover") {
    return rpcResult(id, {
      supportedVersions: SUPPORTED_PROTOCOL_VERSIONS,
      capabilities: { tools: { listChanged: false } },
      instructions: INSTRUCTIONS,
      ttlMs: CACHE_TTL_MS,
      cacheScope: "public",
    });
  }

  if (method === "initialize" && !modern) {
    const requested = typeof params?.protocolVersion === "string" ? params.protocolVersion : undefined;
    const negotiated =
      requested && (LEGACY_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
        ? requested
        : LEGACY_PROTOCOL_VERSIONS[0];
    return rpcResult(id, {
      protocolVersion: negotiated,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
      instructions: INSTRUCTIONS,
    });
  }

  if (method === "ping" && !modern) {
    return rpcResult(id, {});
  }

  if (method === "tools/list") {
    return rpcResult(id, {
      tools: TOOLS,
      ttlMs: CACHE_TTL_MS,
      cacheScope: "public",
    });
  }

  if (method === "tools/call") {
    const name = typeof params?.name === "string" ? params.name : "";
    const args = isRecord(params?.arguments) ? params.arguments : {};
    const tool = TOOLS.find((item) => item.name === name);
    if (!tool) {
      return rpcError(id, -32602, `Unknown tool: ${name}`);
    }

    try {
      const data = await callTool(name, args);
      return rpcResult(id, {
        content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
        structuredContent: data,
        isError: false,
      });
    } catch (error) {
      const message = error instanceof ToolInputError ? error.message : "Tool failed.";
      return rpcResult(id, {
        content: [{ type: "text", text: message }],
        isError: true,
      });
    }
  }

  return rpcError(id, -32601, `Method not found: ${method}`, undefined, modern ? 404 : 200);
}

export function GET() {
  return new Response("MCP endpoint. Send JSON-RPC 2.0 over POST.", {
    status: 405,
    headers: { ...corsHeaders(), allow: "POST, OPTIONS", "content-type": "text/plain; charset=utf-8" },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

/**
 * The transport requires Origin validation to stop DNS rebinding. This is a
 * public, read-only endpoint, so any valid http(s) origin is accepted; only a
 * malformed or non-web origin is rejected.
 */
function validateOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  try {
    const url = new URL(origin);
    if (url.protocol === "http:" || url.protocol === "https:") return null;
  } catch {
    // fall through
  }
  return rpcError(null, -32600, "Invalid Origin header.", undefined, 403);
}

function validateVersion(
  bodyVersion: string | undefined,
  headerVersion: string | undefined,
): ((id: JsonRpcId | undefined) => Response) | null {
  const unsupported = (requested: string) => (id: JsonRpcId | undefined) =>
    rpcError(
      id,
      UNSUPPORTED_PROTOCOL_VERSION,
      "Unsupported protocol version",
      { supported: SUPPORTED_PROTOCOL_VERSIONS, requested },
      400,
    );

  if (bodyVersion && !SUPPORTED_PROTOCOL_VERSIONS.includes(bodyVersion)) {
    return unsupported(bodyVersion);
  }
  if (headerVersion && !SUPPORTED_PROTOCOL_VERSIONS.includes(headerVersion)) {
    return unsupported(headerVersion);
  }
  if (bodyVersion && !headerVersion) {
    return (id) =>
      rpcError(
        id,
        HEADER_MISMATCH,
        "Header mismatch: MCP-Protocol-Version is required when _meta declares a protocol version.",
        undefined,
        400,
      );
  }
  if (bodyVersion && headerVersion && bodyVersion !== headerVersion) {
    return (id) =>
      rpcError(
        id,
        HEADER_MISMATCH,
        `Header mismatch: MCP-Protocol-Version '${headerVersion}' does not match body value '${bodyVersion}'.`,
        undefined,
        400,
      );
  }
  if (!bodyVersion && headerVersion === CURRENT_PROTOCOL_VERSION) {
    return (id) =>
      rpcError(
        id,
        HEADER_MISMATCH,
        "Header mismatch: _meta.io.modelcontextprotocol/protocolVersion is required for 2026-07-28 requests.",
        undefined,
        400,
      );
  }
  return null;
}

/**
 * `Mcp-Method` is required on every modern request and `Mcp-Name` on every
 * modern `tools/call`. When a header is present its value must match the body,
 * so an intermediate proxy cannot route on one value while the server reads
 * another. Legacy clients did not define these headers and are left alone.
 */
function validateRequestHeaders(
  request: Request,
  method: string,
  params: Record<string, unknown> | undefined,
  modern: boolean,
): ((id: JsonRpcId | undefined) => Response) | null {
  const mismatch = (message: string) => (id: JsonRpcId | undefined) =>
    rpcError(id, HEADER_MISMATCH, `Header mismatch: ${message}`, undefined, 400);

  const methodHeader = request.headers.get("mcp-method");
  if (methodHeader !== null && methodHeader !== method) {
    return mismatch(`Mcp-Method '${methodHeader}' does not match body value '${method}'.`);
  }
  if (modern && methodHeader === null) {
    return mismatch("Mcp-Method header is required.");
  }

  if (method === "tools/call") {
    const bodyName = typeof params?.name === "string" ? params.name : undefined;
    const nameHeader = request.headers.get("mcp-name");
    if (nameHeader !== null && bodyName !== undefined) {
      const decoded = decodeHeaderValue(nameHeader);
      if (decoded !== bodyName) {
        return mismatch(`Mcp-Name '${decoded}' does not match body value '${bodyName}'.`);
      }
    }
    if (modern && nameHeader === null) {
      return mismatch("Mcp-Name header is required for tools/call.");
    }
  }

  return null;
}

/** Decode the `=?base64?…?=` sentinel used for non-ASCII header values. */
function decodeHeaderValue(value: string): string {
  if (!value.startsWith("=?base64?") || !value.endsWith("?=")) return value;
  try {
    return atob(value.slice("=?base64?".length, -"?=".length));
  } catch {
    return value;
  }
}

class ToolInputError extends Error {}

async function callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  switch (name) {
    case "search_catalog": {
      const query = requiredString(args, "query", 80);
      if (query.length < 2) throw new ToolInputError("query must be at least 2 characters.");
      const programme = optionalString(args, "programme", 80);
      const university = optionalString(args, "university", 120);
      const semester = optionalInt(args, "semester", 1, 20);
      const subject = optionalString(args, "subject", 80);
      const [resources, articles, subjects] = await Promise.all([
        listResources({ q: query, programme, university, semester, subject, pageSize: 15 }),
        listArticles({ q: query, subject, pageSize: 5 }),
        listPublicSubjects({ q: query, programme, university, semester, pageSize: 15 }),
      ]);
      const rankedSubjects = rankSubjectsByRelevance(subjects.items, query).slice(0, 5);
      const rankedResources = rankResourcesByRelevance(resources.items, query).slice(0, 5);
      void logSearchQuery({
        query,
        resultCount: subjects.total + resources.total + articles.total,
        scope: "mcp",
      });
      return {
        query,
        filters: { programme: programme ?? null, university: university ?? null, semester: semester ?? null, subject: subject ?? null },
        subjects: rankedSubjects.map((item) => publicSubject(item, item)),
        resources: rankedResources.map((resource) => publicResource(resource)),
        articles: articles.items.map((article) => publicArticle(article)),
        totals: {
          subjects: subjects.total,
          resources: resources.total,
          articles: articles.total,
        },
      };
    }
    case "list_programmes": {
      const programmes = await listProgrammeSummaries();
      const class10Db = programmes.find((p) => p.slug === CLASS10_PROGRAMME.slug);
      return {
        programmes: [
          ...programmes
            .filter(
              (programme) =>
                programme.slug !== CBSE_PROGRAMME.slug &&
                programme.slug !== CLASS10_PROGRAMME.slug,
            )
            .map((programme) => ({
              slug: programme.slug,
              name: programme.name,
              source: "catalog",
              subjectCount: programme.subjectCount,
              resourceCount: programme.resourceCount,
              universities: programme.universities,
              semesters: programme.semesters,
              html: `/courses/${programme.slug}`,
            })),
          {
            slug: CBSE_PROGRAMME.slug,
            name: CBSE_PROGRAMME.name,
            source: "curated",
            subjectCount: CBSE_SUBJECT_ROUTES.length,
            resourceCount: 0,
            universities: ["CBSE"],
            semesters: [12],
            html: `/courses/${CBSE_PROGRAMME.slug}`,
          },
          {
            slug: CLASS10_PROGRAMME.slug,
            name: CLASS10_PROGRAMME.name,
            source: class10Db ? "curated+catalog" : "curated",
            subjectCount: Math.max(CBSE_CLASS10_SUBJECT_ROUTES.length, class10Db?.subjectCount ?? 0),
            resourceCount: class10Db?.resourceCount ?? 0,
            universities:
              class10Db && class10Db.universities.length > 0 ? class10Db.universities : ["CBSE"],
            semesters: [10],
            html: `/courses/${CLASS10_PROGRAMME.slug}`,
          },
        ],
      };
    }
    case "list_universities": {
      const universities = await listUniversitySummaries();
      return {
        universities: universities.map((university) => ({
          ...university,
          library: `/library?university=${encodeURIComponent(university.name)}`,
        })),
      };
    }
    case "list_subjects": {
      const result = await listPublicSubjects({
        programme: optionalString(args, "programme", 80),
        university: optionalString(args, "university", 120),
        semester: optionalInt(args, "semester", 1, 20),
        q: optionalString(args, "query", 80),
        pageSize: optionalInt(args, "limit", 1, 50) ?? 20,
      });
      return {
        subjects: result.items.map((subject) => publicSubject(subject, subject)),
        total: result.total,
      };
    }
    case "get_subject": {
      const slug = requiredString(args, "slug", 80);
      const data = await getSubjectBySlugSafe(slug);
      return data;
    }
    case "get_syllabus": {
      const slug = requiredString(args, "subject", 80);
      const data = await getSubjectBySlugSafe(slug);
      const subject = data.subject;
      return {
        subject: {
          slug: subject.slug,
          name: subject.name,
          code: subject.code,
          programme: subject.programme,
          syllabusUrl: subject.syllabusUrl,
          academicYear: subject.academicYear,
        },
        units: data.syllabus,
      };
    }
    case "get_question_papers": {
      const result = await listResources({
        kind: "paper",
        subject: optionalString(args, "subject", 80),
        programme: optionalString(args, "programme", 80),
        academicYear: optionalInt(args, "year", 2000, 2100),
        pageSize: optionalInt(args, "limit", 1, 50) ?? 20,
      });
      return {
        papers: result.items.map((resource) => publicResource(resource)),
        total: result.total,
      };
    }
    case "get_resource": {
      const slug = requiredString(args, "slug", 80);
      const resource = await getResourceBySlug(slug);
      if (!resource) throw new ToolInputError(`No published resource with slug "${slug}".`);
      return publicResource(resource);
    }
    case "list_articles": {
      const result = await listArticles({
        q: optionalString(args, "query", 80),
        subject: optionalString(args, "subject", 80),
        pageSize: optionalInt(args, "limit", 1, 50) ?? 10,
      });
      return {
        articles: result.items.map((article) => publicArticle(article)),
        total: result.total,
      };
    }
    case "get_article": {
      const slug = requiredString(args, "slug", 80);
      const article = await getArticleBySlug(slug);
      if (!article || article.status !== "published") {
        throw new ToolInputError(`No published article with slug "${slug}".`);
      }
      return publicArticle(article, { content: true });
    }
    case "get_exam_schedule": {
      const programme = optionalString(args, "programme", 80)?.toLowerCase();
      const { sessions } = await getExamData();
      return {
        timeZone: "Asia/Kolkata",
        sessions: sessions
          .filter(
            (session) =>
              !programme ||
              session.programme.toLowerCase() === programme ||
              session.programme.toLowerCase().includes(programme),
          )
          .map((session) => ({
            id: session.id,
            programme: session.programme,
            semester: session.semester,
            label: session.label,
            papers: session.papers,
          })),
      };
    }
    case "get_paper_solutions": {
      const result = await listPublicPapersWithSolutions({
        subject: optionalString(args, "subject", 80),
        programme: optionalString(args, "programme", 80),
        examYear: optionalInt(args, "examYear", 1990, 2100),
        pageSize: optionalInt(args, "limit", 1, 50) ?? 10,
      });
      return {
        papers: result.items.map(({ paper, solutions }) => ({
          ...publicResource(paper),
          solutions: solutions.map((s) => ({
            title: s.title,
            solutionType: s.solutionType,
            solutionUrl: s.solutionUrl,
            summary: s.summary,
            examYear: s.examYear,
            verifiedStatus: s.verifiedStatus,
          })),
        })),
        total: result.total,
      };
    }
    case "get_solved_questions": {
      const result = await listPublicSolvedQuestions({
        subject: optionalString(args, "subject", 80),
        programme: optionalString(args, "programme", 80),
        marks: optionalInt(args, "marks", 1, 100),
        examYear: optionalInt(args, "examYear", 1990, 2100),
        q: optionalString(args, "query", 80),
        pageSize: optionalInt(args, "limit", 1, 50) ?? 10,
      });
      return {
        questions: result.items,
        total: result.total,
      };
    }
    case "get_profile": {
      const username = requiredString(args, "username", 30);
      if (!/^[a-z0-9_.]{3,30}$/i.test(username)) {
        throw new ToolInputError("username must be 3-30 characters of letters, numbers, dots or underscores.");
      }
      const profile = await getPublicProfileByUsername(username);
      if (!profile) {
        throw new ToolInputError(`No public profile found for "@${username}".`);
      }
      return publicProfile(profile);
    }
    case "get_site_index": {
      const base = siteBase();
      return {
        base,
        sitemap: `${base}/sitemap.xml`,
        robots: `${base}/robots.txt`,
        llms: `${base}/llms.txt`,
        rss: `${base}/feed.xml`,
        atom: `${base}/atom.xml`,
        openapi: `${base}/openapi.json`,
        api: `${base}/api/v1`,
        mcp: `${base}/mcp`,
        docs: `${base}/api-docs`,
      };
    }
    default:
      throw new ToolInputError(`Unknown tool: ${name}`);
  }
}

async function getSubjectBySlugSafe(slug: string) {
  const data = await getSubjectBySlug(slug);
  if (!data || !data.subject.indexable) {
    throw new ToolInputError(`No published subject with slug "${slug}".`);
  }
  const syllabus = await getSyllabusUnits(data.subject.id);
  return {
    subject: publicSubject(data.subject, { resourceCount: data.resources.length }),
    resources: data.resources.map((resource) => publicResource(resource)),
    syllabus: syllabus.map((unit) => ({
      academicYear: unit.academicYear,
      unitNumber: unit.unitNumber,
      title: unit.title,
      topics: parseStringArray(unit.topics),
      sourceUrl: unit.sourceUrl,
      lastVerifiedAt: unit.lastVerifiedAt,
    })),
  };
}

function rpcResult(
  id: JsonRpcId | undefined,
  result: Record<string, unknown>,
  extraHeaders: Record<string, string> = {},
) {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: id ?? null,
      result: {
        resultType: "complete",
        ...result,
        _meta: { [SERVER_INFO_KEY]: SERVER_INFO },
      },
    }),
    {
      status: 200,
      headers: {
        ...corsHeaders(),
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        ...extraHeaders,
      },
    },
  );
}

function rpcError(
  id: JsonRpcId | undefined,
  code: number,
  message: string,
  data?: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
) {
  const error = data === undefined ? { code, message } : { code, message, data };
  return new Response(JSON.stringify({ jsonrpc: "2.0", id: id ?? null, error }), {
    status,
    headers: {
      ...corsHeaders(),
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

function corsHeaders() {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type, mcp-protocol-version, mcp-method, mcp-name",
    "x-content-type-options": "nosniff",
  };
}

function isRequest(value: unknown): value is JsonRpcRequest {
  if (!isRecord(value)) return false;
  if (value.jsonrpc !== "2.0") return false;
  if (typeof value.method !== "string") return false;
  if (value.id !== undefined && value.id !== null && typeof value.id !== "string" && typeof value.id !== "number") {
    return false;
  }
  return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(args: Record<string, unknown>, key: string, max: number): string {
  const value = args[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new ToolInputError(`${key} is required.`);
  }
  return value.trim().slice(0, max);
}

function optionalString(args: Record<string, unknown>, key: string, max: number): string | undefined {
  const value = args[key];
  if (typeof value !== "string" || value.trim() === "") return undefined;
  return value.trim().slice(0, max);
}

function optionalInt(
  args: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
): number | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new ToolInputError(`${key} must be an integer between ${min} and ${max}.`);
  }
  return parsed;
}

function parseStringArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}
