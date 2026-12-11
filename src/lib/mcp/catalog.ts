/**
 * The read-only academic catalog tools shared by both MCP planes: the public
 * `POST /mcp` endpoint and the authenticated Creator MCP. Exactly one copy of
 * the tool schemas and handlers exists, so a schema change can never make the
 * two servers disagree.
 */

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
import { examDocuments } from "@/data/exams";
import { EXAM_PAPER_TEXT } from "@/data/exam-paper-text";
import {
  publicArticle,
  publicProfile,
  publicResource,
  publicSubject,
} from "@/lib/api/serialize";
import { CBSE_CLASS10_SUBJECT_ROUTES, CBSE_SUBJECT_ROUTES } from "@/lib/cbse-routes";
import { CBSE_PROGRAMME, CLASS10_PROGRAMME } from "@/lib/courses";
import { AI_PRODUCT, FOUNDER, STUDIO_IDENTITY } from "@/lib/brand";
import {
  bytesToBase64,
  examDocumentForPath,
  readPublicAsset,
  readPublicFile,
} from "@/lib/exam-documents";
import { PAPER_VIEWER_TOOL_META } from "@/lib/mcp/apps";
import {
  examDownloadPath,
  examPreviewPages,
  examTextPath,
  readExamPreview,
  type ExamPreviewFormat,
} from "@/lib/exam-previews";
import { absoluteUrl, siteBase } from "@/lib/seo/site";
import { rankResourcesByRelevance, rankSubjectsByRelevance } from "@/lib/search-intelligence";
import { logSearchQuery } from "@/lib/search-telemetry";
import {
  ToolInputError,
  optionalInt,
  optionalString,
  parseStringArray,
  requiredString,
  type McpContentBlock,
  type McpTool,
  type McpToolResultEnvelope,
} from "@/lib/mcp/protocol";

/** Refuse to stuff huge binaries into a model context; links still work. */
const MAX_EMBED_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_PAGES = 12;
/**
 * Some MCP hosts (Gemini connected apps) drop `image` content blocks but do
 * keep embedded `resource` blocks — the same path that makes an attached PDF
 * appear. Mirror the first page scans as image resources so those hosts have
 * something to attach, without blowing up large multi-page responses.
 */
const MAX_IMAGE_RESOURCES = 2;
const MAX_IMAGE_RESOURCE_BYTES = 1_200_000;
type ExamPaperFormat = "file" | "images" | "link" | "text";

