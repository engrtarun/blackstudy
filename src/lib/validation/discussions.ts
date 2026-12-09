import { z } from "zod";
import { extractMentionUsernames, MAX_ARTICLE_MENTIONS } from "@/lib/validation/articles";

const controlCharacters = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanBody(max: number) {
  return z
    .string()
    .transform((v) => v.replace(controlCharacters, "").trim())
    .pipe(
      z
        .string()
        .min(2, "Write at least 2 characters.")
        .max(max, `Keep this under ${max} characters.`)
        .refine(
          (v) => extractMentionUsernames(v).length <= MAX_ARTICLE_MENTIONS,
          `Use at most ${MAX_ARTICLE_MENTIONS} @mentions in one comment.`,
        ),
    );
}

export const commentSubmissionSchema = z.object({
  targetType: z.enum(["article", "review"]),
  targetId: z.string().trim().regex(UUID_RE, "Invalid discussion target."),
  parentId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || UUID_RE.test(v), "Invalid parent reply."),
  body: cleanBody(1200),
  pathname: z
    .string()
    .trim()
    .max(180)
    .optional()
    .transform((v) => (v && v.startsWith("/") && !v.startsWith("//") ? v : undefined)),
  website: z.string().max(200).optional(),
  startedAt: z.string().max(30).optional(),
  "cf-turnstile-response": z.string().max(2048).optional(),
});

export const REPORT_REASONS = [
  { value: "spam", label: "Spam or self-promotion" },
  { value: "abuse", label: "Harassment or abusive language" },
  { value: "misinformation", label: "Misleading syllabus / wrong info" },
  { value: "personal_info", label: "Private contact or personal info" },
  { value: "other", label: "Other issue" },
] as const;

export const reportSubmissionSchema = z.object({
  targetType: z.enum(["review", "comment"]),
  targetId: z.string().trim().regex(UUID_RE, "Invalid item."),
  reason: z.enum(["spam", "abuse", "misinformation", "personal_info", "other"]),
  details: z
    .string()
    .max(300)
    .optional()
    .transform((v) => (v ? v.replace(controlCharacters, "").trim().slice(0, 300) : "")),
  pathname: z
    .string()
    .trim()
    .max(180)
    .optional()
    .transform((v) => (v && v.startsWith("/") && !v.startsWith("//") ? v : undefined)),
  website: z.string().max(200).optional(),
  startedAt: z.string().max(30).optional(),
});

export const commentDeleteSchema = z.object({
  commentId: z.string().trim().regex(UUID_RE, "Invalid comment."),
  pathname: z
    .string()
    .trim()
    .max(180)
    .optional()
    .transform((v) => (v && v.startsWith("/") && !v.startsWith("//") ? v : undefined)),
});

export const adminReportDecisionSchema = z.object({
  id: z.string().trim().regex(UUID_RE, "Invalid report."),
  decision: z.enum(["dismiss", "hide_target"]),
});
