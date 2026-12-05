import { z } from "zod";

/** Form input for one exam session (programme, semester, label, time zone). */
export const examSessionInputSchema = z.object({
  programme: z.string().trim().min(1, "Programme is required").max(60),
  semester: z.coerce.number().int().min(1, "Semester must be 1 or more").max(24),
  label: z.string().trim().min(1, "Label is required").max(120),
  timeZone: z.string().trim().min(1, "Time zone is required").max(60),
});

/** Form input for one exam paper. Times are 24h HH:MM, date is YYYY-MM-DD. */
export const examPaperInputSchema = z.object({
  sessionId: z.string().trim().min(1, "Session is required"),
  code: z.string().trim().min(1, "Paper code is required").max(30),
  subject: z.string().trim().min(1, "Subject is required").max(120),
  subjectSlug: z.string().trim().max(120),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD"),
  start: z.string().trim().regex(/^\d{2}:\d{2}$/, "Use 24-hour HH:MM"),
  end: z.string().trim().regex(/^\d{2}:\d{2}$/, "Use 24-hour HH:MM"),
  marks: z.coerce.number().int().min(0).max(10_000),
  durationMinutes: z.coerce.number().int().min(0).max(1_440),
  sortOrder: z.coerce.number().int().min(0).max(999),
});

/** Form input for the homepage settings page. */
export const siteSettingsInputSchema = z
  .object({
    counterTarget: z.coerce.number().int().min(0).max(1_000_000),
    counterBase: z.coerce.number().int().min(0).max(1_000_000),
    counterStart: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD"),
    counterEnd: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the format YYYY-MM-DD"),
    /** Comma-separated subject slugs; split and checked in the action. */
    subjectCards: z.string().trim().max(2_000),
  })
  .refine((data) => data.counterEnd > data.counterStart, {
    message: "The target date must be after the start date",
    path: ["counterEnd"],
  });

export const SUBJECT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