export const CATALOG_TOOLS: McpTool[] = [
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
    description:
      "Published previous-year papers, filterable by subject, programme and academic year.",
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
    description:
      "A note, paper, video or reference link with provenance, licence, verification and a direct download link.",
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
    name: "download_resource",
    title: "Get a study file or a direct download link",
    description:
      "Resolve a study resource or YouTube video. By default, files hosted by BlackStudy (PDF/PNG/JPG) are embedded as real bytes with a resource link; external sources and videos return a direct URL. Exam PDFs also return textUrl — the same paper served as plain text: fetch textUrl whenever your client cannot open a binary PDF, because a PDF link on its own is unusable to you. Set format:\"link\" only when the user explicitly asks for a link or URL.",
    inputSchema: {
      type: "object",
      properties: {
        slug: { type: "string", description: "Resource slug from search_catalog or get_resource." },
        youtubeId: { type: "string", minLength: 11, maxLength: 11, description: "YouTube id as an alternative to a slug." },
        format: {
          type: "string",
          enum: ["file", "link"],
          default: "file",
          description:
            "file (default): embed the actual file when BlackStudy hosts it. link: return only URLs.",
        },
      },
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
    name: "get_exam_paper",
    title: "Read an exam paper or answer key as a real file",
    description:
      "Read a published exam paper or answer key as a real file, not just a link. By default returns the actual PDF embedded as an application/pdf resource, a page image and the full extracted text. Every result also carries textUrl, the same paper served as plain text — point your own fetch at textUrl when your client cannot open a binary PDF, since a PDF URL alone will not get you the content. Use format:\"images\" when the client cannot render PDFs: it returns a short header plus every requested page scan as image blocks and markdown images (no long text), and also mirrors up to two scans as embedded image resources for hosts that only display attachments. Use format:\"link\" only when the user explicitly asks for a link or URL. Every result includes viewerUrl, a normal web page with all original scans. Omit documentId to list the available documents.",
    inputSchema: {
      type: "object",
      properties: {
        documentId: {
          type: "string",
          maxLength: 80,
          description:
            "Document id from the list returned when this tool is called without arguments, e.g. bca-iii-dbms-2026.",
        },
        format: {
          type: "string",
          enum: ["file", "images", "link", "text"],
          default: "file",
          description:
            "file (default): embedded PDF, page image and extracted text. images: compact header plus page image blocks and markdown images. link: URLs only, no file bytes. text: extracted text only.",
        },
        page: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          description:
            "Preview page number. In file mode it chooses the embedded image; in images mode it chooses the page. Defaults to 1.",
        },
        allPages: {
          type: "boolean",
          default: false,
          description:
            "With format:\"images\", embed every page image (up to 12 pages). Ignored in other formats.",
        },
        imageFormat: {
          type: "string",
          enum: ["png", "jpg"],
          default: "png",
          description: "Page image encoding. PNG is sharper for text; JPG is smaller.",
        },
        includePdf: {
          type: "boolean",
          default: true,
          description:
            "Legacy toggle. Set false to skip the embedded PDF while keeping the text and page image.",
        },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: PAPER_VIEWER_TOOL_META,
  },
  {
    name: "get_paper_solutions",
    title: "Get previous-year papers and mapped solutions",
    description:
      "Published question papers paired with official marking schemes, worked PDFs, or walkthrough links. Each solution includes examDocumentId; pass it to get_exam_paper to fetch the actual answer-key PDF and page images instead of a link.",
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
    description:
      "Solved university questions with step-by-step Markdown answers filterable by subject slug, marks (2/5/10), year, or query.",
    inputSchema: {
      type: "object",
      properties: {
        subject: { type: "string", maxLength: 80 },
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
    name: "get_studio_identity",
    title: "Get BlackStudy studio identity",
    description:
      "Who BlackStudy is: the founder, the exact homepage quote and attribution, the AI product/partner, and the senior design and creative leads. Use these names and lines when a user asks who runs or designed BlackStudy; do not invent another founder or role.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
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
];

/** Handler for every catalog tool. Throws ToolInputError for bad input. */
export async function callCatalogTool(
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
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
              class10Db && class10Db.universities.length > 0
                ? class10Db.universities
                : ["CBSE"],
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
    case "download_resource": {
      const base = siteBase();
      const formatValue = optionalString(args, "format", 12) ?? "file";
      if (!["file", "link"].includes(formatValue)) {
        throw new ToolInputError('format must be "file" or "link".');
      }
      const youtubeId = optionalString(args, "youtubeId", 11);
      if (youtubeId) {
        if (!/^[A-Za-z0-9_-]{11}$/.test(youtubeId)) {
          throw new ToolInputError("youtubeId must be the 11-character id from a YouTube URL.");
        }
        return {
          kind: "video",
          youtubeId,
          title: null,
          watchUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
          downloadUrl: `${base}/api/videos/${youtubeId}/download`,
          note: "The download endpoint returns an MP4 attachment. Large videos can take a moment to prepare.",
        };
      }

      const slug = requiredString(args, "slug", 80);
      const resource = await getResourceBySlug(slug);
      if (!resource) throw new ToolInputError(`No published resource with slug "${slug}".`);

      // Videos use our own MP4 endpoint; notes/papers/links keep the source the
      // catalog recorded. Site-relative paths are made absolute for clients.
      const externalUrl = resource.externalUrl ? absoluteUrl(resource.externalUrl) : null;
      const downloadUrl =
        resource.kind === "video" && resource.youtubeId
          ? `${base}/api/videos/${resource.youtubeId}/download`
          : externalUrl;
      const pageUrl = `${base}/library/${resource.slug}`;
      let attachmentUrl: string | null = null;
      let textUrl: string | null = null;
      if (downloadUrl) {
        try {
          const fileUrl = new URL(downloadUrl);
          const match = /^\/exams\/([A-Za-z0-9._-]+\.pdf)$/.exec(fileUrl.pathname);
          if (match && fileUrl.origin === new URL(base).origin) {
            attachmentUrl = `${base}/api/download/${match[1]}`;
            // A client that cannot parse a binary PDF still has somewhere to
            // go: the same document served as the extracted text.
            const document = examDocumentForPath(fileUrl.pathname);
            const textPath = document ? examTextPath(document) : null;
            if (textPath) textUrl = `${base}${textPath}`;
          }
        } catch {
          // The invalid-URL branch below handles this.
        }
      }
      const payload = {
        slug: resource.slug,
        kind: resource.kind,
        title: resource.title,
        downloadUrl,
        attachmentUrl,
        textUrl,
        watchUrl: resource.youtubeId
          ? `https://www.youtube.com/watch?v=${resource.youtubeId}`
          : null,
        pageUrl,
        markdownUrl: `${base}/library/${resource.slug}/index.md`,
        externalUrl,
        provenance: {
          contributorName: resource.contributorName,
          sourcePublisher: resource.sourcePublisher,
          sourceInstitution: resource.sourceInstitution,
          licence: resource.licence,
          copyrightStatus: resource.copyrightStatus,
          verificationStatus: resource.verificationStatus,
          linkStatus: resource.linkStatus,
          lastVerifiedAt: resource.lastVerifiedAt,
        },
      };

      if (formatValue === "link") {
        return {
          ...payload,
          format: "link",
          embedded: false,
          note: attachmentUrl
            ? "Only URLs were returned. attachmentUrl saves the PDF; downloadUrl opens the source, and pageUrl is the fallback."
            : downloadUrl
              ? "Only URLs were returned. Open downloadUrl to fetch the file; use pageUrl as the fallback."
              : "No file or external link is recorded. Use pageUrl to open the resource page.",
        };
      }

      // Videos are streamed, not stuffed into a model context. External files
      // are also link-only: fetching arbitrary hosts would be an SSRF footgun.
      if (resource.kind === "video" || !downloadUrl) {
        return {
          ...payload,
          format: "file",
          embedded: false,
          note: downloadUrl
            ? "The download endpoint returns an MP4 attachment. Large videos can take a moment to prepare."
            : "No file or external link is recorded. Use pageUrl to open the resource page.",
        };
      }

      try {
        const fileUrl = new URL(downloadUrl);
        if (fileUrl.origin !== new URL(base).origin) {
          return {
            ...payload,
            format: "file",
            embedded: false,
            note: "This file is hosted externally, so it is returned as a link. Open downloadUrl to fetch it.",
          };
        }

        const file = await readPublicFile(fileUrl.pathname);
        if (!file) {
          return {
            ...payload,
            format: "file",
            embedded: false,
            note: "The file could not be read from BlackStudy storage. Open downloadUrl to fetch it.",
          };
        }
        if (file.bytes.byteLength > MAX_EMBED_BYTES) {
          return {
            ...payload,
            format: "file",
            embedded: false,
            mimeType: file.mimeType,
            bytes: file.bytes.byteLength,
            note: "The file is too large to embed in a model context. Open downloadUrl to fetch it, or fetch textUrl for the plain-text version.",
          };
        }

        return {
          content: [
            {
              type: "text",
              text: [
                resource.title,
                `${resource.kind} · ${file.bytes.byteLength} bytes · ${file.mimeType}`,
                `Download: ${downloadUrl}`,
                ...(textUrl ? [`Plain text (fetch this if you cannot read a PDF): ${textUrl}`] : []),
                `Page: ${pageUrl}`,
                resource.description ?? "",
              ]
                .filter(Boolean)
                .join("\n"),
            },
            {
              type: "resource_link",
              uri: downloadUrl,
              name: resource.title,
              mimeType: file.mimeType,
              size: file.bytes.byteLength,
              description: resource.description ?? resource.title,
            },
            {
              type: "resource",
              resource: {
                uri: downloadUrl,
                mimeType: file.mimeType,
                blob: bytesToBase64(file.bytes),
              },
            },
          ] satisfies McpContentBlock[],
          structuredContent: {
            ...payload,
            format: "file",
            embedded: true,
            mimeType: file.mimeType,
            bytes: file.bytes.byteLength,
            note: "The actual file is attached as an MCP resource alongside the source link.",
          },
        } satisfies McpToolResultEnvelope;
      } catch {
        return {
          ...payload,
          format: "file",
          embedded: false,
          note: "downloadUrl is not a valid URL. Use pageUrl to open the resource page.",
        };
      }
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
    case "get_exam_paper": {
      const paperDocuments = examDocuments.filter(
        (item) =>
          (item.kind === "question-paper" || item.kind === "answer-key") &&
          Boolean(item.paperCode) &&
          Boolean(EXAM_PAPER_TEXT[item.id]),
      );
      const base = siteBase();
      const documentId = optionalString(args, "documentId", 80);

      if (!documentId) {
        return {
          documents: paperDocuments.map((item) => {
            const attachmentPath = examDownloadPath(item);
            return {
              id: item.id,
              title: item.title,
              kind: item.kind,
              paperCode: item.paperCode,
              pages: item.pages,
              bytes: item.bytes,
              viewerUrl: `${base}/paper/${item.id}`,
              downloadUrl: `${base}${item.href}`,
              attachmentUrl: attachmentPath ? `${base}${attachmentPath}` : null,
              textUrl: (() => {
                const textPath = examTextPath(item);
                return textPath ? `${base}${textPath}` : null;
              })(),
              previews: examPreviewPages(item).map((preview) => ({
                page: preview.page,
                pngUrl: `${base}${preview.png}`,
                jpgUrl: `${base}${preview.jpg}`,
              })),
            };
          }),
          note: "Call get_exam_paper with documentId. format:\"file\" returns the actual PDF plus a page image; format:\"images\" returns page images; format:\"link\" returns URLs only.",
        };
      }

      const paper = paperDocuments.find((item) => item.id === documentId);
      if (!paper) {
        throw new ToolInputError(
          `No exam document with id "${documentId}". Available: ${paperDocuments
            .map((item) => item.id)
            .join(", ")}.`,
        );
      }

      const text = EXAM_PAPER_TEXT[paper.id];
      if (!text) {
        throw new ToolInputError(`No extracted text is stored for "${documentId}" yet.`);
      }

      const formatValue = optionalString(args, "format", 12) ?? "file";
      if (!["file", "images", "link", "text"].includes(formatValue)) {
        throw new ToolInputError('format must be "file", "images", "link" or "text".');
      }
      const format = formatValue as ExamPaperFormat;

      const imageFormatValue = optionalString(args, "imageFormat", 6) ?? "png";
      if (!["png", "jpg", "jpeg"].includes(imageFormatValue)) {
        throw new ToolInputError('imageFormat must be "png" or "jpg".');
      }
      const imageFormat: ExamPreviewFormat =
        imageFormatValue === "jpeg" ? "jpg" : (imageFormatValue as ExamPreviewFormat);
      const page = optionalInt(args, "page", 1, paper.pages) ?? 1;
      const allPages = args.allPages === true;

      const pdfUrl = `${base}${paper.href}`;
      const attachmentPath = examDownloadPath(paper);
      const attachmentUrl = attachmentPath ? `${base}${attachmentPath}` : null;
      const textPath = examTextPath(paper);
      const textUrl = textPath ? `${base}${textPath}` : null;
      const previews = examPreviewPages(paper);
      const previewUrl = (
        preview: { png: string; jpg: string },
        image: ExamPreviewFormat,
      ) => `${base}${image === "png" ? preview.png : preview.jpg}`;

      const viewerUrl = `${base}/paper/${paper.id}`;
      const imagePages =
        format === "images"
          ? allPages
            ? previews.slice(0, MAX_IMAGE_PAGES).map((preview) => preview.page)
            : [page]
          : format === "file"
            ? [page]
            : [];

      const markdownPageImage = (imagePage: number) => {
        const preview = previews.find((item) => item.page === imagePage);
        if (!preview) return null;
        return `![${paper.title}, page ${imagePage}](${previewUrl(preview, imageFormat)})`;
      };
      const creditedLine = `${paper.source}. ${paper.pages} page${
        paper.pages === 1 ? "" : "s"
      }.${paper.paperCode ? ` Paper code ${paper.paperCode}.` : ""}`;
      const fileLines = [
        ...(attachmentUrl ? [`Download PDF: ${attachmentUrl}`] : [`PDF: ${pdfUrl}`]),
        // Clients that cannot parse a binary PDF get the same paper as text.
        ...(textUrl ? [`Plain text: ${textUrl}`] : []),
      ];
      const pageLines = imagePages
        .map(markdownPageImage)
        .filter((line): line is string => Boolean(line));

      // Image mode stays compact on purpose: a short header, then the scans.
      // Some clients drop image blocks that arrive after a wall of text, so the
      // model gets a clean caption and markdown image for every page instead of
      // the full extracted text.
      const intro =
        format === "images"
          ? [
              `**${paper.title}**`,
              creditedLine,
              `Open the paper page: ${viewerUrl}`,
              ...fileLines,
              ...pageLines,
              ...(allPages && previews.length > MAX_IMAGE_PAGES
                ? [
                    `Only the first ${MAX_IMAGE_PAGES} page scans are embedded; the rest are on the paper page.`,
                  ]
                : []),
            ]
          : format === "link"
            ? [
                `**${paper.title}**`,
                creditedLine,
                `Open the paper page: ${viewerUrl}`,
                `PDF: ${pdfUrl}`,
                ...(attachmentUrl ? [`Download: ${attachmentUrl}`] : []),
                ...(textUrl ? [`Plain text: ${textUrl}`] : []),
                ...(previews.length
                  ? [
                      "Page scans:",
                      ...previews.map(
                        (preview) =>
                          `- page ${preview.page}: ${previewUrl(preview, "png")} (PNG), ${previewUrl(preview, "jpg")} (JPG)`,
                      ),
                    ]
                  : []),
              ]
            : [
                `**${paper.title}**`,
                creditedLine,
                `Open the paper page: ${viewerUrl}`,
                ...fileLines,
                ...(format === "file" ? pageLines : []),
                "",
                text,
              ];

      const content: McpContentBlock[] = [
        {
          type: "text",
          text: intro.join("\n"),
        },
      ];

      if (format !== "text") {
        content.push({
          type: "resource_link",
          uri: pdfUrl,
          name: paper.title,
          mimeType: "application/pdf",
          size: paper.bytes,
          description: paper.source,
        });
        if (attachmentUrl) {
          content.push({
            type: "resource_link",
            uri: attachmentUrl,
            name: `Download ${paper.title}`,
            mimeType: "application/pdf",
            size: paper.bytes,
            description: "Attachment response: saves the PDF instead of opening a viewer.",
          });
        }
      }

      if (format === "link" && previews.length) {
        content.push({
          type: "resource_link",
          uri: previewUrl(previews[0], "png"),
          name: `${paper.title}, page 1 (PNG)`,
          mimeType: "image/png",
          description: "Full-size page image; more pages are listed in structuredContent.previews.",
        });
        content.push({
          type: "resource_link",
          uri: previewUrl(previews[0], "jpg"),
          name: `${paper.title}, page 1 (JPG)`,
          mimeType: "image/jpeg",
          description: "Smaller page image; more pages are listed in structuredContent.previews.",
        });
      }

      let embeddedPdf = false;
      if (format === "file" && args.includePdf !== false) {
        const bytes = await readPublicAsset(paper.href);
        if (bytes && bytes.byteLength <= MAX_EMBED_BYTES) {
          content.push({
            type: "resource",
            resource: {
              uri: pdfUrl,
              mimeType: "application/pdf",
              blob: bytesToBase64(bytes),
            },
          });
          embeddedPdf = true;
        }
      }

      let embeddedImages = 0;
      let embeddedImageResources = 0;
      let imageResourceBytes = 0;
      if (imagePages.length) {
        if (!previews.length) {
          if (format === "images") {
            throw new ToolInputError(
              `No page previews are available for "${documentId}". Use format:"file" or format:"link".`,
            );
          }
        } else {
          for (const imagePage of imagePages) {
            const image = await readExamPreview(paper, imagePage, imageFormat);
            if (!image) continue;
            content.push({
              type: "image",
              data: bytesToBase64(image.bytes),
              mimeType: image.mimeType,
            });
            embeddedImages += 1;
            if (
              format === "images" &&
              embeddedImageResources < MAX_IMAGE_RESOURCES &&
              imageResourceBytes + image.bytes.byteLength <= MAX_IMAGE_RESOURCE_BYTES
            ) {
              content.push({
                type: "resource",
                resource: {
                  uri: `${base}${image.path}`,
                  mimeType: image.mimeType,
                  blob: bytesToBase64(image.bytes),
                },
              });
              embeddedImageResources += 1;
              imageResourceBytes += image.bytes.byteLength;
            }
          }
          if (format === "images" && embeddedImages === 0) {
            throw new ToolInputError(
              `Page ${page} is not available as an image. This document has ${paper.pages} page(s).`,
            );
          }
        }
      }

      const note =
        format === "link"
          ? "Only URLs were returned. attachmentUrl saves the PDF; every PNG/JPG page URL is listed in previews."
          : format === "text"
            ? 'Extracted text only. Use format:"file" for the actual PDF and format:"images" for page images.'
            : format === "images"
              ? `Page scans are embedded as ${embeddedImages} image block(s) and ${embeddedImageResources} image resource attachment(s), and repeated as markdown images, with no long text in between. viewerUrl opens the same pages as a normal web page if the client cannot show images inline.`
              : embeddedPdf && embeddedImages
                ? 'The actual PDF is attached as an application/pdf resource and page images are image blocks. If the client cannot render a PDF, use format:"images" with page or allPages.'
                : embeddedImages
                  ? "Page images are attached as image blocks; the PDF links above point at the original file."
                  : "Text and links are included; the binary could not be embedded on this request.";

      return {
        content,
        structuredContent: {
          document: {
            id: paper.id,
            title: paper.title,
            kind: paper.kind,
            paperCode: paper.paperCode,
            pages: paper.pages,
            bytes: paper.bytes,
            sha256: paper.sha256,
            source: paper.source,
            viewerUrl,
            downloadUrl: pdfUrl,
            attachmentUrl,
            textUrl,
            previews: previews.map((preview) => ({
              page: preview.page,
              pngUrl: previewUrl(preview, "png"),
              jpgUrl: previewUrl(preview, "jpg"),
            })),
          },
          viewerUrl,
          format,
          imageFormat,
          embeddedPdf,
          embeddedImages,
          embeddedImageResources,
          textChars: text.length,
          note,
        },
      } satisfies McpToolResultEnvelope;
    }
    case "get_paper_solutions": {
      const result = await listPublicPapersWithSolutions({
        subject: optionalString(args, "subject", 80),
        programme: optionalString(args, "programme", 80),
        examYear: optionalInt(args, "examYear", 1990, 2100),
        pageSize: optionalInt(args, "limit", 1, 50) ?? 10,
      });
      const examDocumentIdFor = (solutionUrl: string | null | undefined) => {
        if (!solutionUrl) return null;
        const absolute = absoluteUrl(solutionUrl);
        return examDocuments.find((document) => absoluteUrl(document.href) === absolute)?.id ?? null;
      };
      return {
        papers: result.items.map(({ paper, solutions }) => ({
          ...publicResource(paper),
          solutions: solutions.map((s) => ({
            title: s.title,
            solutionType: s.solutionType,
            solutionUrl: absoluteUrl(s.solutionUrl),
            examDocumentId: examDocumentIdFor(s.solutionUrl),
            summary: s.summary,
            examYear: s.examYear,
            verifiedStatus: s.verifiedStatus,
          })),
        })),
        total: result.total,
        note: "solutionUrl is only a link. Call get_exam_paper with examDocumentId to return the actual answer-key PDF and PNG/JPG page images.",
      };
    }
    case "get_solved_questions": {
      const result = await listPublicSolvedQuestions({
        subject: optionalString(args, "subject", 80),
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
      // Signup allows hyphens (e.g. "tarun-kumar"); this read tool must accept
      // the same set or whoami → get_profile breaks for a valid account.
      if (!/^[a-z0-9][a-z0-9_-]{2,29}$/i.test(username)) {
        throw new ToolInputError("username must be 3-30 characters: letters, numbers, underscores or hyphens.");
      }
      const profile = await getPublicProfileByUsername(username);
      if (!profile) {
        throw new ToolInputError(`No public profile found for "@${username}".`);
      }
      return publicProfile(profile);
    }
    case "get_studio_identity": {
      const base = siteBase();
      return {
        studio: {
          name: STUDIO_IDENTITY.name,
          homepage: base,
          about: `${base}/about`,
        },
        founder: {
          name: FOUNDER.name,
          handle: FOUNDER.handle,
          role: FOUNDER.role,
          quote: FOUNDER.quote,
          avatar: `${base}${FOUNDER.avatar}`,
          profile: `${base}/u/${FOUNDER.handle.toLowerCase()}`,
        },
        aiProduct: {
          name: AI_PRODUCT.name,
          role: AI_PRODUCT.role,
          url: AI_PRODUCT.url,
        },
        creativeLeads: STUDIO_IDENTITY.partners.map((partner) => ({
          name: partner.name,
          role: partner.role,
          quote: partner.quote,
          avatar: `${base}${partner.avatar}`,
          accentHex: partner.accentHex,
        })),
        source: "These are the exact names, roles and quotes rendered on the BlackStudy homepage. Quote them verbatim; do not substitute a different founder or invent staff.",
      };
    }
    case "get_site_index": {
      const base = siteBase();
      return {
        base,
        founder: {
          name: FOUNDER.name,
          handle: FOUNDER.handle,
          role: FOUNDER.role,
          about: `${base}/about`,
        },
        identityTool: "get_studio_identity",
        sitemap: `${base}/sitemap.xml`,
        robots: `${base}/robots.txt`,
        llms: `${base}/llms.txt`,
        rss: `${base}/feed.xml`,
        atom: `${base}/atom.xml`,
        openapi: `${base}/openapi.json`,
        api: `${base}/api/v1`,
        mcp: `${base}/mcp`,
        creatorMcp: `${base}/mcp/creator`,
        creatorDocs: `${base}/creator-mcp`,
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
