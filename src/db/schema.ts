import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Catalog subjects. `programme` keeps the model open to any course, not just
 * BCA: a subject belongs to a programme and a semester.
 */
export const subjects = sqliteTable(
  "subjects",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    code: text("code").notNull(),
    programme: text("programme").notNull().default("BCA"),
    university: text("university"),
    semester: integer("semester").notNull(),
    description: text("description").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("subjects_semester_idx").on(table.semester),
    index("subjects_programme_idx").on(table.programme),
  ],
);

/**
 * One table for notes, papers, videos, and reference links. A discriminator
 * keeps search, filters, and detail pages uniform; type-specific columns stay
 * nullable. Links are preferred over uploads in v1 (see the threat model).
 */
export const resources = sqliteTable(
  "resources",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    kind: text("kind", { enum: ["note", "paper", "video", "resource"] }).notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    semester: integer("semester").notNull(),
    chapter: text("chapter"),
    topic: text("topic"),
    tags: text("tags").notNull().default("[]"),
    externalUrl: text("external_url"),
    youtubeId: text("youtube_id"),
    channel: text("channel"),
    difficulty: text("difficulty", { enum: ["beginner", "intermediate", "advanced"] }),
    recommendationReason: text("recommendation_reason"),
    university: text("university"),
    examType: text("exam_type"),
    academicYear: integer("academic_year"),
    maxMarks: integer("max_marks"),
    contributorName: text("contributor_name").notNull(),
    status: text("status", { enum: ["published", "pending", "rejected"] })
      .notNull()
      .default("pending"),
    featured: integer("featured", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("resources_kind_idx").on(table.kind),
    index("resources_subject_idx").on(table.subjectId),
    index("resources_status_idx").on(table.status),
    index("resources_semester_idx").on(table.semester),
    index("resources_created_idx").on(table.createdAt),
  ],
);

/**
 * Reviews are public immediately and moderated after the fact. `resourceId`
 * is nullable for a review of the library itself. No account is required.
 */
export const reviews = sqliteTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    resourceId: text("resource_id").references(() => resources.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    course: text("course"),
    rating: integer("rating").notNull(),
    body: text("body").notNull(),
    status: text("status", { enum: ["approved", "pending", "rejected"] })
      .notNull()
      .default("approved"),
    ipHash: text("ip_hash").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("reviews_resource_idx").on(table.resourceId),
    index("reviews_status_idx").on(table.status),
    index("reviews_created_idx").on(table.createdAt),
  ],
);

/**
 * Anonymous suggestions. A row only becomes a published resource after an
 * admin approves it; `publishedResourceId` prevents a second approval.
 */
export const contributions = sqliteTable(
  "contributions",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: ["note", "paper", "video", "resource"] }).notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    url: text("url").notNull(),
    subjectId: text("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    semester: integer("semester"),
    contributorName: text("contributor_name").notNull(),
    contributorEmail: text("contributor_email"),
    status: text("status", { enum: ["pending", "approved", "rejected"] })
      .notNull()
      .default("pending"),
    publishedResourceId: text("published_resource_id"),
    ipHash: text("ip_hash").notNull(),
    createdAt: text("created_at").notNull(),
    reviewedAt: text("reviewed_at"),
  },
  (table) => [
    index("contributions_status_idx").on(table.status),
    index("contributions_created_idx").on(table.createdAt),
  ],
);

/**
 * Shared, D1-backed counters. A row is one (hashed key, window) bucket, so
 * counts survive restarts and are consistent across Worker isolates.
 */
export const rateLimits = sqliteTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: integer("window_start").notNull(),
    count: integer("count").notNull().default(0),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    primaryKey({ columns: [table.key, table.windowStart] }),
    index("rate_limits_updated_idx").on(table.updatedAt),
  ],
);

/**
 * Exam timetable. Until now this lived in code; it moves into D1 so the admin
 * can add, edit and delete sessions and papers. Readers fall back to the code
 * copy when the table is empty, so the pages still render before a seed.
 */
export const examSessions = sqliteTable(
  "exam_sessions",
  {
    id: text("id").primaryKey(),
    programme: text("programme").notNull().default("BCA"),
    semester: integer("semester").notNull(),
    label: text("label").notNull(),
    timeZone: text("time_zone").notNull().default("Asia/Kolkata"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("exam_sessions_semester_idx").on(table.semester)],
);

export const examPapers = sqliteTable(
  "exam_papers",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => examSessions.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    subject: text("subject").notNull(),
    /** Slug of the catalog subject this paper belongs to, when it exists. */
    subjectSlug: text("subject_slug"),
    /** ISO local date, YYYY-MM-DD */
    date: text("date").notNull(),
    /** 24h HH:MM */
    start: text("start").notNull(),
    end: text("end").notNull(),
    marks: integer("marks").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    index("exam_papers_session_idx").on(table.sessionId),
    index("exam_papers_date_idx").on(table.date),
  ],
);

/**
 * Key/value store for homepage copy and knobs the admin edits: values are
 * JSON-encoded, and a missing key means "use the default in code".
 */
export const siteSettings = sqliteTable("site_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export type Subject = typeof subjects.$inferSelect;
export type Resource = typeof resources.$inferSelect;
export type Review = typeof reviews.$inferSelect;
export type Contribution = typeof contributions.$inferSelect;
export type ExamSessionRow = typeof examSessions.$inferSelect;
export type ExamPaperRow = typeof examPapers.$inferSelect;
export type SiteSettingRow = typeof siteSettings.$inferSelect;
