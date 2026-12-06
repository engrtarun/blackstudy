import { AGENT_ENDPOINTS, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo/site";

/**
 * OpenAPI 3.1 description of the public read-only API.
 *
 * Hand-written on purpose: the routes are small, and a generator would add a
 * build step and a dependency for a dozen endpoints. Every path here is covered
 * by tests/e2e/api.spec.ts.
 */

const errorSchema = {
  type: "object",
  required: ["error"],
  properties: {
    error: {
      type: "object",
      required: ["code", "message"],
      properties: {
        code: { type: "string" },
        message: { type: "string" },
        details: {},
      },
    },
  },
} as const;

const subjectSummary = {
  type: "object",
  required: ["id", "slug", "name", "code", "programme", "semester"],
  properties: {
    id: { type: "string" },
    slug: { type: "string" },
    name: { type: "string" },
    code: { type: "string" },
    programme: { type: "string" },
    university: { type: ["string", "null"] },
    semester: { type: "integer" },
    description: { type: "string" },
    academicYear: { type: ["string", "null"] },
    syllabusUrl: { type: ["string", "null"] },
    resourceCount: { type: "integer" },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
    links: { type: "object", additionalProperties: { type: "string" } },
  },
} as const;

const resourceSchema = {
  type: "object",
  required: ["id", "slug", "kind", "title", "subject"],
  properties: {
    id: { type: "string" },
    slug: { type: "string" },
    kind: { type: "string", enum: ["note", "paper", "video", "resource"] },
    title: { type: "string" },
    description: { type: "string" },
    semester: { type: "integer" },
    chapter: { type: ["string", "null"] },
    topic: { type: ["string", "null"] },
    tags: { type: "array", items: { type: "string" } },
    difficulty: { type: ["string", "null"] },
    examType: { type: ["string", "null"] },
    academicYear: { type: ["integer", "null"] },
    maxMarks: { type: ["integer", "null"] },
    university: { type: ["string", "null"] },
    subject: {
      oneOf: [
        { type: "null" },
        {
          type: "object",
          properties: {
            id: { type: "string" },
            slug: { type: "string" },
            name: { type: "string" },
            code: { type: "string" },
            programme: { type: "string" },
            semester: { type: "integer" },
            university: { type: ["string", "null"] },
            html: { type: "string" },
          },
        },
      ],
    },
    links: { type: "object", additionalProperties: true },
    provenance: {
      type: "object",
      properties: {
        contributorName: { type: "string" },
        sourcePublisher: { type: ["string", "null"] },
        sourceAuthor: { type: ["string", "null"] },
        licence: { type: ["string", "null"] },
        verificationStatus: {
          type: "string",
          enum: [
            "pending",
            "link_verified",
            "source_verified",
            "academically_verified",
            "needs_review",
            "broken",
            "archived",
          ],
        },
        lastVerifiedAt: { type: ["string", "null"] },
        nextReviewAt: { type: ["string", "null"] },
        linkStatus: {
          type: "string",
          enum: ["unknown", "working", "redirected", "unavailable"],
        },
        linkCheckedAt: { type: ["string", "null"] },
      },
    },
    featured: { type: "boolean" },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
  },
} as const;

const articleSchema = {
  type: "object",
  required: ["id", "slug", "title", "author"],
  properties: {
    id: { type: "string" },
    slug: { type: "string" },
    title: { type: "string" },
    summary: { type: "string" },
    metaDescription: { type: ["string", "null"] },
    tags: { type: "array", items: { type: "string" } },
    coverImageUrl: { type: ["string", "null"] },
    series: { oneOf: [{ type: "null" }, { type: "object", additionalProperties: true }] },
    subject: { oneOf: [{ type: "null" }, subjectSummary] },
    author: {
      oneOf: [
        { type: "null" },
        {
          type: "object",
          properties: {
            name: { type: "string" },
            username: { type: "string" },
            avatarUrl: { type: ["string", "null"] },
            bio: { type: ["string", "null"] },
            verified: { type: "boolean" },
            html: { type: "string" },
          },
        },
      ],
    },
    engagement: {
      type: "object",
      properties: {
        comments: { type: "integer" },
        reposts: { type: "integer" },
        views: { type: "integer" },
      },
    },
    contentMarkdown: { type: "string" },
    links: { type: "object", additionalProperties: { type: "string" } },
    publishedAt: { type: ["string", "null"] },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
  },
} as const;

const pagedMeta = {
  type: "object",
  properties: {
    total: { type: "integer" },
    page: { type: "integer" },
    pageCount: { type: "integer" },
    pageSize: { type: "integer" },
  },
} as const;

function envelope(dataSchema: unknown, metaSchema: unknown = pagedMeta) {
  return {
    type: "object",
    required: ["data"],
    properties: {
      data: dataSchema,
      meta: metaSchema,
    },
  };
}

const pageParam = {
  name: "page",
  in: "query",
  schema: { type: "integer", minimum: 1, default: 1 },
} as const;

const cursorParam = {
  name: "cursor",
  in: "query",
  description: "Opaque base64url pagination cursor returned as meta.nextCursor.",
  schema: { type: "string" },
} as const;

const pageSizeParam = {
  name: "pageSize",
  in: "query",
  schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
} as const;

function listResponse(schemaRef: string, description: string) {
  return {
    description,
    content: {
      "application/json": {
        schema: envelope({ type: "array", items: { $ref: schemaRef } }),
      },
    },
  };
}

const errorResponse = {
  description: "Error",
  content: {
    "application/json": { schema: { $ref: "#/components/schemas/Error" } },
  },
} as const;

export function buildOpenApi(base: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SITE_NAME} public API`,
      version: "1.0.0",
      description: `${SITE_DESCRIPTION}\n\nRead-only. No API key. Responses use { data, meta } for success and { error } for failure. Personal account data is never exposed.`,
      contact: { url: `${base}/api-docs` },
    },
    servers: [{ url: base }],
    tags: [
      { name: "Directory", description: "Programmes, universities and subjects." },
      { name: "Library", description: "Notes, papers, videos and reference links." },
      { name: "Community", description: "Published articles and public profiles." },
      { name: "Exams", description: "Official exam sessions mirrored from source sheets." },
      { name: "Search", description: "Grouped search across the catalogue." },
    ],
    paths: {
      "/api/v1": {
        get: {
          tags: ["Directory"],
          operationId: "getApiIndex",
          summary: "API index and machine-readable endpoint list",
          responses: {
            200: {
              description: "Entry points",
              content: { "application/json": { schema: { type: "object", additionalProperties: true } } },
            },
          },
        },
      },
      "/api/v1/programmes": {
        get: {
          tags: ["Directory"],
          operationId: "listProgrammes",
          summary: "Every programme in the catalogue",
          responses: {
            200: listResponse("#/components/schemas/Programme", "Programmes"),
          },
        },
      },
      "/api/v1/universities": {
        get: {
          tags: ["Directory"],
          operationId: "listUniversities",
          summary: "Universities and boards with subject counts",
          responses: {
            200: listResponse("#/components/schemas/University", "Universities"),
          },
        },
      },
      "/api/v1/subjects": {
        get: {
          tags: ["Directory"],
          operationId: "listSubjects",
          summary: "List subjects",
          parameters: [
            { name: "programme", in: "query", schema: { type: "string" } },
            { name: "university", in: "query", schema: { type: "string" } },
            { name: "semester", in: "query", schema: { type: "integer", minimum: 1 } },
            { name: "q", in: "query", schema: { type: "string", maxLength: 80 } },
            pageParam,
            cursorParam,
            pageSizeParam,
          ],
          responses: {
            200: listResponse("#/components/schemas/Subject", "Subjects"),
            429: errorResponse,
          },
        },
      },
      "/api/v1/subjects/{slug}": {
        get: {
          tags: ["Directory"],
          operationId: "getSubject",
          summary: "One subject with resources and syllabus units",
          parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            200: {
              description: "Subject detail",
              content: { "application/json": { schema: { type: "object", additionalProperties: true } } },
            },
            404: errorResponse,
            429: errorResponse,
          },
        },
      },
      "/api/v1/resources": {
        get: {
          tags: ["Library"],
          operationId: "listResources",
          summary: "List published library items",
          parameters: [
            { name: "kind", in: "query", schema: { type: "string", enum: ["note", "paper", "video", "resource"] } },
            { name: "semester", in: "query", schema: { type: "integer", minimum: 1 } },
            { name: "subject", in: "query", schema: { type: "string" } },
            { name: "programme", in: "query", schema: { type: "string" } },
            { name: "university", in: "query", schema: { type: "string" } },
            { name: "academicYear", in: "query", schema: { type: "integer" } },
            { name: "unit", in: "query", schema: { type: "string", maxLength: 80 } },
            { name: "q", in: "query", schema: { type: "string", maxLength: 80 } },
            { name: "sort", in: "query", schema: { type: "string", enum: ["newest", "oldest", "title"] } },
            pageParam,
            cursorParam,
            pageSizeParam,
          ],
          responses: {
            200: listResponse("#/components/schemas/Resource", "Resources"),
            429: errorResponse,
          },
        },
      },
      "/api/v1/resources/{slug}": {
        get: {
          tags: ["Library"],
          operationId: "getResource",
          summary: "One resource with provenance and link status",
          parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            200: {
              description: "Resource detail",
              content: {
                "application/json": {
                  schema: envelope({ $ref: "#/components/schemas/Resource" }, { type: "null" }),
                },
              },
            },
            404: errorResponse,
            429: errorResponse,
          },
        },
      },
      "/api/v1/articles": {
        get: {
          tags: ["Community"],
          operationId: "listArticles",
          summary: "List published articles",
          parameters: [
            { name: "q", in: "query", schema: { type: "string", maxLength: 80 } },
            { name: "subject", in: "query", schema: { type: "string" } },
            { name: "author", in: "query", schema: { type: "string" } },
            { name: "sort", in: "query", schema: { type: "string", enum: ["newest", "oldest"] } },
            pageParam,
            cursorParam,
            pageSizeParam,
          ],
          responses: {
            200: listResponse("#/components/schemas/Article", "Articles"),
            429: errorResponse,
          },
        },
      },
      "/api/v1/articles/{slug}": {
        get: {
          tags: ["Community"],
          operationId: "getArticle",
          summary: "One published article with Markdown source",
          parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            200: {
              description: "Article detail",
              content: {
                "application/json": {
                  schema: envelope({ $ref: "#/components/schemas/Article" }, { type: "null" }),
                },
              },
            },
            404: errorResponse,
            429: errorResponse,
          },
        },
      },
      "/api/v1/profiles/{username}": {
        get: {
          tags: ["Community"],
          operationId: "getProfile",
          summary: "Public profile: bio, links and published articles",
          parameters: [
            { name: "username", in: "path", required: true, schema: { type: "string", pattern: "^[A-Za-z0-9_.]{3,30}$" } },
          ],
          responses: {
            200: {
              description: "Profile",
              content: {
                "application/json": {
                  schema: envelope({ $ref: "#/components/schemas/Profile" }, { type: "null" }),
                },
              },
            },
            404: errorResponse,
            429: errorResponse,
          },
        },
      },
      "/api/v1/exams": {
        get: {
          tags: ["Exams"],
          operationId: "listExams",
          summary: "Exam sessions and papers (IST)",
          parameters: [{ name: "programme", in: "query", schema: { type: "string" } }],
          responses: {
            200: listResponse("#/components/schemas/ExamSession", "Exam sessions"),
            429: errorResponse,
          },
        },
      },
      "/api/v1/papers": {
        get: {
          tags: ["Library"],
          operationId: "listPapersWithSolutions",
          summary: "Previous-year question papers paired with mapped solutions & marking schemes",
          parameters: [
            { name: "subject", in: "query", schema: { type: "string" } },
            { name: "programme", in: "query", schema: { type: "string" } },
            { name: "university", in: "query", schema: { type: "string" } },
            { name: "examYear", in: "query", schema: { type: "integer" } },
            pageParam,
            cursorParam,
            pageSizeParam,
          ],
          responses: {
            200: listResponse("#/components/schemas/Resource", "Question papers"),
            429: errorResponse,
          },
        },
      },
      "/api/v1/questions": {
        get: {
          tags: ["Library"],
          operationId: "listSolvedQuestions",
          summary: "Solved exam questions filterable by subject, marks (2/5/10), year, or query",
          parameters: [
            { name: "subject", in: "query", schema: { type: "string" } },
            { name: "programme", in: "query", schema: { type: "string" } },
            { name: "marks", in: "query", schema: { type: "integer" } },
            { name: "examYear", in: "query", schema: { type: "integer" } },
            { name: "unitId", in: "query", schema: { type: "string" } },
            { name: "q", in: "query", schema: { type: "string", maxLength: 80 } },
            pageParam,
            cursorParam,
            pageSizeParam,
          ],
          responses: {
            200: {
              description: "Solved exam questions",
              content: { "application/json": { schema: envelope({ type: "array", items: { type: "object", additionalProperties: true } }) } },
            },
            429: errorResponse,
          },
        },
      },
      "/api/v1/skills": {
        get: {
          tags: ["Directory"],
          operationId: "listSkills",
          summary: "Public BlackStudy agent skills index",
          responses: {
            200: {
              description: "Skills index",
              content: { "application/json": { schema: { type: "object", additionalProperties: true } } },
            },
          },
        },
      },
      "/api/v1/skills/{slug}": {
        get: {
          tags: ["Directory"],
          operationId: "getSkill",
          summary: "Single skill definition or raw SKILL.md (`?raw=1`)",
          parameters: [
            { name: "slug", in: "path", required: true, schema: { type: "string" } },
            { name: "raw", in: "query", schema: { type: "string", enum: ["1"] } },
          ],
          responses: {
            200: { description: "Skill metadata or SKILL.md markdown" },
            404: errorResponse,
          },
        },
      },
      "/api/v1/search": {
        get: {
          tags: ["Search"],
          operationId: "search",
          summary: "Structured multi-entity search across subjects, resources, articles and creators",
          parameters: [
            { name: "q", in: "query", schema: { type: "string", minLength: 2, maxLength: 80 } },
            { name: "programme", in: "query", schema: { type: "string", maxLength: 80 } },
            { name: "university", in: "query", schema: { type: "string", maxLength: 120 } },
            { name: "semester", in: "query", schema: { type: "integer", minimum: 1, maximum: 20 } },
            { name: "subject", in: "query", schema: { type: "string", maxLength: 80 } },
          ],
          responses: {
            200: {
              description: "Search results",
              content: { "application/json": { schema: { type: "object", additionalProperties: true } } },
            },
            400: errorResponse,
            429: errorResponse,
          },
        },
      },
      "/openapi.json": {
        get: {
          tags: ["Directory"],
          operationId: "getOpenApi",
          summary: "This document",
          responses: {
            200: { description: "OpenAPI 3.1 document" },
          },
        },
      },
      "/llms.txt": {
        get: {
          tags: ["Directory"],
          operationId: "getLlmsTxt",
          summary: "Plain-text site index for AI agents",
          responses: { 200: { description: "text/plain" } },
        },
      },
      "/feed.xml": {
        get: {
          tags: ["Community"],
          operationId: "getFeed",
          summary: "RSS 2.0 feed of published articles, resources, and subjects",
          responses: { 200: { description: "application/rss+xml" } },
        },
      },
      "/atom.xml": {
        get: {
          tags: ["Community"],
          operationId: "getAtomFeed",
          summary: "Atom 1.0 feed of published articles, resources, and subjects",
          responses: { 200: { description: "application/atom+xml" } },
        },
      },
    },
    components: {
      schemas: {
        Error: errorSchema,
        Subject: subjectSummary,
        Resource: resourceSchema,
        Article: articleSchema,
        Programme: {
          type: "object",
          properties: {
            slug: { type: "string" },
            name: { type: "string" },
            source: { type: "string", enum: ["catalog", "curated"] },
            subjectCount: { type: "integer" },
            resourceCount: { type: "integer" },
            universities: { type: "array", items: { type: "string" } },
            semesters: { type: "array", items: { type: "integer" } },
            lastUpdated: { type: ["string", "null"] },
            links: { type: "object", additionalProperties: { type: "string" } },
          },
        },
        University: {
          type: "object",
          properties: {
            slug: { type: "string" },
            name: { type: "string" },
            programmeCount: { type: "integer" },
            subjectCount: { type: "integer" },
            semesters: { type: "array", items: { type: "integer" } },
            links: { type: "object", additionalProperties: { type: "string" } },
          },
        },
        Profile: {
          type: "object",
          properties: {
            name: { type: "string" },
            username: { type: "string" },
            avatarUrl: { type: ["string", "null"] },
            bio: { type: ["string", "null"] },
            website: { type: ["string", "null"] },
            location: { type: ["string", "null"] },
            socialLinks: { type: "object", additionalProperties: true },
            verified: { type: "boolean" },
            role: { type: "string" },
            joinedAt: { type: "string" },
            stats: { type: "object", additionalProperties: { type: "integer" } },
            articles: { type: "array", items: { $ref: "#/components/schemas/Article" } },
            repostedArticles: { type: "array", items: { $ref: "#/components/schemas/Article" } },
            comments: { type: "array", items: { type: "object", additionalProperties: true } },
            reviews: { type: "array", items: { type: "object", additionalProperties: true } },
            links: { type: "object", additionalProperties: { type: "string" } },
          },
        },
        ExamSession: {
          type: "object",
          properties: {
            id: { type: "string" },
            programme: { type: "string" },
            semester: { type: "integer" },
            label: { type: "string" },
            timeZone: { type: "string" },
            documents: { type: "array", items: { type: "object", additionalProperties: true } },
            papers: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  code: { type: "string" },
                  subject: { type: "string" },
                  date: { type: "string", format: "date" },
                  start: { type: "string" },
                  end: { type: "string" },
                  marks: { type: "integer" },
                  durationMinutes: { type: "integer" },
                  studyMaterial: { type: ["string", "null"] },
                },
              },
            },
          },
        },
      },
    },
  };
}

export const OPENAPI_PATHS = AGENT_ENDPOINTS;
