import { z } from "zod";

/**
 * Form schemas for the admin catalog screens (subjects and library
 * resources). `src/lib/validation.ts` is shared with the public forms and is
 * deliberately left alone: these schemas back admin-only server actions, so
 * they skip the spam fields and keep their own copy of the text helpers.
 */

const requiredText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be under ${max} characters.`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((value) => (value ? value : null));

const optionalInt = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .max(12, `${label} is too long.`)
    .transform((value) => (value ? Number(value) : null))
    .refine(
      (value) => value === null || (Number.isInteger(value) && value >= min && value <= max),
      `${label} must be a whole number from ${min} to ${max}.`,
    )
    .optional();

const optionalUrl = z
  .string()
  .trim()
  .max(2000, "That link is too long.")
  .transform((value) => (value ? value : null))
  .refine(
    (value) => {
      if (!value) return true;
      try {
        const parsed = new URL(value);
        return (
          (parsed.protocol === "http:" || parsed.protocol === "https:") &&
          !parsed.username &&
          !parsed.password
        );
      } catch {
        return false;
      }
    },
    "Use a valid http or https link.",
  );

const optionalDate = z
  .string()
  .trim()
  .max(10, "Use a date in YYYY-MM-DD form.")
  .transform((value) => (value ? value : null))
  .refine(
    (value) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value),
    "Use a date in YYYY-MM-DD form.",
  );

const optionalUuid = z
  .string()
  .trim()
  .max(40)
  .transform((value) => (value ? value : null))
  .refine(
    (value) =>
      value === null ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value),
    "Unknown linked record.",
  )
  .optional();

/** Hidden `id` inputs on edit and delete forms. */
export const recordIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Unknown record.");

export const subjectFormSchema = z.object({
  name: requiredText(120, "Name"),
  code: requiredText(40, "Code"),
  programme: z
    .string()
    .trim()
    .min(1, "Programme is required.")
    .max(60, "Programme must be under 60 characters.")
    .default("BCA"),
  university: optionalText(120),
  semester: z.coerce
    .number()
    .int("Semester must be a whole number.")
    .min(1, "Semester must be 1 or more.")
    .max(30, "Semester must be 30 or less."),
  description: requiredText(2000, "Description"),
  syllabusUrl: optionalUrl,
  academicYear: optionalText(20),
  indexable: z
    .union([z.literal("on"), z.literal("true"), z.literal("yes")])
    .optional()
    .transform((value) => Boolean(value)),
  indexingStatus: z
    .enum(["indexable", "noindex", "temporarily_unavailable", "not_eligible"])
    .optional(),
});

/**
 * No semester input: the server derives it from the subject row so a stale
 * form can never store a resource under the wrong semester.
 */
export const resourceFormSchema = z.object({
  kind: z.enum(["note", "paper", "video", "resource"]),
  title: requiredText(120, "Title"),
  description: requiredText(2000, "Description"),
  subjectId: z.string().trim().min(1, "Choose a subject."),
  syllabusUnitId: optionalUuid,
  chapter: optionalText(160),
  topic: optionalText(200),
  tags: z.string().max(800, "That is too much tag text.").default(""),
  externalUrl: optionalUrl,
  youtubeId: optionalText(40),
  channel: optionalText(120),
  difficulty: z
    .union([z.literal(""), z.enum(["beginner", "intermediate", "advanced"])])
    .optional()
    .transform((value) => (value ? value : undefined)),
  recommendationReason: optionalText(600),
  university: optionalText(120),
  examType: optionalText(80),
  academicYear: optionalInt(1900, 2100, "Academic year"),
  maxMarks: optionalInt(1, 1000, "Max marks"),
  contributorName: optionalText(40),
  status: z.enum(["published", "pending", "rejected"]).default("pending"),
  featured: z
    .union([z.literal("on"), z.literal("true"), z.literal("yes")])
    .optional()
    .transform((value) => Boolean(value)),
  sourcePublisher: optionalText(160),
  sourceInstitution: optionalText(160),
  sourceAuthor: optionalText(160),
  licence: optionalText(160),
  copyrightStatus: z
    .enum(["open_licence", "fair_reference", "official_link_only", "permission_granted", "unknown"])
    .default("unknown"),
  verificationStatus: z
    .enum([
      "pending",
      "link_verified",
      "source_verified",
      "academically_verified",
      "needs_review",
      "broken",
      "archived",
    ])
    .default("pending"),
  lastVerifiedAt: optionalDate,
  nextReviewAt: optionalDate,
  linkStatus: z.enum(["unknown", "working", "redirected", "unavailable"]).default("unknown"),
  linkCheckedAt: optionalDate,
});

export type SubjectFormInput = z.infer<typeof subjectFormSchema>;
export type ResourceFormInput = z.infer<typeof resourceFormSchema>;

export const subjectFieldLabels: Record<string, string> = {
  name: "Name",
  code: "Code",
  programme: "Programme",
  university: "University",
  semester: "Semester",
  description: "Description",
  syllabusUrl: "Syllabus URL",
  academicYear: "Academic year",
  indexable: "Indexable",
  indexingStatus: "Indexing status",
};

export const resourceFieldLabels: Record<string, string> = {
  kind: "Kind",
  title: "Title",
  description: "Description",
  subjectId: "Subject",
  syllabusUnitId: "Syllabus unit",
  chapter: "Chapter",
  topic: "Topic",
  tags: "Tags",
  externalUrl: "Link",
  youtubeId: "YouTube ID",
  channel: "Channel",
  difficulty: "Difficulty",
  recommendationReason: "Recommendation reason",
  university: "University",
  examType: "Exam type",
  academicYear: "Academic year",
  maxMarks: "Max marks",
  contributorName: "Contributor",
  status: "Status",
  featured: "Featured",
  sourcePublisher: "Source publisher",
  sourceInstitution: "Source institution",
  sourceAuthor: "Source author",
  licence: "Licence",
  copyrightStatus: "Copyright status",
  verificationStatus: "Verification status",
  lastVerifiedAt: "Last verified",
  nextReviewAt: "Next review",
  linkStatus: "Link status",
  linkCheckedAt: "Link checked",
};

/**
 * Server actions redirect instead of returning state, so the failing field
 * names travel in `?fields=` and the page turns them into plain language.
 */
export function invalidFieldsMessage(fields: string | null, labels: Record<string, string>): string {
  const keys = (fields ?? "")
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean);
  const names = keys.map((key) => labels[key] ?? key);
  if (names.length === 0) {
    return "Some fields need attention. Check the form and try again.";
  }
  return `Check these fields: ${names.join(", ")}.`;
}
