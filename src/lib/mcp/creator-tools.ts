import "server-only";
import { revalidatePath } from "next/cache";
import { and, count, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { articles, contributions, creatorMcpAudit, diaryAiSharing, diaryEntries, mediaUploads, subjects, userFollows, users } from "@/db/schema";
import {
  createCalendarItemRecord,
  deleteCalendarItemRecord,
  getOwnedCalendarItem,
  listCalendarChecks,
  listCalendarItems,
  listScheduledArticlesForUser,
  setCalendarItemCheck,
  updateCalendarItemRecord,
} from "@/db/calendar-queries";
import {
  expandCalendarItems,
  isCalendarKind,
  isCalendarRepeat,
  isIsoDateKey,
  istRangeToUtc,
  itemOccursOn,
  normalizeCalendarNotes,
  normalizeCalendarTitle,
  normalizeClockTime,
  type CalendarItem,
  type CalendarItemInput,
} from "@/lib/calendar-items";
import { toCalendarArticleSlots } from "@/lib/calendar-articles";
import { getEditableArticleById, getUserDashboardArticles } from "@/db/article-queries";
import { dayKey, getDiaryStreak, offsetDay } from "@/lib/diary-streak";
import {
  findApprovedDiaryGrant,
  findOrCreatePendingDiaryGrant,
  isDiaryLockedForUser,
} from "@/lib/diary-lock";
import {
  checkArticleQuality,
  qualityBlocks,
  qualityWarnings,
  type QualityIssue,
} from "@/lib/article-quality";
import { persistArticle } from "@/lib/article-service";
import { AI_PRODUCT, FOUNDER, STUDIO_IDENTITY, STUDIO_PARTNERS } from "@/lib/brand";
import { auditCreatorEvent, creatorEndpoints, type AuthenticatedActor } from "@/lib/creator/oauth";
import { CATALOG_TOOLS } from "@/lib/mcp/catalog";
import { getWritingSkill, listWritingSkills } from "@/lib/mcp/skills";
import { base64ToBytes, storeArticleMedia, storeSubmissionFile } from "@/lib/media-storage";
import { rateLimit, hashIp } from "@/lib/security";
import {
  ToolInputError,
  optionalInt,
  optionalString,
  requiredString,
  type McpContentBlock,
  type McpTool,
  type McpToolResultEnvelope,
} from "@/lib/mcp/protocol";
import { absoluteUrl } from "@/lib/seo/site";
import {
  articleSubmissionSchema,
  avatarUpdateSchema,
  isSafeHttpUrlOnly,
  parseSocialLinks,
  profileUpdateSchema,
  type UserSocialLinks,
} from "@/lib/validation/articles";

/**
 * Write tools for the authenticated Creator MCP. Everything an author can do
 * in /write is reachable here, under the same moderation rules, the same
 * hourly quota and the same ownership checks — the token can never act as
 * anyone but its own user.
 */

type ToolContext = {
  actor: AuthenticatedActor;
  ip: string;
};

const articleBodyProperties = {
  articleId: {
    type: "string",
    description:
      "Existing article id from list_my_articles. Omit to create a new article. Fields you omit on an update keep their current value.",
  },
  title: { type: "string", minLength: 4, maxLength: 140 },
  content: {
    type: "string",
    minLength: 20,
    maxLength: 40_000,
    description:
      "Full article body in Markdown. Replace the whole body; edit iteratively via get_my_article. Inline images use ![alt](/api/media/<uuid>) after upload_article_image.",
  },
  summary: { type: "string", maxLength: 300, description: "One-line teaser. Auto-generated from the body when omitted." },
  tags: { type: "string", maxLength: 200, description: "Comma-separated, max 5, lowercase." },
  subjectId: { type: "string", description: "Optional subject UUID from search_catalog subjects." },
  coverImageUrl: {
    type: "string",
    maxLength: 2000,
    description:
      "Cover image URL. REQUIRED to publish or schedule: use a direct image link (https://...jpg/png/webp) or the /api/media/<uuid> URL returned by upload_article_image.",
  },
  coverImageCredit: { type: "string", maxLength: 200 },
  seriesTitle: { type: "string", maxLength: 80 },
  seriesOrder: { type: "integer", minimum: 1, maximum: 200 },
  seoTitle: { type: "string", maxLength: 120 },
  metaDescription: { type: "string", maxLength: 240 },
} as const;

const WRITE_PROPERTIES = { ...articleBodyProperties } as const;

export const CREATOR_TOOLS: McpTool[] = [
  {
    name: "whoami",
    title: "Show the connected BlackStudy account",
    description:
      "Return the account this MCP connection acts as: @username, role, scopes, hourly write quota and profile links.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_my_profile",
    title: "Read my full profile",
    description:
      "The connected account's full profile: display name, @username, avatar, bio, location, website, social links and custom links, plus the account's own email/phone, article counts, total views, followers and following. Read this before editing so update_my_profile starts from real values.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "update_my_profile",
    title: "Edit my profile",
    description:
      "Full profile editor for the connected account. Send only the fields that change; omitted fields keep their current value. Send an empty string to clear bio, location, website, a social link or avatarUrl, and customLinks: [] to clear the custom links. Changing the username is checked for availability and reserved words first. The login email and phone stay read-only through MCP because changing them needs a verified inbox flow.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string", minLength: 2, maxLength: 50, description: "Display name shown on articles and the public profile." },
        username: {
          type: "string",
          minLength: 3,
          maxLength: 30,
          description: "3-30 characters: letters, numbers, underscores or hyphens. Reserved words are rejected.",
        },
        bio: { type: "string", maxLength: 280, description: "Public bio. Empty string clears it." },
        location: { type: "string", maxLength: 80, description: "Public location. Empty string clears it." },
        website: { type: "string", maxLength: 300, description: "http(s) URL. Empty string clears it." },
        github: { type: "string", maxLength: 300, description: "http(s) URL. Empty string clears it." },
        linkedin: { type: "string", maxLength: 300, description: "http(s) URL. Empty string clears it." },
        instagram: { type: "string", maxLength: 300, description: "http(s) URL. Empty string clears it." },
        youtube: { type: "string", maxLength: 300, description: "http(s) URL. Empty string clears it." },
        x: { type: "string", maxLength: 300, description: "X / Twitter URL. Empty string clears it." },
        customLinks: {
          type: "array",
          maxItems: 5,
          description: "Up to five custom links. Omit to keep the current set; send [] to clear all of them.",
          items: {
            type: "object",
            properties: {
              label: { type: "string", maxLength: 40 },
              url: { type: "string", maxLength: 300, description: "http(s) URL." },
            },
            required: ["url"],
            additionalProperties: false,
          },
        },
        avatarUrl: {
          type: "string",
          maxLength: 2000,
          description:
            "URL returned by upload_my_avatar, or an https image URL. Empty string removes the profile picture and restores initials.",
        },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "upload_my_avatar",
    title: "Upload and set my profile picture",
    description:
      "Store a JPG, PNG or WebP from base64 and set it as the connected account's profile picture in one call. Decoded file may be up to 1 MB on default storage or 2 MB when a CDN is configured. Returns the new avatarUrl, a profile link and the stored file details.",
    inputSchema: {
      type: "object",
      properties: {
        dataBase64: {
          type: "string",
          minLength: 40,
          maxLength: 3_000_000,
          description: "Raw base64 or a data:image/...;base64,... payload.",
        },
        filename: { type: "string", maxLength: 80, description: "Optional filename hint, e.g. tarun.jpg." },
      },
      required: ["dataBase64"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "list_my_articles",
    title: "List my articles",
    description:
      "Every article owned by the connected account (drafts, pending review, scheduled, published, rejected) with ids for editing.",
    inputSchema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["draft", "pending", "published", "scheduled", "rejected"],
          description: "Optional status filter.",
        },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_my_article",
    title: "Get one of my articles",
    description:
      "Full content of an article you own (any status), plus its editorial quality warnings. Use before editing.",
    inputSchema: {
      type: "object",
      properties: {
        articleId: { type: "string", description: "Article id from list_my_articles." },
        slug: { type: "string", description: "Article slug as an alternative to the id." },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "save_article_draft",
    title: "Save an article draft",
    description:
      "Create or update your article as a draft. Safe default: never changes a published article's live status. Fields omitted on update keep their current value. Returns editorial warnings (fix them before publishing).",
    inputSchema: {
      type: "object",
      properties: WRITE_PROPERTIES,
      required: ["title", "content"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "publish_article",
    title: "Publish an article",
    description:
      "Publish your article when the user explicitly asked for it. Requires a cover image (coverImageUrl). First article from a new account goes to admin review (status 'pending'); later ones go live immediately. The body must pass the editorial gate (300+ words, '##' headings, no stock AI phrasing) or the call fails with the exact fixes needed.",
    inputSchema: {
      type: "object",
      properties: WRITE_PROPERTIES,
      required: ["title", "content", "coverImageUrl"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "schedule_article",
    title: "Schedule an article",
    description:
      "Schedule an article to go live at a future time when the user gives a date. Requires the same editorial gate and cover as publishing. scheduledFor must be ISO 8601 with a timezone (for example 2026-12-10T09:00:00+05:30), at least 5 minutes ahead and within one year. A first article still needs admin approval before it can go live.",
    inputSchema: {
      type: "object",
      properties: {
        ...WRITE_PROPERTIES,
        scheduledFor: {
          type: "string",
          minLength: 10,
          maxLength: 40,
          description:
            "ISO 8601 date-time with an explicit timezone, e.g. 2026-12-10T09:00:00+05:30 or 2026-12-10T03:30:00.000Z.",
        },
      },
      required: ["title", "content", "coverImageUrl", "scheduledFor"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "upload_article_image",
    title: "Upload an image for an article",
    description:
      "Store a JPG, PNG, WebP or GIF from a base64 payload and return a URL. Use the URL as coverImageUrl, or embed it in the Markdown body as ![alt](url). Accepts a raw base64 string or a data:image/...;base64,... value. Decoded file must be under 1 MB on the default storage.",
    inputSchema: {
      type: "object",
      properties: {
        dataBase64: {
          type: "string",
          minLength: 40,
          maxLength: 1_500_000,
          description: "Raw base64 or a data:image/...;base64,... payload.",
        },
        filename: { type: "string", maxLength: 80, description: "Optional filename hint, e.g. dbms-unit-3.webp." },
        alt: { type: "string", maxLength: 160, description: "Optional alt text used in the returned Markdown snippet." },
      },
      required: ["dataBase64"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "upload_study_file",
    title: "Upload a question paper, answer key or notes file",
    description:
      "Store a real file from base64 and return a fileId plus a public URL. Accepts PDF, JPG, PNG and WebP. Use this when the user attaches or pastes a question paper, answer key, marking scheme or handwritten notes. PDFs must be under 1 MB; images are under 1 MB on default storage or 5 MB when a CDN is configured. Then call submit_study_material with the fileId so a human can review it.",
    inputSchema: {
      type: "object",
      properties: {
        dataBase64: {
          type: "string",
          minLength: 40,
          maxLength: 7_000_000,
          description:
            "Raw base64 or a data:application/pdf;base64,... / data:image/...;base64,... payload.",
        },
        filename: {
          type: "string",
          maxLength: 80,
          description: "Original filename, e.g. dbms-2024-question-paper.pdf.",
        },
      },
      required: ["dataBase64"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "submit_study_material",
    title: "Submit study material for review",
    description:
      "Send a link, an uploaded file (fileId from upload_study_file), or both to the BlackStudy review queue. Use kind=paper for question papers and pass solutionFileId or solutionUrl to pair an answer key; the admin approval then creates the paper→solution link automatically. Nothing goes public until a maintainer approves it. Check the copyright position first: never submit a paid textbook PDF or a paper you do not have the right to share.",
    inputSchema: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: ["note", "paper", "video", "resource"],
          description: "paper = previous-year question paper, note = notes/study guide.",
        },
        title: { type: "string", minLength: 4, maxLength: 140 },
        description: {
          type: "string",
          minLength: 20,
          maxLength: 1000,
          description: "What the file/link contains, the course and semester, and the source.",
        },
        subjectSlug: {
          type: "string",
          maxLength: 100,
          description: "Subject slug from search_catalog or list_subjects, e.g. dbms.",
        },
        url: {
          type: "string",
          maxLength: 2000,
          description: "Direct http(s) link instead of, or alongside, an uploaded file.",
        },
        fileId: {
          type: "string",
          description: "fileId returned by upload_study_file for the notes/question paper.",
        },
        solutionFileId: {
          type: "string",
          description: "fileId of the answer key or marking scheme (kind=paper only).",
        },
        solutionUrl: {
          type: "string",
          maxLength: 2000,
          description: "Link to the answer key or marking scheme (kind=paper only).",
        },
        examYear: {
          type: "integer",
          minimum: 1990,
          maximum: 2100,
          description: "Exam year for a previous-year paper.",
        },
        contributorName: {
          type: "string",
          maxLength: 40,
          description: "Optional display name; defaults to the connected account's name.",
        },
      },
      required: ["kind", "title", "description", "subjectSlug"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "list_my_submissions",
    title: "List my study-material submissions",
    description:
      "Every study file or link this account sent to the review queue, with its status (pending, approved, rejected) and file links.",
    inputSchema: {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["pending", "approved", "rejected"],
          description: "Optional status filter.",
        },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_submission",
    title: "Get one of my submissions",
    description:
      "Status and full detail for a submission you sent, including clickable resource links for the question paper, notes file and paired answer key.",
    inputSchema: {
      type: "object",
      properties: {
        submissionId: { type: "string", description: "Submission id from list_my_submissions." },
      },
      required: ["submissionId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_setup_guide",
    title: "BlackStudy Creator MCP setup guide",
    description:
      "Connection details, the founder and creative leads with their exact homepage lines, ready-to-paste configs for every client that really supports MCP, honest support levels for the rest, the file-submission flow, auth options, the full tool list, the editorial rules articles must pass and the writing skills (list_skills / get_skill) that teach the article pipeline, research method and hook formulas.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_my_diary_streak",
    title: "Get my diary streak",
    description: "Return only the connected account's writing streak and last-seven-days marks. This tool does not read page titles, text, tags, moods, media, or the diary-sharing permission; it remains available when diary content access is off.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "diary_sharing_status",
    title: "Check personal diary sharing",
    description: "Check whether this account has allowed its connected Creator MCP clients to use the private diary. Always call before any diary action.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "search_my_diary",
    title: "Search my private diary pages",
    description: "Search this account's private diary pages only when diary_sharing_status is enabled. If it is off, tell the user to enable ‘Share with my personal AI friends’ at the returned settings URL first. If the reply has pin_required, ask the user to approve the pending request on the BlackStudy settings page; never ask for the PIN in chat. Never infer diary content from other tools.",
    inputSchema: { type: "object", properties: { query: { type: "string", maxLength: 120 }, limit: { type: "integer", minimum: 1, maximum: 20 } }, additionalProperties: false },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "create_my_diary_entry",
    title: "Create a diary page for me",
    description: "Save a diary page only when the user explicitly asks you to write/save it and diary sharing is enabled. If sharing is off, return the enable-sharing instruction without storing anything. If the reply has pin_required, ask the user to approve the pending request on the BlackStudy settings page; never ask for the PIN in chat. This does not publish an article.",
    inputSchema: { type: "object", properties: { title: { type: "string", maxLength: 160 }, body: { type: "string", minLength: 1, maxLength: 20000 }, mood: { type: "string", enum: ["great", "good", "okay", "low", "tough"] }, tags: { type: "array", maxItems: 8, items: { type: "string", maxLength: 32 } } }, required: ["body"], additionalProperties: false },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "list_my_calendar",
    title: "Read my calendar",
    description:
      "List the connected account's reminders, habits, tasks and events for an IST date range, with one expanded occurrence per date. Also returns scheduled article slots (read-only here) and which habit days are already checked.",
    inputSchema: {
      type: "object",
      properties: {
        from: { type: "string", description: "First IST date, YYYY-MM-DD. Defaults to today." },
        to: { type: "string", description: "Last IST date, YYYY-MM-DD. Defaults to 30 days after from." },
        includeArticles: { type: "boolean", default: true, description: "Include the account's scheduled article slots." },
      },
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "create_my_calendar_item",
    title: "Create a calendar item",
    description:
      "Create a reminder, habit, task or one-off event for the connected account. Dates are IST civil dates; times are 24-hour IST clock strings. A habit with repeat=daily or weekly appears on every matching date until it is deleted.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", minLength: 1, maxLength: 120 },
        itemDate: { type: "string", description: "First occurrence, YYYY-MM-DD in IST." },
        kind: { type: "string", enum: ["event", "reminder", "habit", "task"], default: "event" },
        startTime: { type: "string", description: "Optional HH:MM (24-hour, IST), e.g. 09:00." },
        endTime: { type: "string", description: "Optional HH:MM, must be after startTime." },
        repeat: { type: "string", enum: ["none", "daily", "weekly"], default: "none" },
        notes: { type: "string", maxLength: 2000 },
      },
      required: ["title", "itemDate"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "update_my_calendar_item",
    title: "Update a calendar item",
    description:
      "Edit one of the connected account's calendar items. Send only the fields that change; omitted fields keep their current value. An empty startTime or endTime clears that time. The item must belong to this account.",
    inputSchema: {
      type: "object",
      properties: {
        itemId: { type: "string", description: "Id from list_my_calendar." },
        title: { type: "string", minLength: 1, maxLength: 120 },
        itemDate: { type: "string", description: "YYYY-MM-DD in IST." },
        kind: { type: "string", enum: ["event", "reminder", "habit", "task"] },
        startTime: { type: "string", description: "HH:MM, or an empty string to clear." },
        endTime: { type: "string", description: "HH:MM, or an empty string to clear." },
        repeat: { type: "string", enum: ["none", "daily", "weekly"] },
        notes: { type: "string", maxLength: 2000 },
      },
      required: ["itemId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "delete_my_calendar_item",
    title: "Delete a calendar item",
    description:
      "Delete one of the connected account's reminders, habits, tasks or events, including all its checked days. Only call after the user explicitly asks to delete it.",
    inputSchema: {
      type: "object",
      properties: { itemId: { type: "string", description: "Id from list_my_calendar." } },
      required: ["itemId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "toggle_my_habit",
    title: "Check or uncheck a habit day",
    description:
      "Mark a habit/task complete (or incomplete) on one IST date. Omit checked to toggle the current state. The item and date must both belong to this account's schedule.",
    inputSchema: {
      type: "object",
      properties: {
        itemId: { type: "string", description: "Habit or task id from list_my_calendar." },
        date: { type: "string", description: "IST date, YYYY-MM-DD. Defaults to today." },
        checked: { type: "boolean", description: "true to check, false to uncheck. Omit to toggle." },
      },
      required: ["itemId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "list_skills",
    title: "List BlackStudy writing skills",
    description:
      "Index of the writing playbooks this server teaches: article-pipeline (seven gated stages), research-method (source pack and claim table) and attention-hooks (the 3-second test). Returns id, name, description and whenToUse for each — call get_skill with an id for the full playbook. Read the matching skill before drafting so the piece follows the same quality path every BlackStudy editor uses.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_skill",
    title: "Read a BlackStudy writing skill",
    description:
      "Return the full markdown playbook of one writing skill: the stage-by-stage gates of article-pipeline, the sourcing rules of research-method, or the hook formulas and title rules of attention-hooks. Call list_skills first for the ids.",
    inputSchema: {
      type: "object",
      properties: {
        skillId: {
          type: "string",
          description: "Skill id from list_skills, for example article-pipeline.",
        },
      },
      required: ["skillId"],
      additionalProperties: false,
    },
    outputSchema: { type: "object", additionalProperties: true },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
];

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function statusFilter(value: string | undefined) {
  const allowed = ["draft", "pending", "published", "scheduled", "rejected"];
  if (value && !allowed.includes(value)) {
    throw new ToolInputError(`status must be one of: ${allowed.join(", ")}.`);
  }
  return value;
}

function uuidish(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/** Merge an MCP patch over an existing item; omitted fields keep their value. */
function readCalendarInput(
  rawArgs: Record<string, unknown>,
  existing?: CalendarItem,
): CalendarItemInput {
  const title =
    rawArgs.title !== undefined ? normalizeCalendarTitle(rawArgs.title) : existing?.title ?? "";
  if (!title) throw new ToolInputError("title cannot be empty.");

  const itemDate =
    rawArgs.itemDate !== undefined
      ? String(rawArgs.itemDate ?? "").trim()
      : existing?.itemDate ?? "";
  if (!isIsoDateKey(itemDate)) {
    throw new ToolInputError("itemDate must be a real IST date in YYYY-MM-DD form.");
  }

  let kind = existing?.kind ?? "event";
  if (rawArgs.kind !== undefined) {
    const value = String(rawArgs.kind ?? "");
    if (!isCalendarKind(value)) {
      throw new ToolInputError("kind must be event, reminder, habit or task.");
    }
    kind = value;
  }

  let repeat = existing?.repeat ?? "none";
  if (rawArgs.repeat !== undefined) {
    const value = String(rawArgs.repeat ?? "");
    if (!isCalendarRepeat(value)) {
      throw new ToolInputError("repeat must be none, daily or weekly.");
    }
    repeat = value;
  }

  let startTime = existing?.startTime ?? null;
  if (rawArgs.startTime !== undefined) {
    startTime = normalizeClockTime(rawArgs.startTime);
    if (String(rawArgs.startTime ?? "").trim() && !startTime) {
      throw new ToolInputError("startTime must be HH:MM in 24-hour IST.");
    }
  }

  let endTime = existing?.endTime ?? null;
  if (rawArgs.endTime !== undefined) {
    endTime = normalizeClockTime(rawArgs.endTime);
    if (String(rawArgs.endTime ?? "").trim() && !endTime) {
      throw new ToolInputError("endTime must be HH:MM in 24-hour IST.");
    }
  }
  if (!startTime) endTime = null;
  if (startTime && endTime && endTime <= startTime) {
    throw new ToolInputError("endTime must be later than startTime.");
  }

  return {
    title,
    notes:
      rawArgs.notes !== undefined
        ? normalizeCalendarNotes(rawArgs.notes)
        : existing?.notes ?? "",
    kind,
    itemDate,
    startTime,
    endTime,
    repeat,
  };
}

/** Best-effort audit trail; a logging failure must never undo the write. */
async function dbAudit(
  actor: AuthenticatedActor,
  event: typeof creatorMcpAudit.$inferInsert["event"],
  detail: string,
) {
  await (await getDb())
    .insert(creatorMcpAudit)
    .values({
      id: crypto.randomUUID(),
      userId: actor.userId,
      tokenId: actor.tokenId,
      event,
      detail,
      createdAt: new Date().toISOString(),
    })
    .catch(() => undefined);
}

type ExistingArticle = {
  id: string;
  slug: string;
  status: string;
  title: string;
  summary: string;
  content: string;
  tags: string;
  subjectId: string | null;
  coverImageUrl: string | null;
  coverImageCredit: string | null;
  theme: string;
  accent: string;
  coverColor: string | null;
  themeHex: string | null;
  accentHex: string | null;
  seoTitle: string | null;
  metaDescription: string | null;
  seriesTitle: string | null;
  seriesOrder: number | null;
};

async function loadOwnedArticle(articleId: string, authorId: string): Promise<ExistingArticle> {
  const db = await getDb();
  const [row] = await db
    .select({
      id: articles.id,
      slug: articles.slug,
      status: articles.status,
      title: articles.title,
      summary: articles.summary,
      content: articles.content,
      tags: articles.tags,
      subjectId: articles.subjectId,
      coverImageUrl: articles.coverImageUrl,
      coverImageCredit: articles.coverImageCredit,
      theme: articles.theme,
      accent: articles.accent,
      coverColor: articles.coverColor,
      themeHex: articles.themeHex,
      accentHex: articles.accentHex,
      seoTitle: articles.seoTitle,
      metaDescription: articles.metaDescription,
      seriesTitle: articles.seriesTitle,
      seriesOrder: articles.seriesOrder,
    })
    .from(articles)
    .where(and(eq(articles.id, articleId), eq(articles.authorId, authorId)))
    .limit(1);
  if (!row) {
    throw new ToolInputError(`No article with id "${articleId}" belongs to this account.`);
  }
  return row;
}

function tagsToCommaList(raw: string): string {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((v): v is string => typeof v === "string").join(", ");
    }
  } catch {
    // Stored tags are JSON; anything else is already unusable.
  }
  return "";
}

type ArticleToolArgs = {
  articleId?: string;
  title: string;
  content: string;
  summary?: string;
  tags?: string;
  subjectId?: string;
  coverImageUrl?: string;
  coverImageCredit?: string;
  seriesTitle?: string;
  seriesOrder?: number;
  scheduledFor?: string;
  seoTitle?: string;
  metaDescription?: string;
};

function readArticleArgs(args: Record<string, unknown>): ArticleToolArgs {
  const articleId = optionalString(args, "articleId", 64);
  if (articleId && !uuidish(articleId)) {
    throw new ToolInputError("articleId must be the UUID returned by list_my_articles.");
  }
  const seriesOrder = optionalInt(args, "seriesOrder", 1, 200);
  return {
    ...(articleId ? { articleId } : {}),
    title: requiredString(args, "title", 140),
    content: requiredString(args, "content", 40_000),
    summary: optionalString(args, "summary", 300),
    tags: optionalString(args, "tags", 200),
    subjectId: optionalString(args, "subjectId", 64),
    coverImageUrl: optionalString(args, "coverImageUrl", 2000),
    coverImageCredit: optionalString(args, "coverImageCredit", 200),
    seriesTitle: optionalString(args, "seriesTitle", 80),
    ...(seriesOrder ? { seriesOrder } : {}),
    scheduledFor: optionalString(args, "scheduledFor", 40),
    seoTitle: optionalString(args, "seoTitle", 120),
    metaDescription: optionalString(args, "metaDescription", 240),
  };
}

/**
 * Omitted fields keep their stored value so a small edit never silently drops
 * the cover, tags, subject or theme the author already set in the editor.
 */
function mergeForUpdate(existing: ExistingArticle, args: ArticleToolArgs) {
  const keep = <T>(next: T | undefined, prev: T): T => (next === undefined || next === "" ? prev : next);
  return {
    articleId: existing.id,
    title: args.title,
    content: args.content,
    summary: keep(args.summary, existing.summary),
    tags: keep(args.tags, tagsToCommaList(existing.tags)),
    subjectId: keep(args.subjectId, existing.subjectId ?? ""),
    coverImageUrl: keep(args.coverImageUrl, existing.coverImageUrl ?? ""),
    coverImageCredit: keep(args.coverImageCredit, existing.coverImageCredit ?? ""),
    seriesTitle: keep(args.seriesTitle, existing.seriesTitle ?? ""),
    ...(args.seriesOrder || existing.seriesOrder
      ? { seriesOrder: args.seriesOrder ?? existing.seriesOrder ?? undefined }
      : {}),
    seoTitle: keep(args.seoTitle, existing.seoTitle ?? ""),
    metaDescription: keep(args.metaDescription, existing.metaDescription ?? ""),
    theme: existing.theme,
    accent: existing.accent,
    coverColor: existing.coverColor ?? "",
    themeHex: existing.themeHex ?? "",
    accentHex: existing.accentHex ?? "",
    intent: "draft" as const,
  };
}

function newArticleInput(args: ArticleToolArgs, intent: "draft" | "publish" | "schedule") {
  return {
    ...(args.articleId ? { articleId: args.articleId } : {}),
    title: args.title,
    content: args.content,
    ...(args.summary ? { summary: args.summary } : {}),
    ...(args.tags ? { tags: args.tags } : {}),
    ...(args.subjectId ? { subjectId: args.subjectId } : {}),
    ...(args.coverImageUrl ? { coverImageUrl: args.coverImageUrl } : {}),
    ...(args.coverImageCredit ? { coverImageCredit: args.coverImageCredit } : {}),
    ...(args.seriesTitle ? { seriesTitle: args.seriesTitle } : {}),
    ...(args.seriesOrder ? { seriesOrder: args.seriesOrder } : {}),
    ...(args.scheduledFor ? { scheduledFor: args.scheduledFor } : {}),
    ...(args.seoTitle ? { seoTitle: args.seoTitle } : {}),
    ...(args.metaDescription ? { metaDescription: args.metaDescription } : {}),
    intent,
  };
}

function parseInput(raw: unknown) {
  const parsed = articleSubmissionSchema.safeParse(raw);
  if (!parsed.success) {
    const messages = parsed.error.issues.slice(0, 4).map((issue) => {
      const where = issue.path.join(".");
      return where ? `${where}: ${issue.message}` : issue.message;
    });
    throw new ToolInputError(`Article validation failed — ${messages.join("; ")}`);
  }
  return parsed.data;
}

function issueLines(issues: QualityIssue[]) {
  return issues.map((issue, index) => `${index + 1}. [${issue.level}] ${issue.message}`).join("\n");
}

function readScheduledFor(rawArgs: Record<string, unknown>) {
  const raw = requiredString(rawArgs, "scheduledFor", 40);
  const when = Date.parse(raw);
  if (!Number.isFinite(when)) {
    throw new ToolInputError(
      "scheduledFor must be an ISO 8601 timestamp with a timezone, e.g. 2026-12-10T09:00:00+05:30.",
    );
  }
  const now = Date.now();
  if (when < now + 5 * 60_000) {
    throw new ToolInputError("scheduledFor must be at least 5 minutes from now.");
  }
  if (when > now + 365 * 86_400_000) {
    throw new ToolInputError("scheduledFor must be within the next year.");
  }
  return new Date(when).toISOString();
}

/**
 * MCP clients send an already-encoded image; the decoded bytes still go
 * through storeArticleMedia's magic-byte check, so a disguised HTML/SVG file
 * cannot become an article asset.
 */
function readBase64Image(raw: unknown) {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new ToolInputError("dataBase64 is required.");
  }
  const cleaned = raw
    .trim()
    .replace(/^data:[^;]+;base64,/i, "")
    .replace(/\s+/g, "");
  if (cleaned.length < 40) {
    throw new ToolInputError("dataBase64 does not contain an image.");
  }
  if (cleaned.length > 1_500_000) {
    throw new ToolInputError("Image payload is too large. Keep the decoded file under 1 MB.");
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
    throw new ToolInputError("dataBase64 is not valid base64.");
  }
  return cleaned;
}

/**
 * PDFs and photos arrive as base64 from the chat client. The transport cap is
 * generous (5 MB decoded) because a CDN-backed image may legitimately be that
 * large; the storage layer applies the real per-type limit after magic-byte
 * detection.
 */
function readBase64File(raw: unknown) {
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new ToolInputError("dataBase64 is required.");
  }
  const cleaned = raw
    .trim()
    .replace(/^data:[^;]+;base64,/i, "")
    .replace(/\s+/g, "");
  if (cleaned.length < 40) {
    throw new ToolInputError("dataBase64 does not contain a file.");
  }
  if (cleaned.length > 7_000_000) {
    throw new ToolInputError("File is too large. Images max out at 5 MB; PDFs must be under 1 MB.");
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
    throw new ToolInputError("dataBase64 is not valid base64.");
  }
  return cleaned;
}

function readHttpUrl(args: Record<string, unknown>, key: string): string | undefined {
  const value = optionalString(args, key, 2000);
  if (!value) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new ToolInputError(`${key} must be an absolute http(s) URL.`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ToolInputError(`${key} must be an absolute http(s) URL.`);
  }
  return parsed.toString();
}

type SubmissionFileMeta = {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
};

/**
 * A `fileId` is only a pointer, so ownership is checked server-side: a token
 * must never be able to attach another author's upload to its own submission.
 */
async function loadOwnedSubmissionFile(fileId: string, userId: string): Promise<SubmissionFileMeta> {
  const db = await getDb();
  const [row] = await db
    .select({
      id: mediaUploads.id,
      uploaderId: mediaUploads.uploaderId,
      filename: mediaUploads.filename,
      mimeType: mediaUploads.mimeType,
      sizeBytes: mediaUploads.sizeBytes,
      purpose: mediaUploads.purpose,
      url: mediaUploads.url,
    })
    .from(mediaUploads)
    .where(eq(mediaUploads.id, fileId))
    .limit(1);

  if (!row || row.uploaderId !== userId || row.purpose !== "submission") {
    throw new ToolInputError(
      "fileId does not belong to an uploaded study file on this account. Call upload_study_file first.",
    );
  }
  return {
    id: row.id,
    filename: row.filename,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    url: absoluteUrl(row.url ?? `/api/media/${row.id}`),
  };
}

type SubmissionView = {
  submissionId: string;
  kind: string;
  title: string;
  description: string;
  status: string;
  subjectId: string | null;
  examYear: number | null;
  link: string | null;
  file: SubmissionFileMeta | null;
  solution: SubmissionFileMeta | null;
  solutionUrl: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

function viewFile(
  mediaId: string | null,
  media: Map<string, SubmissionFileMeta>,
): SubmissionFileMeta | null {
  if (!mediaId) return null;
  return media.get(mediaId) ?? null;
}

function submissionLink(
  file: SubmissionFileMeta,
  description: string,
): McpContentBlock {
  return {
    type: "resource_link",
    uri: file.url,
    name: file.filename,
    mimeType: file.mimeType,
    size: file.sizeBytes,
    description,
  };
}

function submissionEnvelope(view: SubmissionView): McpToolResultEnvelope {
  const lines = [
    `Submission ${view.submissionId}: ${view.title}`,
    `Status: ${view.status}`,
    `Kind: ${view.kind}`,
    ...(view.examYear ? [`Exam year: ${view.examYear}`] : []),
    ...(view.status === "pending"
      ? ["A maintainer still has to review it; nothing is public yet."]
      : view.status === "approved"
        ? ["Approved and published in the library."]
        : ["Rejected by a maintainer; it will not be published."]),
  ];
  const content: McpContentBlock[] = [{ type: "text", text: lines.join("\n") }];
  if (view.link) {
    content.push({
      type: "resource_link",
      uri: view.link,
      name: `${view.title} (submitted link)`,
      description: "Original link supplied with the submission.",
    });
  }
  if (view.file) content.push(submissionLink(view.file, "Question paper, notes or study file."));
  if (view.solution) content.push(submissionLink(view.solution, "Answer key or marking scheme."));
  if (view.solutionUrl) {
    content.push({
      type: "resource_link",
      uri: view.solutionUrl,
      name: `${view.title} (answer key link)`,
      description: "Answer key or marking scheme supplied as a link.",
    });
  }
  return { content, structuredContent: view };
}

async function loadSubmissionMedia(ids: string[]): Promise<Map<string, SubmissionFileMeta>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const db = await getDb();
  const rows = await db
    .select({
      id: mediaUploads.id,
      filename: mediaUploads.filename,
      mimeType: mediaUploads.mimeType,
      sizeBytes: mediaUploads.sizeBytes,
      url: mediaUploads.url,
    })
    .from(mediaUploads)
    .where(inArray(mediaUploads.id, unique));
  return new Map(
    rows.map((row) => [
      row.id,
      {
        id: row.id,
        filename: row.filename,
        mimeType: row.mimeType,
        sizeBytes: row.sizeBytes,
        url: absoluteUrl(row.url ?? `/api/media/${row.id}`),
      },
    ]),
  );
}

function submissionStatusFilter(value: string | undefined) {
  const allowed = ["pending", "approved", "rejected"];
  if (value && !allowed.includes(value)) {
    throw new ToolInputError(`status must be one of: ${allowed.join(", ")}.`);
  }
  return value;
}

type OwnProfileRow = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  socialLinks: string;
  role: "member" | "trusted" | "banned";
  verifiedBadge: number;
  createdAt: string;
  updatedAt: string;
};

const PROFILE_SOCIAL_KEYS = ["github", "linkedin", "instagram", "youtube", "x"] as const;

async function loadOwnProfileRow(userId: string): Promise<OwnProfileRow> {
  const db = await getDb();
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
      phone: users.phone,
      avatarUrl: users.avatarUrl,
      bio: users.bio,
      location: users.location,
      website: users.website,
      socialLinks: users.socialLinks,
      role: users.role,
      verifiedBadge: users.verifiedBadge,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) throw new ToolInputError("Account not found.");
  return row;
}

/**
 * The full self-view. Email and phone are included because this is the
 * account owner reading their own row through their own token; they are never
 * exposed by the public `get_profile` catalog tool.
 */
async function profilePayload(row: OwnProfileRow) {
  const db = await getDb();
  const [{ counts }, followerCount, followingCount, viewRows] = await Promise.all([
    getUserDashboardArticles(row.id),
    db
      .select({ value: count() })
      .from(userFollows)
      .where(eq(userFollows.followingId, row.id)),
    db
      .select({ value: count() })
      .from(userFollows)
      .where(eq(userFollows.followerId, row.id)),
    db
      .select({ viewCount: articles.viewCount })
      .from(articles)
      .where(eq(articles.authorId, row.id)),
  ]);

  return {
    id: row.id,
    name: row.name,
    username: row.username,
    email: row.email,
    phone: row.phone,
    avatarUrl: row.avatarUrl,
    avatarAbsoluteUrl: row.avatarUrl ? absoluteUrl(row.avatarUrl) : null,
    bio: row.bio,
    location: row.location,
    website: row.website,
    socialLinks: parseSocialLinks(row.socialLinks),
    role: row.role,
    verifiedBadge: Boolean(row.verifiedBadge),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    profileUrl: absoluteUrl(`/u/${row.username}`),
    stats: {
      ...counts,
      totalViews: viewRows.reduce((total, item) => total + (item.viewCount ?? 0), 0),
      followers: followerCount[0]?.value ?? 0,
      following: followingCount[0]?.value ?? 0,
    },
    editableFields: [
      "name",
      "username",
      "bio",
      "location",
      "website",
      ...PROFILE_SOCIAL_KEYS,
      "customLinks",
      "avatarUrl",
    ],
    readOnlyFields: ["email", "phone"],
    note:
      "Email and phone stay read-only through MCP because changing a login identifier needs a verified inbox flow. Everything else on the public profile is editable.",
  };
}

/** An empty string is a deliberate clear, so it must survive the read. */
function readProfileText(
  rawArgs: Record<string, unknown>,
  key: string,
  max: number,
): string | undefined {
  const value = rawArgs[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw new ToolInputError(`${key} must be a string.`);
  }
  if (value.length > max) {
    throw new ToolInputError(`${key} must be under ${max} characters.`);
  }
  return value.trim();
}

function readProfileCustomLinks(
  rawArgs: Record<string, unknown>,
): { label: string; url: string }[] | undefined {
  const value = rawArgs.customLinks;
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    throw new ToolInputError("customLinks must be an array of { label, url } objects.");
  }
  if (value.length > 5) {
    throw new ToolInputError("customLinks supports at most five links.");
  }

  return value.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new ToolInputError(`customLinks[${index}] must be an object with label and url.`);
    }
    const record = item as Record<string, unknown>;
    const url = typeof record.url === "string" ? record.url.trim() : "";
    const label = typeof record.label === "string" ? record.label.trim() : "";
    if (!url) {
      throw new ToolInputError(`customLinks[${index}].url is required.`);
    }
    if (url.length > 300) {
      throw new ToolInputError(`customLinks[${index}].url must be under 300 characters.`);
    }
    if (!isSafeHttpUrlOnly(url)) {
      throw new ToolInputError(`customLinks[${index}].url must be a valid http(s) URL.`);
    }
    if (label.length > 40) {
      throw new ToolInputError(`customLinks[${index}].label must be under 40 characters.`);
    }
    return { label: label || `Link ${index + 1}`, url };
  });
}

function assertScope(
  actor: AuthenticatedActor,
  scope: "articles:write" | "articles:publish" | "calendar:read" | "calendar:write",
) {
  if (!actor.scope.has(scope)) {
    throw new ToolInputError(
      `This token is missing the "${scope}" scope. Re-authorize with the full scope set.`,
    );
  }
}

function authorFrom(actor: AuthenticatedActor) {
  return {
    id: actor.userId,
    name: actor.name,
    username: actor.username,
    role: actor.role,
    verifiedBadge: actor.verifiedBadge,
  };
}

/**
 * The diary PIN gate for AI clients. A browser unlock does not count: the
 * owner approves one request on a BlackStudy screen, and the agent receives a
 * ten-minute grant scoped to this token. The PIN itself never leaves the page.
 */
async function diaryPinGate(actor: AuthenticatedActor, toolName: string, action: "read" | "write") {
  if (!(await isDiaryLockedForUser(actor.userId))) return null;
  if (await findApprovedDiaryGrant(actor.userId, actor.tokenId)) return null;

  const pending = await findOrCreatePendingDiaryGrant(actor.userId, actor.tokenId, toolName);
  const settingsUrl = absoluteUrl("/settings/ai-access");
  return {
    enabled: true,
    pin_required: true,
    requiredAction: "approve_diary_grant",
    requestId: pending.id,
    requestExpiresAt: pending.expiresAt,
    settingsUrl,
    message: `The diary is locked with a PIN. Ask the user to open ${settingsUrl}, find the pending request from this AI client, and approve it with their PIN. Never ask for the PIN in chat; the client never receives it. No diary page was ${action === "read" ? "read" : "saved"}.`,
  };
}

/* -------------------------------------------------------------------------- */
/* Handlers                                                                   */
/* -------------------------------------------------------------------------- */

export async function callCreatorTool(
  name: string,
  rawArgs: Record<string, unknown>,
  ctx: ToolContext,
): Promise<unknown> {
  const { actor, ip } = ctx;

  switch (name) {
    case "get_my_diary_streak": {
      const db = await getDb();
      const pages = await db.select({ entryDate: diaryEntries.entryDate }).from(diaryEntries)
        .where(and(eq(diaryEntries.userId, actor.userId), eq(diaryEntries.status, "sealed")))
        .orderBy(desc(diaryEntries.entryDate)).limit(10_000);
      const streak = getDiaryStreak(pages.map((page) => page.entryDate));
      return { ...streak, diaryContentRead: false, diarySharingRequired: false };
    }

    case "diary_sharing_status": {
      const db = await getDb();
      const [row] = await db.select({ enabled: diaryAiSharing.enabled }).from(diaryAiSharing).where(eq(diaryAiSharing.userId, actor.userId)).limit(1);
      const pinLockEnabled = await isDiaryLockedForUser(actor.userId);
      const grant = pinLockEnabled ? await findApprovedDiaryGrant(actor.userId, actor.tokenId) : null;
      const enabled = row?.enabled === 1;
      return {
        enabled,
        pinLockEnabled,
        pinGrantActive: Boolean(grant),
        pinGrantExpiresAt: grant?.expiresAt ?? null,
        settingsUrl: absoluteUrl("/settings/ai-access"),
        instruction: !enabled
          ? "Diary sharing is off. Tell the user: ‘Please open BlackStudy → AI and MCP access and turn on Share with my personal AI friends. I cannot read or write diary pages until they do.’ Do not retry diary tools until enabled."
          : pinLockEnabled && !grant
            ? "Diary sharing is on, but the diary PIN is still closed to this client. Ask the user to approve the pending diary request at the settings URL with their PIN. Never ask for the PIN in chat."
            : "Diary access is available for this account.",
      };
    }

    case "search_my_diary": {
      const db = await getDb();
      const [sharing] = await db.select({ enabled: diaryAiSharing.enabled }).from(diaryAiSharing).where(eq(diaryAiSharing.userId, actor.userId)).limit(1);
      if (sharing?.enabled !== 1) return { enabled: false, settingsUrl: absoluteUrl("/settings/ai-access"), message: "Diary sharing is off. Tell the user to enable ‘Share with my personal AI friends’ in BlackStudy → AI and MCP access first. No diary page content was read." };
      const gate = await diaryPinGate(actor, "search_my_diary", "read");
      if (gate) return gate;
      const query = optionalString(rawArgs, "query", 120) ?? "";
      const limit = optionalInt(rawArgs, "limit", 1, 20) ?? 10;
      const rows = await db.select({ id: diaryEntries.id, pageNumber: diaryEntries.pageNumber, title: diaryEntries.title, body: diaryEntries.body, mood: diaryEntries.mood, tags: diaryEntries.tags, entryDate: diaryEntries.entryDate })
        .from(diaryEntries).where(and(eq(diaryEntries.userId, actor.userId), eq(diaryEntries.status, "sealed"), ...(query ? [sql`lower(${diaryEntries.title} || ' ' || ${diaryEntries.body} || ' ' || ${diaryEntries.tags}) LIKE ${`%${query.toLowerCase()}%`}`] : [])))
        .orderBy(desc(diaryEntries.pageNumber)).limit(limit);
      return { enabled: true, pinVerified: true, entries: rows.map((row) => ({ ...row, body: row.body.slice(0, 1200) })) };
    }

    case "create_my_diary_entry": {
      const db = await getDb();
      const [sharing] = await db.select({ enabled: diaryAiSharing.enabled }).from(diaryAiSharing).where(eq(diaryAiSharing.userId, actor.userId)).limit(1);
      if (sharing?.enabled !== 1) return { enabled: false, settingsUrl: absoluteUrl("/settings/ai-access"), message: "Diary sharing is off. Tell the user to enable ‘Share with my personal AI friends’ in BlackStudy → AI and MCP access first. Nothing was saved." };
      const gate = await diaryPinGate(actor, "create_my_diary_entry", "write");
      if (gate) return gate;
      const body = requiredString(rawArgs, "body", 20000);
      const title = optionalString(rawArgs, "title", 160) ?? "";
      const mood = optionalString(rawArgs, "mood", 12) ?? null;
      const tags = Array.isArray(rawArgs.tags) ? rawArgs.tags.filter((tag): tag is string => typeof tag === "string").slice(0, 8).map((tag) => tag.slice(0, 32)) : [];
      const limited = await rateLimit("mcp:diary-write", actor.userId, 20, 3600);
      if (!limited.allowed) throw new ToolInputError("Diary save limit reached. Try again later.");
      const now = new Date().toISOString();
      const id = crypto.randomUUID();
      const [created] = await db.insert(diaryEntries).values({
        id,
        userId: actor.userId,
        title,
        body,
        mood,
        tags: JSON.stringify(tags),
        status: "sealed",
        pageNumber: sql`(SELECT COALESCE(MAX(${diaryEntries.pageNumber}), 0) + 1 FROM ${diaryEntries} WHERE ${diaryEntries.userId} = ${actor.userId})`,
        entryDate: now,
        createdAt: now,
        updatedAt: now,
      }).returning({ pageNumber: diaryEntries.pageNumber });
      await db.insert(creatorMcpAudit).values({ id: crypto.randomUUID(), userId: actor.userId, tokenId: actor.tokenId, event: "diary_entry_created", detail: "Creator MCP created a diary page", createdAt: now }).catch(() => undefined);
      return { saved: true, pageId: id, entryId: id, pageNumber: created?.pageNumber ?? null, title: title || "Untitled page", entryDate: now, pinVerified: true, message: "Saved as a page in the user's private diary. It is not a public article." };
    }

    case "list_my_calendar": {
      assertScope(actor, "calendar:read");
      const today = dayKey(new Date());
      const from = optionalString(rawArgs, "from", 10) ?? today;
      const to = optionalString(rawArgs, "to", 10) ?? offsetDay(from, 30);
      if (!isIsoDateKey(from) || !isIsoDateKey(to) || to < from) {
        throw new ToolInputError("from and to must be real IST dates in YYYY-MM-DD form, with to >= from.");
      }
      if (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) > 366 * 86_400_000) {
        throw new ToolInputError("The range is capped at 366 days.");
      }

      const items = await listCalendarItems(actor.userId, from, to);
      const checks = await listCalendarChecks(actor.userId, from, to);
      const checkedByItem = new Map<string, string[]>();
      for (const check of checks) {
        const dates = checkedByItem.get(check.itemId) ?? [];
        dates.push(check.checkDate);
        checkedByItem.set(check.itemId, dates);
      }

      const includeArticles = rawArgs.includeArticles !== false;
      const range = istRangeToUtc(from, to);
      const scheduledArticles = includeArticles
        ? toCalendarArticleSlots(
            await listScheduledArticlesForUser(actor.userId, range.fromIso, range.toIso),
          )
        : [];

      return {
        timezone: "Asia/Kolkata",
        from,
        to,
        items: items.map((item) => ({
          ...item,
          checkedDates: checkedByItem.get(item.id) ?? [],
        })),
        occurrences: expandCalendarItems(items, from, to).map(({ date, items: dayItems }) => ({
          date,
          items: dayItems.map((item) => ({
            id: item.id,
            title: item.title,
            kind: item.kind,
            startTime: item.startTime,
            endTime: item.endTime,
            repeat: item.repeat,
            checked: (checkedByItem.get(item.id) ?? []).includes(date),
          })),
        })),
        scheduledArticles: scheduledArticles.map((slot) => ({
          id: slot.id,
          slug: slot.slug,
          title: slot.title,
          status: slot.status,
          date: slot.date,
          time: slot.time,
        })),
        calendarUrl: absoluteUrl("/calendar"),
        note: "Dates and times are IST. Scheduled article slots are read-only here; use schedule_article to change one.",
      };
    }

    case "create_my_calendar_item": {
      assertScope(actor, "calendar:write");
      const limited = await rateLimit("mcp:calendar-write", actor.userId, 60, 3600);
      if (!limited.allowed) {
        throw new ToolInputError("Calendar write limit reached. Try again later.");
      }
      const input = readCalendarInput(rawArgs);
      const item = await createCalendarItemRecord(actor.userId, input);
      await dbAudit(actor, "calendar_item_created", `${item.kind}: ${item.title}`.slice(0, 180));
      return {
        created: true,
        item,
        calendarUrl: absoluteUrl("/calendar"),
        message: "Saved to the private account calendar. It is not public.",
      };
    }

    case "update_my_calendar_item": {
      assertScope(actor, "calendar:write");
      const itemId = requiredString(rawArgs, "itemId", 64);
      if (!uuidish(itemId)) throw new ToolInputError("itemId must be a UUID.");
      const current = await getOwnedCalendarItem(actor.userId, itemId);
      if (!current) {
        throw new ToolInputError("No calendar item with that id belongs to this account.");
      }
      const input = readCalendarInput(rawArgs, current);
      const item = await updateCalendarItemRecord(actor.userId, itemId, input);
      if (!item) throw new ToolInputError("The item disappeared before it could be updated.");
      await dbAudit(actor, "calendar_item_updated", `${item.kind}: ${item.title}`.slice(0, 180));
      return { updated: true, item, calendarUrl: absoluteUrl("/calendar") };
    }

    case "delete_my_calendar_item": {
      assertScope(actor, "calendar:write");
      const itemId = requiredString(rawArgs, "itemId", 64);
      if (!uuidish(itemId)) throw new ToolInputError("itemId must be a UUID.");
      const current = await getOwnedCalendarItem(actor.userId, itemId);
      if (!current) {
        throw new ToolInputError("No calendar item with that id belongs to this account.");
      }
      const deleted = await deleteCalendarItemRecord(actor.userId, itemId);
      if (!deleted) throw new ToolInputError("The item could not be deleted.");
      await dbAudit(actor, "calendar_item_deleted", `${current.kind}: ${current.title}`.slice(0, 180));
      return { deleted: true, itemId, title: current.title, calendarUrl: absoluteUrl("/calendar") };
    }

    case "toggle_my_habit": {
      assertScope(actor, "calendar:write");
      const itemId = requiredString(rawArgs, "itemId", 64);
      if (!uuidish(itemId)) throw new ToolInputError("itemId must be a UUID.");
      const date = optionalString(rawArgs, "date", 10) ?? dayKey(new Date());
      if (!isIsoDateKey(date)) {
        throw new ToolInputError("date must be a real IST date in YYYY-MM-DD form.");
      }
      const item = await getOwnedCalendarItem(actor.userId, itemId);
      if (!item) {
        throw new ToolInputError("No calendar item with that id belongs to this account.");
      }
      if (!itemOccursOn(item, date)) {
        throw new ToolInputError("That item does not occur on the requested date.");
      }
      const current = (await listCalendarChecks(actor.userId, date, date)).some(
        (check) => check.itemId === itemId,
      );
      const checked =
        typeof rawArgs.checked === "boolean" ? rawArgs.checked : !current;
      await setCalendarItemCheck(actor.userId, itemId, date, checked);
      return {
        itemId,
        date,
        checked,
        title: item.title,
        message: checked ? "Marked complete for that day." : "Marked incomplete for that day.",
      };
    }

    case "whoami": {
      return {
        username: actor.username,
        name: actor.name,
        role: actor.role,
        verifiedBadge: actor.verifiedBadge,
        scopes: [...actor.scope],
        credential: actor.kind,
        writeQuotaPerHour: actor.verifiedBadge ? 40 : 20,
        profileUrl: absoluteUrl(`/u/${actor.username}`),
        writeUrl: absoluteUrl("/write"),
        creatorHub: absoluteUrl("/creator-mcp"),
      };
    }

    case "get_my_profile": {
      const row = await loadOwnProfileRow(actor.userId);
      return profilePayload(row);
    }

    case "update_my_profile": {
      assertScope(actor, "articles:write");
      const limited = await rateLimit("mcp:profile-update", actor.userId, 12, 3600);
      if (!limited.allowed) {
        throw new ToolInputError(
          `Profile update limit reached. Try again in ${Math.ceil(limited.retryAfterSeconds / 60)} minutes.`,
        );
      }

      const provided = [
        "name",
        "username",
        "bio",
        "location",
        "website",
        ...PROFILE_SOCIAL_KEYS,
        "customLinks",
        "avatarUrl",
      ].filter((key) => rawArgs[key] !== undefined);
      if (provided.length === 0) {
        throw new ToolInputError(
          "Provide at least one profile field to update. Call get_my_profile to read the current values.",
        );
      }

      const row = await loadOwnProfileRow(actor.userId);
      const currentSocial = parseSocialLinks(row.socialLinks);
      const patch = {
        name: readProfileText(rawArgs, "name", 50),
        username: readProfileText(rawArgs, "username", 30),
        bio: readProfileText(rawArgs, "bio", 280),
        location: readProfileText(rawArgs, "location", 80),
        website: readProfileText(rawArgs, "website", 300),
        github: readProfileText(rawArgs, "github", 300),
        linkedin: readProfileText(rawArgs, "linkedin", 300),
        instagram: readProfileText(rawArgs, "instagram", 300),
        youtube: readProfileText(rawArgs, "youtube", 300),
        x: readProfileText(rawArgs, "x", 300),
        customLinks: readProfileCustomLinks(rawArgs),
        avatarUrl: readProfileText(rawArgs, "avatarUrl", 2000),
      };

      if (patch.avatarUrl !== undefined) {
        const avatarCheck = avatarUpdateSchema.safeParse({ avatarUrl: patch.avatarUrl });
        if (!avatarCheck.success) {
          throw new ToolInputError(avatarCheck.error.issues[0]?.message ?? "Check the avatar URL.");
        }
      }

      const candidate = {
        name: patch.name ?? row.name,
        username: patch.username ?? row.username,
        bio: patch.bio ?? row.bio ?? "",
        location: patch.location ?? row.location ?? "",
        website: patch.website ?? row.website ?? "",
        github: patch.github ?? currentSocial.github ?? "",
        linkedin: patch.linkedin ?? currentSocial.linkedin ?? "",
        instagram: patch.instagram ?? currentSocial.instagram ?? "",
        youtube: patch.youtube ?? currentSocial.youtube ?? "",
        x: patch.x ?? currentSocial.x ?? "",
        customLinksJson: JSON.stringify(patch.customLinks ?? currentSocial.customLinks ?? []),
      };
      const parsed = profileUpdateSchema.safeParse(candidate);
      if (!parsed.success) {
        throw new ToolInputError(
          parsed.error.issues[0]?.message ?? "Check the profile fields and try again.",
        );
      }

      const db = await getDb();
      const nextUsername = parsed.data.username ?? row.username;
      if (nextUsername.toLowerCase() !== row.username.toLowerCase()) {
        const [taken] = await db
          .select({ id: users.id })
          .from(users)
          .where(
            and(
              sql`lower(${users.username}) = ${nextUsername.toLowerCase()}`,
              ne(users.id, row.id),
            ),
          )
          .limit(1);
        if (taken) {
          throw new ToolInputError(
            `@${nextUsername} is already taken. Choose another username.`,
          );
        }
      }

      const resolvedCustomLinks =
        patch.customLinks !== undefined ? patch.customLinks : currentSocial.customLinks ?? [];
      const socialLinks: UserSocialLinks = {
        ...(parsed.data.github ? { github: parsed.data.github } : {}),
        ...(parsed.data.linkedin ? { linkedin: parsed.data.linkedin } : {}),
        ...(parsed.data.instagram ? { instagram: parsed.data.instagram } : {}),
        ...(parsed.data.youtube ? { youtube: parsed.data.youtube } : {}),
        ...(parsed.data.x ? { x: parsed.data.x } : {}),
        ...(resolvedCustomLinks.length > 0 ? { customLinks: resolvedCustomLinks } : {}),
      };

      try {
        await db
          .update(users)
          .set({
            name: parsed.data.name,
            username: nextUsername,
            bio: parsed.data.bio || null,
            location: parsed.data.location || null,
            website: parsed.data.website || null,
            socialLinks: JSON.stringify(socialLinks),
            ...(patch.avatarUrl !== undefined
              ? { avatarUrl: patch.avatarUrl || null }
              : {}),
            updatedAt: new Date().toISOString(),
          })
          .where(eq(users.id, row.id));
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (/UNIQUE/i.test(message)) {
          throw new ToolInputError(
            `@${nextUsername} is already taken. Choose another username.`,
          );
        }
        throw new ToolInputError("Could not save the profile right now. Try again.");
      }

      await auditCreatorEvent({
        userId: actor.userId,
        tokenId: actor.tokenId,
        event: "profile_updated",
        detail: provided.join(", "),
      });

      revalidatePath(`/u/${row.username}`);
      if (nextUsername !== row.username) revalidatePath(`/u/${nextUsername}`);
      revalidatePath("/articles");
      revalidatePath("/sitemap.xml");

      const nextRow = await loadOwnProfileRow(actor.userId);
      return {
        updated: provided,
        profile: await profilePayload(nextRow),
        message: `Profile saved. Public page updated at ${absoluteUrl(`/u/${nextRow.username}`)}.`,
      };
    }

    case "upload_my_avatar": {
      assertScope(actor, "articles:write");
      const limited = await rateLimit("mcp:profile-avatar", actor.userId, 10, 3600);
      if (!limited.allowed) {
        throw new ToolInputError(
          `Avatar upload limit reached. Try again in ${Math.ceil(limited.retryAfterSeconds / 60)} minutes.`,
        );
      }

      const cleaned = readBase64File(rawArgs.dataBase64);
      let bytes: Uint8Array;
      try {
        bytes = base64ToBytes(cleaned);
      } catch {
        throw new ToolInputError("dataBase64 is not valid base64.");
      }

      const filename = optionalString(rawArgs, "filename", 80) ?? "avatar";
      let stored: Awaited<ReturnType<typeof storeArticleMedia>>;
      try {
        stored = await storeArticleMedia({
          uploaderId: actor.userId,
          filename,
          bytes,
          purpose: "avatar",
        });
      } catch (error) {
        throw new ToolInputError(
          error instanceof Error ? error.message : "Could not store the profile picture.",
        );
      }

      const db = await getDb();
      await db
        .update(users)
        .set({ avatarUrl: stored.url, updatedAt: new Date().toISOString() })
        .where(eq(users.id, actor.userId));

      await auditCreatorEvent({
        userId: actor.userId,
        tokenId: actor.tokenId,
        event: "avatar_uploaded",
        detail: `${stored.id} ${stored.mimeType} ${stored.sizeBytes}B`,
      });

      revalidatePath(`/u/${actor.username}`);
      revalidatePath("/articles");

      return {
        avatarUrl: stored.url,
        absoluteUrl: absoluteUrl(stored.url),
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        profileUrl: absoluteUrl(`/u/${actor.username}`),
        message: "Profile picture updated.",
      };
    }

    case "list_my_articles": {
      const status = statusFilter(optionalString(rawArgs, "status", 20));
      const limit = optionalInt(rawArgs, "limit", 1, 50) ?? 20;
      const { items } = await getUserDashboardArticles(actor.userId);
      const filtered = items
        .filter((article) => !status || article.status === status)
        .slice(0, limit)
        .map((article) => ({
          id: article.id,
          slug: article.slug,
          title: article.title,
          status: article.status,
          url: absoluteUrl(`/articles/${article.slug}`),
          createdAt: article.createdAt,
          updatedAt: article.updatedAt,
          publishedAt: article.publishedAt,
          scheduledFor: article.scheduledFor,
          viewCount: article.viewCount,
          ...(article.rejectionReason ? { rejectionReason: article.rejectionReason } : {}),
        }));
      return {
        articles: filtered,
        total: filtered.length,
        hint: "Pass id to get_my_article or save_article_draft to edit.",
      };
    }

    case "get_my_article": {
      const articleId = optionalString(rawArgs, "articleId", 64);
      const slug = optionalString(rawArgs, "slug", 200);
      if (!articleId && !slug) {
        throw new ToolInputError("Provide articleId or slug.");
      }

      let row: Awaited<ReturnType<typeof getEditableArticleById>> = null;
      if (articleId) {
        if (!uuidish(articleId)) {
          throw new ToolInputError("articleId must be a UUID.");
        }
        row = await getEditableArticleById(articleId, actor.userId);
      } else if (slug) {
        const db = await getDb();
        const [found] = await db
          .select({ id: articles.id })
          .from(articles)
          .where(and(eq(articles.slug, slug), eq(articles.authorId, actor.userId)))
          .limit(1);
        if (found) row = await getEditableArticleById(found.id, actor.userId);
      }
      if (!row) {
        throw new ToolInputError("No article with that id or slug belongs to this account.");
      }

      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        summary: row.summary,
        status: row.status,
        content: row.content,
        tags: row.tags,
        subjectId: row.subjectId,
        coverImageUrl: row.coverImageUrl,
        coverImageCredit: row.coverImageCredit,
        seriesTitle: row.seriesTitle,
        seriesOrder: row.seriesOrder,
        scheduledFor: row.scheduledFor,
        publishedAt: row.publishedAt,
        collaboratorUsernames: row.collaboratorUsernames,
        url: absoluteUrl(`/articles/${row.slug}`),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        quality: checkArticleQuality({ title: row.title, content: row.content }),
      };
    }

    case "save_article_draft": {
      assertScope(actor, "articles:write");
      const args = readArticleArgs(rawArgs);

      let input;
      if (args.articleId) {
        const existing = await loadOwnedArticle(args.articleId, actor.userId);
        // A live or scheduled article stays live: saving must never unpublish
        // as a side effect of an edit.
        const live = existing.status === "published" || existing.status === "scheduled";
        const merged = mergeForUpdate(existing, args);
        input = parseInput(live ? { ...merged, intent: "publish" as const } : merged);
      } else {
        input = parseInput(newArticleInput(args, "draft"));
      }

      const result = await persistArticle({
        author: authorFrom(actor),
        ip,
        input,
        skipTurnstile: true,
        syncCollaborators: false,
      });
      if (!result.ok) {
        throw new ToolInputError(result.message);
      }

      const quality = checkArticleQuality({ title: args.title, content: args.content });
      await auditCreatorEvent({
        userId: actor.userId,
        tokenId: actor.tokenId,
        event: "draft_saved",
        detail: `${result.slug} (${result.status})`,
      });

      return {
        articleId: result.articleId,
        slug: result.slug,
        status: result.status,
        url: absoluteUrl(result.url),
        needsReview: result.needsReview,
        updatedAt: new Date().toISOString(),
        qualityWarnings: qualityWarnings(quality),
        nextStep:
          result.status === "published"
            ? "Article saved and live."
            : "Draft saved. Fix any qualityWarnings, then call publish_article when the user asks to publish.",
      };
    }

    case "publish_article": {
      assertScope(actor, "articles:write");
      assertScope(actor, "articles:publish");
      const args = readArticleArgs(rawArgs);

      // Editorial gate first: the tool fails with exact fixes instead of
      // storing a piece the reviewer would bounce anyway.
      const blocks = qualityBlocks(checkArticleQuality({ title: args.title, content: args.content }));
      if (blocks.length > 0) {
        throw new ToolInputError(
          `Editorial gate failed (${blocks.length} issue${blocks.length > 1 ? "s" : ""}). Fix and retry:\n${issueLines(blocks)}`,
        );
      }

      let input;
      if (args.articleId) {
        const existing = await loadOwnedArticle(args.articleId, actor.userId);
        input = parseInput({ ...mergeForUpdate(existing, args), intent: "publish" as const });
      } else {
        input = parseInput(newArticleInput(args, "publish"));
      }

      const result = await persistArticle({
        author: authorFrom(actor),
        ip,
        input,
        skipTurnstile: true,
        syncCollaborators: false,
      });
      if (!result.ok) {
        throw new ToolInputError(result.message);
      }

      await auditCreatorEvent({
        userId: actor.userId,
        tokenId: actor.tokenId,
        event: "article_published",
        detail: `${result.slug} (${result.status})`,
      });

      return {
        articleId: result.articleId,
        slug: result.slug,
        status: result.status,
        url: absoluteUrl(result.url),
        needsReview: result.needsReview,
        message: result.needsReview
          ? "Submitted for review: a first article needs admin approval before it is public. The author sees it under Profile → Archive as Pending."
          : "Published. Share this link.",
        qualityWarnings: qualityWarnings(checkArticleQuality({ title: args.title, content: args.content })),
      };
    }

    case "schedule_article": {
      assertScope(actor, "articles:write");
      assertScope(actor, "articles:publish");
      const scheduledFor = readScheduledFor(rawArgs);
      const args = readArticleArgs(rawArgs);

      // The piece goes live without a human in between, so it must pass the
      // same gate as publish_article.
      const blocks = qualityBlocks(checkArticleQuality({ title: args.title, content: args.content }));
      if (blocks.length > 0) {
        throw new ToolInputError(
          `Editorial gate failed (${blocks.length} issue${blocks.length > 1 ? "s" : ""}). Fix and retry:\n${issueLines(blocks)}`,
        );
      }

      let input;
      if (args.articleId) {
        const existing = await loadOwnedArticle(args.articleId, actor.userId);
        if (existing.status === "published") {
          throw new ToolInputError(
            "This article is already live. Scheduling is for drafts and submissions, not published articles.",
          );
        }
        input = parseInput({
          ...mergeForUpdate(existing, args),
          intent: "schedule" as const,
          scheduledFor,
        });
      } else {
        input = parseInput({
          ...newArticleInput(args, "schedule"),
          scheduledFor,
        });
      }

      const result = await persistArticle({
        author: authorFrom(actor),
        ip,
        input,
        skipTurnstile: true,
        syncCollaborators: false,
      });
      if (!result.ok) {
        throw new ToolInputError(result.message);
      }

      await auditCreatorEvent({
        userId: actor.userId,
        tokenId: actor.tokenId,
        event: "article_scheduled",
        detail: `${result.slug} (${result.status}) ${scheduledFor}`,
      });

      return {
        articleId: result.articleId,
        slug: result.slug,
        status: result.status,
        url: absoluteUrl(result.url),
        scheduledFor,
        needsReview: result.needsReview,
        message:
          result.status === "scheduled"
            ? "Scheduled. The cron publishes it at the requested time."
            : result.needsReview
              ? "Slot saved, but a first article still needs admin approval before it can go live. The reviewer sees the requested time."
              : "Saved with the requested slot.",
        qualityWarnings: qualityWarnings(checkArticleQuality({ title: args.title, content: args.content })),
      };
    }

    case "upload_article_image": {
      assertScope(actor, "articles:write");
      const limited = await rateLimit("mcp:media-upload", actor.userId, 25, 3600);
      if (!limited.allowed) {
        throw new ToolInputError(
          `Image upload limit reached. Try again in ${Math.ceil(limited.retryAfterSeconds / 60)} minutes.`,
        );
      }

      const cleaned = readBase64Image(rawArgs.dataBase64);
      let bytes: Uint8Array;
      try {
        bytes = base64ToBytes(cleaned);
      } catch {
        throw new ToolInputError("dataBase64 is not valid base64.");
      }

      const filename = optionalString(rawArgs, "filename", 80) ?? "article-image";
      const alt = (optionalString(rawArgs, "alt", 160) ?? "").replace(/[[\]]/g, "");
      let stored: Awaited<ReturnType<typeof storeArticleMedia>>;
      try {
        stored = await storeArticleMedia({
          uploaderId: actor.userId,
          filename,
          bytes,
          purpose: "article",
        });
      } catch (error) {
        throw new ToolInputError(
          error instanceof Error ? error.message : "Could not store the image.",
        );
      }

      await auditCreatorEvent({
        userId: actor.userId,
        tokenId: actor.tokenId,
        event: "image_uploaded",
        detail: `${stored.id} ${stored.mimeType} ${stored.sizeBytes}B`,
      });

      return {
        url: stored.url,
        absoluteUrl: absoluteUrl(stored.url),
        markdown: `![${alt}](${stored.url})`,
        coverImageUrl: stored.url,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        nextStep:
          "Pass url as coverImageUrl, or put the markdown snippet into the article body. Both can be done in the same save_article_draft call.",
      };
    }

    case "upload_study_file": {
      assertScope(actor, "articles:write");
      const limited = await rateLimit("mcp:study-file", actor.userId, 15, 3600);
      if (!limited.allowed) {
        throw new ToolInputError(
          `Study-file upload limit reached. Try again in ${Math.ceil(limited.retryAfterSeconds / 60)} minutes.`,
        );
      }

      const cleaned = readBase64File(rawArgs.dataBase64);
      let bytes: Uint8Array;
      try {
        bytes = base64ToBytes(cleaned);
      } catch {
        throw new ToolInputError("dataBase64 is not valid base64.");
      }

      const filename = optionalString(rawArgs, "filename", 80) ?? "study-file";
      let stored: Awaited<ReturnType<typeof storeSubmissionFile>>;
      try {
        stored = await storeSubmissionFile({
          uploaderId: actor.userId,
          filename,
          bytes,
        });
      } catch (error) {
        throw new ToolInputError(
          error instanceof Error ? error.message : "Could not store the file.",
        );
      }

      await auditCreatorEvent({
        userId: actor.userId,
        tokenId: actor.tokenId,
        event: "file_uploaded",
        detail: `${stored.id} ${stored.mimeType} ${stored.sizeBytes}B`,
      });

      return {
        fileId: stored.fileId,
        url: stored.url,
        absoluteUrl: absoluteUrl(stored.url),
        filename: stored.filename,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        nextStep:
          "Pass fileId to submit_study_material (and solutionFileId too when this is a question paper with an answer key).",
      };
    }

    case "submit_study_material": {
      assertScope(actor, "articles:write");
      const kind = requiredString(rawArgs, "kind", 20);
      if (!["note", "paper", "video", "resource"].includes(kind)) {
        throw new ToolInputError("kind must be one of: note, paper, video, resource.");
      }
      const title = requiredString(rawArgs, "title", 140);
      if (title.length < 4) throw new ToolInputError("title must be at least 4 characters.");
      const description = requiredString(rawArgs, "description", 1000);
      if (description.length < 20) {
        throw new ToolInputError("description must be at least 20 characters.");
      }
      const subjectSlug = requiredString(rawArgs, "subjectSlug", 100);
      const url = readHttpUrl(rawArgs, "url");
      const solutionUrl = readHttpUrl(rawArgs, "solutionUrl");
      const fileId = optionalString(rawArgs, "fileId", 64);
      const solutionFileId = optionalString(rawArgs, "solutionFileId", 64);
      const examYear = optionalInt(rawArgs, "examYear", 1990, 2100);

      if (!url && !fileId) {
        throw new ToolInputError("Provide url, fileId, or both.");
      }
      if (fileId && !uuidish(fileId)) {
        throw new ToolInputError("fileId must be the UUID returned by upload_study_file.");
      }
      if (solutionFileId && !uuidish(solutionFileId)) {
        throw new ToolInputError(
          "solutionFileId must be the UUID returned by upload_study_file.",
        );
      }
      if ((solutionFileId || solutionUrl) && kind !== "paper") {
        throw new ToolInputError("solutionFileId and solutionUrl are only valid when kind is paper.");
      }

      const limited = await rateLimit("mcp:study-submission", actor.userId, 6, 3600);
      if (!limited.allowed) {
        throw new ToolInputError(
          `Submission limit reached. Try again in ${Math.ceil(limited.retryAfterSeconds / 60)} minutes.`,
        );
      }

      const db = await getDb();
      const [subject] = await db
        .select({ id: subjects.id })
        .from(subjects)
        .where(eq(subjects.slug, subjectSlug))
        .limit(1);
      if (!subject) {
        throw new ToolInputError(
          `No subject with slug "${subjectSlug}". Call search_catalog or list_subjects first.`,
        );
      }

      const file = fileId ? await loadOwnedSubmissionFile(fileId, actor.userId) : null;
      const solution = solutionFileId
        ? await loadOwnedSubmissionFile(solutionFileId, actor.userId)
        : null;

      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const contributorName =
        optionalString(rawArgs, "contributorName", 40) ?? actor.name;

      await db.insert(contributions).values({
        id,
        kind: kind as "note" | "paper" | "video" | "resource",
        title,
        description,
        // The web form requires a URL; an MCP file-only submission gets the
        // uploaded file's absolute URL so the existing admin queue still has a
        // single "open the material" link.
        url: url ?? file?.url ?? "",
        subjectId: subject.id,
        contributorName,
        status: "pending",
        submitterUserId: actor.userId,
        source: "mcp",
        fileMediaId: file?.id ?? null,
        solutionMediaId: solution?.id ?? null,
        solutionUrl: solutionUrl ?? null,
        examYear: examYear ?? null,
        ipHash: await hashIp(ip),
        createdAt: now,
      });

      await auditCreatorEvent({
        userId: actor.userId,
        tokenId: actor.tokenId,
        event: "material_submitted",
        detail: `${kind} ${id}${solution ? " + solution" : ""}`,
      });

      return submissionEnvelope({
        submissionId: id,
        kind,
        title,
        description,
        status: "pending",
        subjectId: subject.id,
        examYear: examYear ?? null,
        link: url ?? null,
        file,
        solution,
        solutionUrl: solutionUrl ?? null,
        createdAt: now,
        reviewedAt: null,
      });
    }

    case "list_my_submissions": {
      const status = submissionStatusFilter(optionalString(rawArgs, "status", 20));
      const limit = optionalInt(rawArgs, "limit", 1, 50) ?? 20;
      const db = await getDb();
      const rows = await db
        .select()
        .from(contributions)
        .where(
          and(
            eq(contributions.submitterUserId, actor.userId),
            status
              ? eq(contributions.status, status as "pending" | "approved" | "rejected")
              : undefined,
          ),
        )
        .orderBy(desc(contributions.createdAt))
        .limit(limit);

      const media = await loadSubmissionMedia(
        rows.flatMap((row) => [row.fileMediaId, row.solutionMediaId].filter((v): v is string => Boolean(v))),
      );

      return {
        submissions: rows.map((row) => ({
          submissionId: row.id,
          kind: row.kind,
          title: row.title,
          status: row.status,
          subjectId: row.subjectId,
          examYear: row.examYear,
          link: row.url || null,
          file: viewFile(row.fileMediaId, media),
          solution: viewFile(row.solutionMediaId, media),
          solutionUrl: row.solutionUrl,
          createdAt: row.createdAt,
          reviewedAt: row.reviewedAt,
        })),
        total: rows.length,
        hint: "Pass submissionId to get_submission for clickable file links.",
      };
    }

    case "get_submission": {
      const submissionId = requiredString(rawArgs, "submissionId", 64);
      if (!uuidish(submissionId)) {
        throw new ToolInputError("submissionId must be the UUID from list_my_submissions.");
      }

      const db = await getDb();
      const [row] = await db
        .select()
        .from(contributions)
        .where(
          and(
            eq(contributions.id, submissionId),
            eq(contributions.submitterUserId, actor.userId),
          ),
        )
        .limit(1);
      if (!row) {
        throw new ToolInputError(
          "No submission with that id belongs to this account.",
        );
      }

      const media = await loadSubmissionMedia(
        [row.fileMediaId, row.solutionMediaId].filter((v): v is string => Boolean(v)),
      );

      return submissionEnvelope({
        submissionId: row.id,
        kind: row.kind,
        title: row.title,
        description: row.description,
        status: row.status,
        subjectId: row.subjectId,
        examYear: row.examYear,
        link: row.url || null,
        file: viewFile(row.fileMediaId, media),
        solution: viewFile(row.solutionMediaId, media),
        solutionUrl: row.solutionUrl,
        createdAt: row.createdAt,
        reviewedAt: row.reviewedAt,
      });
    }

    case "get_setup_guide": {
      const endpoints = creatorEndpoints();
      return {
        endpoint: endpoints.resource,
        visualGuide: absoluteUrl("/creator-mcp#gemini"),
        studio: {
          name: STUDIO_IDENTITY.name,
          founder: {
            name: FOUNDER.name,
            handle: FOUNDER.handle,
            role: FOUNDER.role,
            quote: FOUNDER.quote,
            avatar: absoluteUrl(FOUNDER.avatar),
            profile: absoluteUrl(`/u/${FOUNDER.handle.toLowerCase()}`),
          },
          aiProduct: {
            name: AI_PRODUCT.name,
            role: AI_PRODUCT.role,
            url: AI_PRODUCT.url,
          },
          creativeLeads: STUDIO_PARTNERS.map((partner) => ({
            name: partner.name,
            role: partner.role,
            quote: partner.quote,
            avatar: absoluteUrl(partner.avatar),
            accentHex: partner.accentHex,
          })),
          site: absoluteUrl("/"),
          about: absoluteUrl("/about"),
          rule: "Use these exact names and lines. Tarun Dilwal is the founder; Harshit Sharma and Aanchal Uttmani are the senior creative leads. Do not invent another founder, role or quote.",
        },
        auth: {
          oauth: {
            flow: "OAuth 2.1 + PKCE (S256), dynamic client registration",
            authorize: endpoints.authorization,
            token: endpoints.token,
            register: endpoints.register,
            discovery: {
              protectedResource: `${absoluteUrl("/.well-known/oauth-protected-resource/mcp/creator")}`,
              authorizationServer: absoluteUrl("/.well-known/oauth-authorization-server"),
            },
            note: "Most MCP clients (Claude, Cursor, mcp-remote, ChatGPT connectors) run this flow automatically when you paste the endpoint URL.",
          },
          personalToken: {
            create: absoluteUrl("/creator-mcp"),
            note: "For curl, scripts and clients without OAuth: create a personal token on the Creator MCP page and send Authorization: Bearer <token>.",
          },
        },
        fileSubmissions: {
          flow: [
            "1. upload_study_file({ dataBase64, filename }) — PDF, JPG, PNG or WebP. Returns fileId, url, mimeType and sizeBytes.",
            "2. submit_study_material({ kind, title, description, subjectSlug, fileId }) — add solutionFileId or solutionUrl when the paper has an answer key.",
            "3. list_my_submissions / get_submission — status plus resource_link blocks for every file.",
          ],
          limits: {
            pdf: "1 MiB per PDF, stored in D1 and served inline from /api/media/<uuid>.",
            image: "1 MiB default; up to 5 MiB when a CDN is configured.",
            rate: "15 uploads and 6 submissions per account per hour.",
          },
          moderation:
            "Files land in the admin queue as pending. A maintainer opens the paper and answer key together; approval publishes the resource and creates the paper_solutions row.",
          copyright:
            "Submit only what the user owns or may redistribute. Never upload paid textbook PDFs, watermarked scans or third-party papers without permission; send a link instead when rights are unclear.",
        },
        profileEditing: {
          read: "get_my_profile — full self-view: name, @username, avatar, bio, location, website, social and custom links, own email/phone, article counts, total views, followers and following.",
          edit: "update_my_profile — partial edits; omitted fields keep their value, empty strings clear text/links/avatar, customLinks: [] clears the custom set. Username availability and reserved words are checked server-side.",
          avatar: "upload_my_avatar — base64 JPG/PNG/WebP, up to 1 MB on default storage or 2 MB with a CDN; stores the image and sets it as the DP in one call.",
          readOnly:
            "Email and phone stay read-only through MCP. Changing a login identifier needs a verified inbox flow, which is not exposed to a bearer token.",
        },
        clients: {
          supportLevels: {
            native: "The product's own chat UI accepts a remote MCP URL and runs OAuth or headers itself.",
            client: "The product ships an MCP-capable CLI or IDE. Add the URL there; no hosted connector exists.",
            bridge: "No MCP support in the product itself. Use an MCP-capable client or the REST API; do not claim a native connection.",
          },
          native: {
            chatgpt: {
              support: "native",
              steps:
                "Settings → Connectors → Add custom connector → paste the endpoint URL. Developer mode may be required on some plans.",
              auth: "OAuth opens automatically; the server supports dynamic client registration and PKCE.",
            },
            gemini: {
              support: "native",
              steps:
                "gemini.google.com (computer) → Settings → Connected Apps → Add a custom app → paste the server URL → Next → sign in to BlackStudy and approve.",
              requirements:
                "Google limits custom apps to personal accounts, 18+, in the US, with History on. Type @ in a chat to pick the app. After connecting on web it also works in the Gemini mobile app.",
              auth: "Gemini registers itself (DCR) and runs PKCE OAuth; never paste a token into Gemini.",
            },
            claude: {
              support: "native",
              steps:
                "Claude web or desktop → Settings → Connectors → Add custom connector → paste the endpoint URL.",
              requirements: "Custom connectors need a paid Claude plan; Claude Code works separately.",
              auth: "Claude handles OAuth; no token is pasted into the chat.",
            },
            grok: {
              support: "native",
              steps:
                "Grok web/app → Connectors → Add custom MCP connector → paste the public HTTPS endpoint. Localhost needs a tunnel; the production URL does not.",
              auth:
                "Grok completes OAuth or asks for the header after accepting the URL. A custom connector needs a reachable public endpoint, which blackstudy.pages.dev is.",
            },
          },
          client: {
            claude_code: {
              support: "client",
              command: `claude mcp add --transport http blackstudy-creator ${endpoints.resource}`,
              auth: "OAuth opens on first use; run /mcp inside a session to authenticate. A personal token can be passed with --header \"Authorization: Bearer <token>\".",
            },
            vscode_copilot: {
              support: "client",
              config: {
                servers: {
                  "blackstudy-creator": { type: "http", url: endpoints.resource },
                },
              },
              file: ".vscode/mcp.json",
              auth: "VS Code prompts for OAuth when the server requires it; alternatively add an Authorization header through an input.",
            },
            grok_build: {
              support: "client",
              command: `grok mcp add --transport http blackstudy-creator ${endpoints.resource}`,
              config: `[mcp_servers.blackstudy-creator]
url = "${endpoints.resource}"
headers = { "Authorization" = "Bearer \${BLACKSTUDY_CREATOR_TOKEN}" }`,
              auth: "Grok Build runs OAuth automatically; the config header is the static-token fallback.",
            },
            qwen_code: {
              support: "client",
              command: `qwen mcp add --transport http blackstudy-creator ${endpoints.resource} --header "Authorization: Bearer $BLACKSTUDY_CREATOR_TOKEN"`,
              config: {
                mcpServers: {
                  "blackstudy-creator": {
                    httpUrl: endpoints.resource,
                    headers: { Authorization: "Bearer ${BLACKSTUDY_CREATOR_TOKEN}" },
                  },
                },
              },
              auth: "Qwen Code handles OAuth with dynamic registration, or use the static header shown here.",
            },
            kimi_code: {
              support: "client",
              file: "~/.kimi-code/mcp.json (user) or .kimi-code/mcp.json (project)",
              config: {
                mcpServers: {
                  "blackstudy-creator": {
                    url: endpoints.resource,
                    headers: { Authorization: "Bearer ${BLACKSTUDY_CREATOR_TOKEN}" },
                  },
                },
              },
              steps:
                "Kimi Code has no `kimi mcp add` command. Save this entry in ~/.kimi-code/mcp.json (or .kimi-code/mcp.json inside the repo), or run /mcp-config in the TUI and add an HTTP server with this URL. /mcp shows connection status; config edits apply to sessions created later.",
              auth:
                "OAuth: run /mcp-config login blackstudy-creator inside Kimi Code and approve in the browser. Personal token: keep the headers entry above, or set bearerTokenEnvVar to BLACKSTUDY_CREATOR_TOKEN. Kimi loads MCP tool schemas on demand, so tools appear when first used.",
            },
            mistral_vibe: {
              support: "client",
              command: `vibe mcp add blackstudy-creator --url ${endpoints.resource} --transport streamable-http --api-key-env BLACKSTUDY_CREATOR_TOKEN`,
              config: `[[mcp_servers]]
name = "blackstudy-creator"
transport = "streamable-http"
url = "${endpoints.resource}"

[mcp_servers.auth]
type = "static"
api_key_env = "BLACKSTUDY_CREATOR_TOKEN"`,
              auth: "Vibe stores the environment variable name, not the token. Export BLACKSTUDY_CREATOR_TOKEN before launching it.",
            },
            cursor: {
              support: "client",
              file: ".cursor/mcp.json",
              config: {
                mcpServers: {
                  "blackstudy-creator": {
                    url: endpoints.resource,
                    headers: { Authorization: "Bearer ${BLACKSTUDY_CREATOR_TOKEN}" },
                  },
                },
              },
            },
          },
          bridge: {
            copilot_studio:
              "Microsoft 365 Copilot chat has no custom MCP connector. Copilot Studio agents can add an MCP server as a tool; configure this endpoint there, not in the Copilot chat app.",
            deepseek:
              "DeepSeek's own app and API have no MCP host. Use an MCP-capable client such as VS Code, Cline or Continue with a DeepSeek model, or call the BlackStudy REST API.",
            arena:
              "No documented MCP connector. Use a general MCP client if the Arena surface offers one; do not promise a native Arena connection.",
          },
          generic_mcp: {
            support: "client",
            config: {
              mcpServers: {
                "blackstudy-creator": {
                  type: "http",
                  url: endpoints.resource,
                  headers: { Authorization: "Bearer ${BLACKSTUDY_CREATOR_TOKEN}" },
                },
              },
            },
          },
          curl: `curl -X POST ${endpoints.resource} -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
        },
        tools: [...CREATOR_TOOLS, ...CATALOG_TOOLS].map((tool) => ({
          name: tool.name,
          description: tool.description,
        })),
        writingSkills: {
          how: "list_skills returns the index; get_skill with one of those ids returns the full markdown playbook. Read the matching skill before drafting, not after — the gates only work in order.",
          skills: listWritingSkills(),
        },
        editorialRules: {
          structure: "300+ words, at least two '## ' headings, concrete examples or steps.",
          voice: "Plain student language. Name the syllabus unit, exam question, or worked step — no stock AI phrasing ('delve into', 'game-changer', 'in today's fast-paced world').",
          title: "No emoji, no exclamation marks, under 14 words.",
          cover: "Publishing and scheduling need a cover image URL (direct https image link or an uploaded /api/media/<uuid>).",
          images: "upload_article_image takes JPG/PNG/WebP/GIF as base64 (decoded under 1 MB), stores it and returns a URL plus an inline Markdown snippet.",
          scheduling: "schedule_article takes an ISO 8601 timestamp with a timezone, 5 minutes to 1 year ahead. A first article still needs admin approval.",
          moderation: "First article from a new account goes to admin review; trusted/verified accounts publish immediately.",
          quota: "20 saves per hour (40 for verified accounts), shared with the web editor. Image uploads are capped at 25 per hour.",
        },
        profile: absoluteUrl(`/u/${actor.username}`),
      };
    }

    case "list_skills": {
      return { skills: listWritingSkills() };
    }

    case "get_skill": {
      const skillId = requiredString(rawArgs, "skillId", 64);
      const skill = getWritingSkill(skillId);
      if (!skill) {
        throw new ToolInputError(`Unknown skill: ${skillId}. Call list_skills for the ids.`);
      }
      return skill;
    }

    default:
      throw new ToolInputError(`Unknown tool: ${name}`);
  }
}
