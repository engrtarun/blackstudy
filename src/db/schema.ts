import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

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
    /** Official syllabus PDF/page for this subject, when one exists. */
    syllabusUrl: text("syllabus_url"),
    /** Academic session this subject row describes, e.g. "2026-27". */
    academicYear: text("academic_year"),
    /**
     * Editorial indexability switch. Kept in sync with `indexingStatus` so
     * simple boolean callers continue to work without breaking queries.
     */
    indexable: integer("indexable", { mode: "boolean" }).notNull().default(true),
    /**
     * Rich indexability state for Smart Indexability Control (#4):
     * - `indexable`: eligible and published to search engines & sitemap
     * - `noindex`: kept live for students, excluded from search index
     * - `temporarily_unavailable`: incomplete/updating, temporarily noindexed
     * - `not_eligible`: thin or unverified subject held back automatically
     */
    indexingStatus: text("indexing_status", {
      enum: ["indexable", "noindex", "temporarily_unavailable", "not_eligible"],
    })
      .notNull()
      .default("indexable"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull().default(""),
  },
  (table) => [
    index("subjects_semester_idx").on(table.semester),
    index("subjects_programme_idx").on(table.programme),
    index("subjects_university_idx").on(table.university),
    index("subjects_updated_idx").on(table.updatedAt),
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
    /** Runtime of a video resource, in seconds. Null for non-video kinds. */
    durationSeconds: integer("duration_seconds"),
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
    /** Optional FK linking the resource to a structured syllabus unit. */
    syllabusUnitId: text("syllabus_unit_id"),
    /**
     * Provenance. These fields answer "where did this come from?" and are
     * exposed by the public API. Missing values are never invented.
     */
    sourcePublisher: text("source_publisher"),
    sourceInstitution: text("source_institution"),
    sourceAuthor: text("source_author"),
    licence: text("licence"),
    copyrightStatus: text("copyright_status", {
      enum: [
        "open_licence",
        "fair_reference",
        "official_link_only",
        "permission_granted",
        "unknown",
      ],
    })
      .notNull()
      .default("unknown"),
    /**
     * Academic verification is deliberately separate from a working link:
     * a 200 response does not prove the PDF is the right university/year.
     */
    verificationStatus: text("verification_status", {
      enum: [
        "pending",
        "link_verified",
        "source_verified",
        "academically_verified",
        "needs_review",
        "broken",
        "archived",
      ],
    })
      .notNull()
      .default("pending"),
    lastVerifiedAt: text("last_verified_at"),
    /** When a maintainer should look at this row again. */
    nextReviewAt: text("next_review_at"),
    linkStatus: text("link_status", {
      enum: ["unknown", "working", "redirected", "unavailable"],
    })
      .notNull()
      .default("unknown"),
    linkCheckedAt: text("link_checked_at"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("resources_kind_idx").on(table.kind),
    index("resources_subject_idx").on(table.subjectId),
    index("resources_status_idx").on(table.status),
    index("resources_semester_idx").on(table.semester),
    index("resources_created_idx").on(table.createdAt),
    index("resources_university_idx").on(table.university),
    index("resources_verification_idx").on(table.verificationStatus),
    index("resources_review_idx").on(table.nextReviewAt),
    index("resources_syllabus_unit_idx").on(table.syllabusUnitId),
  ],
);

/**
 * Reviews publish directly for signed-in accounts and support threaded replies
 * plus reporting. `resourceId` is nullable for reviews of the library overall.
 * `userId` links to the reviewer account (nullable only for seeded legacy rows).
 */
export const reviews = sqliteTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    resourceId: text("resource_id").references(() => resources.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    avatarUrl: text("avatar_url"),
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
    index("reviews_user_idx").on(table.userId),
    index("reviews_status_idx").on(table.status),
    index("reviews_created_idx").on(table.createdAt),
  ],
);

/**
 * Threaded discussion comments & replies for articles and resource/general reviews.
 * Top-level article comments have targetType='article', parentId=null.
 * Replies to a review have targetType='review', parentId=null (direct) or parentId=<comment.id> (nested).
 */
export const comments = sqliteTable(
  "comments",
  {
    id: text("id").primaryKey(),
    targetType: text("target_type", { enum: ["article", "review"] }).notNull(),
    targetId: text("target_id").notNull(),
    parentId: text("parent_id"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    status: text("status", { enum: ["approved", "rejected"] })
      .notNull()
      .default("approved"),
    ipHash: text("ip_hash").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("comments_target_idx").on(table.targetType, table.targetId, table.status, table.createdAt),
    index("comments_parent_idx").on(table.parentId),
    index("comments_user_idx").on(table.userId),
  ],
);

/**
 * Community moderation reports on reviews or discussion comments/replies.
 */
export const contentReports = sqliteTable(
  "content_reports",
  {
    id: text("id").primaryKey(),
    targetType: text("target_type", { enum: ["review", "comment"] }).notNull(),
    targetId: text("target_id").notNull(),
    reporterUserId: text("reporter_user_id").references(() => users.id, { onDelete: "set null" }),
    reason: text("reason", {
      enum: ["spam", "abuse", "misinformation", "personal_info", "other"],
    }).notNull(),
    details: text("details"),
    status: text("status", { enum: ["open", "resolved", "dismissed"] })
      .notNull()
      .default("open"),
    ipHash: text("ip_hash").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("reports_target_idx").on(table.targetType, table.targetId),
    index("reports_status_idx").on(table.status, table.createdAt),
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
    /**
     * Signed-in author behind an MCP submission. Null for the anonymous web
     * form; the owner id is what lets the AI list and re-read its own rows
     * without exposing anyone else's queue.
     */
    submitterUserId: text("submitter_user_id"),
    source: text("source", { enum: ["web", "mcp"] }).notNull().default("web"),
    /** Uploaded question paper / notes file stored in `media_uploads`. */
    fileMediaId: text("file_media_id"),
    /** Uploaded answer key or marking scheme paired with a paper. */
    solutionMediaId: text("solution_media_id"),
    /** Link alternative to `solutionMediaId`. */
    solutionUrl: text("solution_url"),
    examYear: integer("exam_year"),
    ipHash: text("ip_hash").notNull(),
    createdAt: text("created_at").notNull(),
    reviewedAt: text("reviewed_at"),
  },
  (table) => [
    index("contributions_status_idx").on(table.status),
    index("contributions_created_idx").on(table.createdAt),
    index("contributions_submitter_idx").on(table.submitterUserId, table.createdAt),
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

/**
 * Registered community authors. Passwords are stored as salted PBKDF2-SHA256
 * hashes; no plain text password ever touches D1.
 */
export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    username: text("username").notNull().unique(),
    email: text("email"),
    phone: text("phone"),
    passwordHash: text("password_hash"),
    googleId: text("google_id"),
    avatarUrl: text("avatar_url"),
    avatarUrlSecondary: text("avatar_url_secondary"),
    bio: text("bio"),
    gender: text("gender"),
    pronouns: text("pronouns"),
    website: text("website"),
    location: text("location"),
    socialLinks: text("social_links").notNull().default("{}"),
    verifiedBadge: integer("verified_badge").notNull().default(0),
    yellowBadge: integer("yellow_badge").notNull().default(0),
    followerOffset: integer("follower_offset").notNull().default(0),
    role: text("role", { enum: ["member", "trusted", "banned"] })
      .notNull()
      .default("member"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("users_created_idx").on(table.createdAt),
    uniqueIndex("users_username_lower_unique").on(sql`lower(${table.username})`),
    uniqueIndex("users_email_unique").on(table.email),
    uniqueIndex("users_phone_idx").on(table.phone),
    uniqueIndex("users_google_id_idx").on(table.googleId),
  ],
);

/**
 * Server-backed user sessions. The cookie holds `<sessionId>.<token>` and D1
 * holds only `sha256(token)`, so a leaked database dump cannot hijack sessions
 * and logging out or banning immediately revokes access.
 */
export const userSessions = sqliteTable(
  "user_sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    /**
     * Metadata for the "where you're signed in" screen. Raw IPs are never
     * stored; `ipHash` is a salted SHA-256. City/region/country are the coarse
     * values Cloudflare adds at the edge, never GPS.
     */
    authMethod: text("auth_method", {
      enum: ["password", "google", "signup", "password_reset"],
    }),
    userAgent: text("user_agent"),
    ipHash: text("ip_hash"),
    country: text("country"),
    region: text("region"),
    city: text("city"),
    lastSeenAt: text("last_seen_at"),
    /** Last time this browser proved the password again for device changes. */
    reauthedAt: text("reauthed_at"),
    /**
     * Last time this browser unlocked the private diary with its PIN. The PIN
     * itself never touches the session; this is only the idle deadline, so a
     * stolen session row cannot open the book without the digits.
     */
    diaryUnlockedUntil: text("diary_unlocked_until"),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("user_sessions_user_idx").on(table.userId),
    index("user_sessions_expires_idx").on(table.expiresAt),
  ],
);

/**
 * Short-lived pending signups. Nothing here becomes a user until the emailed
 * 6-digit code is verified. The password and code are stored as PBKDF2 hashes,
 * never plain text, and expired rows are swept on the next signup attempt.
 */
export const signupChallenges = sqliteTable(
  "signup_challenges",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    phone: text("phone"),
    name: text("name").notNull(),
    username: text("username").notNull(),
    passwordHash: text("password_hash").notNull(),
    nextPath: text("next_path"),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("signup_challenges_email_idx").on(table.email),
    index("signup_challenges_expires_idx").on(table.expiresAt),
  ],
);

/**
 * Pending password resets. A row is created even when the submitted email has
 * no account, so the response and the next screen look identical and cannot be
 * used to enumerate registered Gmail addresses. Nothing changes until the
 * emailed code is verified.
 */
export const passwordResetChallenges = sqliteTable(
  "password_reset_challenges",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    nextPath: text("next_path"),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("password_reset_challenges_email_idx").on(table.email),
    index("password_reset_challenges_expires_idx").on(table.expiresAt),
  ],
);

/**
 * Community-published articles written in safe Markdown (links, images, GIFs).
 * Slugs carry a UUID suffix so titles never collide and URLs are non-sequential.
 */
export const articles = sqliteTable(
  "articles",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subjectId: text("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    coverImageUrl: text("cover_image_url"),
    content: text("content").notNull(),
    contentJson: text("content_json"),
    tags: text("tags").notNull().default("[]"),
    seoTitle: text("seo_title"),
    metaDescription: text("meta_description"),
    canonicalUrl: text("canonical_url"),
    seriesSlug: text("series_slug"),
    seriesTitle: text("series_title"),
    seriesOrder: integer("series_order"),
    rejectionReason: text("rejection_reason"),
    /**
     * Reader-facing skin. `auto` derives the pair from the cover's dominant
     * colour; `custom` uses `themeHex`/`accentHex`.
     */
    theme: text("theme", { enum: ["auto", "forest", "moss", "clay", "plum", "slate", "custom"] })
      .notNull()
      .default("auto"),
    accent: text("accent", {
      enum: ["auto", "lime", "amber", "sky", "rose", "lilac", "custom"],
    })
      .notNull()
      .default("auto"),
    coverColor: text("cover_color"),
    themeHex: text("theme_hex"),
    accentHex: text("accent_hex"),
    coverImageCredit: text("cover_image_credit"),
    coverGalleryJson: text("cover_gallery_json"),
    viewCount: integer("view_count").notNull().default(0),
    /**
     * `scheduled` means approved and waiting for `scheduledFor`. A pending
     * article can carry the same timestamp: approval keeps the slot when it is
     * still in the future, otherwise the article publishes immediately.
     */
    status: text("status", {
      enum: ["draft", "published", "pending", "scheduled", "rejected"],
    })
      .notNull()
      .default("pending"),
    publishedAt: text("published_at"),
    /** Requested go-live time in UTC ISO. Never a display timezone. */
    scheduledFor: text("scheduled_for"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("articles_author_idx").on(table.authorId),
    index("articles_subject_idx").on(table.subjectId),
    index("articles_status_idx").on(table.status),
    index("articles_published_idx").on(table.publishedAt),
    index("articles_scheduled_idx").on(table.status, table.scheduledFor),
    index("articles_created_idx").on(table.createdAt),
    index("articles_series_idx").on(table.authorId, table.seriesSlug),
  ],
);

/**
 * Creator follow graph. `notifyEmail = 1` enables Gmail drop notifications
 * whenever the followed creator publishes a new study guide.
 */
export const userFollows = sqliteTable(
  "user_follows",
  {
    id: text("id").primaryKey(),
    followerId: text("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followingId: text("following_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    notifyEmail: integer("notify_email").notNull().default(1),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("user_follows_pair_unique").on(table.followerId, table.followingId),
    index("user_follows_follower_idx").on(table.followerId),
    index("user_follows_following_idx").on(table.followingId),
  ],
);

/**
 * Drop notifications recorded for followers whenever an author publishes a new
 * article, pairing in-app inbox visibility with Gmail email dispatch tracking.
 */
export const notifications = sqliteTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actorId: text("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    articleId: text("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("article_published"),
    title: text("title").notNull(),
    message: text("message").notNull(),
    emailStatus: text("email_status", { enum: ["sent", "queued", "skipped", "failed"] })
      .notNull()
      .default("skipped"),
    readAt: text("read_at"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("notifications_user_article_unique").on(table.userId, table.articleId, table.kind),
    index("notifications_user_idx").on(table.userId, table.createdAt),
    index("notifications_read_idx").on(table.userId, table.readAt),
  ],
);

/**
 * Uploaded article images and GIFs stored in D1 when no external CDN
 * (Cloudinary / ImageKit) is configured. Capped well below D1's 2 MB row limit.
 */
export const mediaUploads = sqliteTable(
  "media_uploads",
  {
    id: text("id").primaryKey(),
    uploaderId: text("uploader_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mimeType: text("mime_type").notNull(),
    filename: text("filename").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    purpose: text("purpose", { enum: ["article", "avatar", "cover", "submission"] })
      .notNull()
      .default("article"),
    provider: text("provider").notNull().default("d1"),
    url: text("url"),
    dataBase64: text("data_base64").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("media_uploads_uploader_idx").on(table.uploaderId),
    index("media_uploads_created_idx").on(table.createdAt),
  ],
);

/**
 * Community reposts of published articles, displayed on creator profiles (`/u/[username]`)
 * and tallied on article action pills. Requires a signed-in account.
 */
export const articleReposts = sqliteTable(
  "article_reposts",
  {
    id: text("id").primaryKey(),
    articleId: text("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    quoteNote: text("quote_note"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("article_reposts_pair_unique").on(table.articleId, table.userId),
    index("article_reposts_article_idx").on(table.articleId),
    index("article_reposts_user_idx").on(table.userId, table.createdAt),
  ],
);

/**
 * Co-authors / collaborators credited alongside an article's lead author.
 * Enforced up to 4 co-authors (5 total contributors per article).
 */
export const articleCollaborators = sqliteTable(
  "article_collaborators",
  {
    id: text("id").primaryKey(),
    articleId: text("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("Co-author"),
    position: integer("position").notNull().default(0),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("article_collab_pair_unique").on(table.articleId, table.userId),
    index("article_collab_article_idx").on(table.articleId, table.position),
    index("article_collab_user_idx").on(table.userId, table.createdAt),
  ],
);

/**
 * Official syllabus structure, versioned by academic year. A new year is a new
 * set of rows; an older year is never overwritten. `topics` is a JSON array of
 * strings so the API can return a stable shape without another join.
 */
export const syllabusUnits = sqliteTable(
  "syllabus_units",
  {
    id: text("id").primaryKey(),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    academicYear: text("academic_year").notNull(),
    unitNumber: integer("unit_number").notNull(),
    title: text("title").notNull(),
    topics: text("topics").notNull().default("[]"),
    sourceUrl: text("source_url"),
    effectiveFrom: text("effective_from"),
    effectiveUntil: text("effective_until"),
    changesFromPrevious: text("changes_from_previous"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    lastVerifiedAt: text("last_verified_at"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("syllabus_units_unique").on(
      table.subjectId,
      table.academicYear,
      table.unitNumber,
    ),
    index("syllabus_units_subject_idx").on(table.subjectId, table.academicYear),
  ],
);

/**
 * IndexNow outbox. Publishing writes a row here; a later flush sends a batch
 * and records the outcome. The partial unique index keeps one queued row per
 * URL, so repeated edits do not spam participating search engines.
 */
export const indexnowQueue = sqliteTable(
  "indexnow_queue",
  {
    id: text("id").primaryKey(),
    url: text("url").notNull(),
    event: text("event", { enum: ["published", "updated", "deleted"] }).notNull(),
    status: text("status", { enum: ["queued", "sent", "failed"] })
      .notNull()
      .default("queued"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("indexnow_queue_pending_unique")
      .on(table.url)
      .where(sql`${table.status} = 'queued'`),
    index("indexnow_queue_status_idx").on(table.status, table.createdAt),
  ],
);

/**
 * Anonymous, aggregated search telemetry. No IP, user id or session is stored;
 * the admin only needs to see demand and zero-result gaps.
 */
export const searchQueries = sqliteTable(
  "search_queries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    query: text("query").notNull(),
    resultCount: integer("result_count").notNull(),
    scope: text("scope").notNull().default("catalog"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("search_queries_created_idx").on(table.createdAt),
    index("search_queries_query_idx").on(table.query),
  ],
);

/**
 * Exam-style solved question library (#13) mapped to subjects and syllabus units.
 * Supports filtering by marks (2/5/10), year, and verification state.
 */
export const solvedQuestions = sqliteTable(
  "solved_questions",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    syllabusUnitId: text("syllabus_unit_id").references(() => syllabusUnits.id, {
      onDelete: "set null",
    }),
    academicYear: text("academic_year"),
    examYear: integer("exam_year"),
    marks: integer("marks").notNull().default(5),
    difficulty: text("difficulty", { enum: ["easy", "medium", "hard"] })
      .notNull()
      .default("medium"),
    question: text("question").notNull(),
    answerMarkdown: text("answer_markdown").notNull(),
    sourceLabel: text("source_label"),
    sourceUrl: text("source_url"),
    verifiedStatus: text("verified_status", {
      enum: ["unverified", "community_reviewed", "verified"],
    })
      .notNull()
      .default("community_reviewed"),
    status: text("status", { enum: ["published", "draft", "archived"] })
      .notNull()
      .default("published"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("solved_questions_subject_idx").on(table.subjectId, table.examYear),
    index("solved_questions_unit_idx").on(table.syllabusUnitId),
    index("solved_questions_marks_idx").on(table.marks),
    index("solved_questions_status_idx").on(table.status),
  ],
);

/**
 * Explicit Paper -> Solution mapping (#14) linking previous-year question papers
 * in `resources` to official marking schemes, worked PDFs, or video walkthroughs.
 */
export const paperSolutions = sqliteTable(
  "paper_solutions",
  {
    id: text("id").primaryKey(),
    resourceId: text("resource_id")
      .notNull()
      .references(() => resources.id, { onDelete: "cascade" }),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    solutionType: text("solution_type", {
      enum: ["marking_scheme", "worked_pdf", "video_walkthrough", "community_notes"],
    })
      .notNull()
      .default("worked_pdf"),
    solutionUrl: text("solution_url").notNull(),
    youtubeId: text("youtube_id"),
    summary: text("summary"),
    examYear: integer("exam_year"),
    verifiedStatus: text("verified_status", {
      enum: ["unverified", "verified", "official"],
    })
      .notNull()
      .default("verified"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("paper_solutions_resource_idx").on(table.resourceId),
    index("paper_solutions_subject_idx").on(table.subjectId, table.examYear),
  ],
);

/**
 * Daily crawler verification & self-audit aggregates (#2, #33).
 * Never stores raw IP addresses or cookies; tracks daily bot-family status codes.
 */
export const crawlerDailyStats = sqliteTable(
  "crawler_daily_stats",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    day: text("day").notNull(),
    crawlerName: text("crawler_name").notNull(),
    purpose: text("purpose").notNull(),
    route: text("route").notNull(),
    statusCode: integer("status_code").notNull().default(200),
    verifiedByIp: integer("verified_by_ip", { mode: "boolean" }).notNull().default(false),
    hits: integer("hits").notNull().default(1),
    lastCheckedAt: text("last_checked_at").notNull(),
  },
  (table) => [
    uniqueIndex("crawler_daily_unique").on(
      table.day,
      table.crawlerName,
      table.route,
      table.statusCode,
    ),
    index("crawler_daily_day_idx").on(table.day),
  ],
);

/**
 * OAuth 2.1 clients for the authenticated Creator MCP. AI chat connectors
 * register as public clients (no secret, PKCE only); a secret hash is stored
 * only when the client chose confidential authentication at registration.
 */
export const creatorOauthClients = sqliteTable(
  "creator_oauth_clients",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    secretHash: text("secret_hash"),
    /** JSON array of exact redirect URIs. No wildcard matching, ever. */
    redirectUris: text("redirect_uris").notNull(),
    createdAt: text("created_at").notNull(),
    lastUsedAt: text("last_used_at"),
  },
  (table) => [index("creator_oauth_clients_created_idx").on(table.createdAt)],
);

/**
 * Single-use authorization codes from the consent screen. The code itself is
 * random and stored as the primary key, so a leaked row cannot be replayed
 * without also knowing the PKCE verifier.
 */
export const creatorOauthCodes = sqliteTable(
  "creator_oauth_codes",
  {
    id: text("id").primaryKey(),
    clientId: text("client_id")
      .notNull()
      .references(() => creatorOauthClients.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    redirectUri: text("redirect_uri").notNull(),
    scope: text("scope").notNull(),
    codeChallenge: text("code_challenge").notNull(),
    expiresAt: text("expires_at").notNull(),
    usedAt: text("used_at"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("creator_oauth_codes_user_idx").on(table.userId),
    index("creator_oauth_codes_expires_idx").on(table.expiresAt),
  ],
);

/**
 * Bearer credentials for POST /mcp/creator. Only sha256(token) is stored, the
 * same discipline as user sessions, so a database dump cannot be replayed as
 * live access. `pat` rows are user-generated personal tokens with no expiry;
 * `access`/`refresh` rows come from the OAuth PKCE flow.
 */
export const creatorAccessTokens = sqliteTable(
  "creator_access_tokens",
  {
    id: text("id").primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    kind: text("kind", { enum: ["access", "refresh", "pat"] }).notNull(),
    clientId: text("client_id").references(() => creatorOauthClients.id, {
      onDelete: "cascade",
    }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scope: text("scope").notNull(),
    /** Null for personal tokens: they live until the owner revokes them. */
    expiresAt: text("expires_at"),
    revokedAt: text("revoked_at"),
    lastUsedAt: text("last_used_at"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("creator_access_tokens_user_idx").on(table.userId),
    index("creator_access_tokens_expires_idx").on(table.expiresAt),
  ],
);

/**
 * Append-only trail for the Creator MCP: token grants, revocations and every
 * article an AI client saved or published. Kept deliberately small — one row
 * per meaningful event, never per request.
 */
export const creatorMcpAudit = sqliteTable(
  "creator_mcp_audit",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Null when the credential was already deleted; no foreign key on purpose. */
    tokenId: text("token_id"),
    event: text("event", {
      enum: [
        "oauth_granted",
        "pat_granted",
        "token_revoked",
        "draft_saved",
        "article_published",
        "article_scheduled",
        "image_uploaded",
        "file_uploaded",
        "material_submitted",
        "profile_updated",
        "avatar_uploaded",
        "diary_shared",
        "diary_unshared",
        "diary_entry_created",
        "diary_grant_approved",
        "diary_grant_denied",
        "diary_grant_revoked",
        "calendar_item_created",
        "calendar_item_updated",
        "calendar_item_deleted",
      ],
    }).notNull(),
    detail: text("detail"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("creator_mcp_audit_user_idx").on(table.userId, table.createdAt),
  ],
);

/** Private account-owned journal entries. Never exposed through public content APIs. */
export const diaryEntries = sqliteTable(
  "diary_entries",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default(""),
    body: text("body").notNull(),
    mood: text("mood"),
    tags: text("tags").notNull().default("[]"),
    mediaLinks: text("media_links").notNull().default("[]"),
    entryDate: text("entry_date").notNull(),
    /**
     * Assigned once when the page is first saved and never recomputed from the
     * list position. Search, filters and torn-out pages therefore cannot
     * renumber a page the user has already read.
     */
    pageNumber: integer("page_number"),
    /**
     * `draft` has no page number yet. `sealed` pages are in the book. `torn`
     * keeps the number and the gap so the page can be restored for 30 days;
     * it is hidden from the normal reading list.
     */
    status: text("status", { enum: ["draft", "sealed", "torn"] })
      .notNull()
      .default("sealed"),
    tornAt: text("torn_at"),
    // Per-page audience: "private" (default, owner only) or "friends"
    // (mutual followers only, opt-in). Anything else is never written.
    visibility: text("visibility").notNull().default("private"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("diary_entries_user_date_idx").on(table.userId, table.entryDate),
    index("diary_entries_user_updated_idx").on(table.userId, table.updatedAt),
    index("diary_entries_visibility_idx").on(table.userId, table.visibility, table.entryDate),
    uniqueIndex("diary_entries_user_page_unique").on(table.userId, table.pageNumber),
  ],
);

/** Private owner-controlled diary book settings, including its optional cover. */
export const diaryBookSettings = sqliteTable(
  "diary_book_settings",
  {
    userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("My Diary"),
    coverMimeType: text("cover_mime_type"),
    coverDataBase64: text("cover_data_base64"),
    updatedAt: text("updated_at").notNull(),
  },
);

/**
 * Optional four-digit lock for the private diary. The PIN is stored as a
 * PBKDF2 hash and is never readable by support: losing it means setting a new
 * one, not recovering the old one. Online attempts are counted here, so
 * clearing a cookie cannot reset the cooldown.
 */
export const diaryLocks = sqliteTable(
  "diary_locks",
  {
    userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    pinHash: text("pin_hash").notNull(),
    /** Consecutive wrong tries since the last successful unlock or reset. */
    failedAttempts: integer("failed_attempts").notNull().default(0),
    /**
     * Seconds the book stays open after the reader leaves a diary page.
     * `0` closes it at once; the reader picks this in diary-lock settings.
     */
    autoLockSeconds: integer("auto_lock_seconds").notNull().default(0),
    /** When set and in the future, every PIN attempt is refused. */
    lockedUntil: text("locked_until"),
    changedAt: text("changed_at").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
);

/**
 * One emailed recovery challenge per account. The emailed code can only set a
 * new PIN after verification, and the verified grant is a hashed bearer token
 * in an HttpOnly cookie, never the code itself.
 */
export const diaryLockRecoveries = sqliteTable(
  "diary_lock_recoveries",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    codeHash: text("code_hash").notNull(),
    /** Set only after the emailed code is verified. */
    tokenHash: text("token_hash"),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: text("expires_at").notNull(),
    verifiedAt: text("verified_at"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("diary_lock_recoveries_user_idx").on(table.userId, table.expiresAt),
  ],
);

/**
 * Platform passkeys (fingerprint, face, device PIN) that can unlock the diary
 * on one device. Only the public key is stored; the private key never leaves
 * the device. Removing the PIN or an admin reset deletes these rows.
 */
export const diaryBiometricCredentials = sqliteTable(
  "diary_biometric_credentials",
  {
    /** Base64url credential id returned by the authenticator. */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    publicKey: text("public_key").notNull(),
    signCount: integer("sign_count").notNull().default(0),
    transports: text("transports").notNull().default("[]"),
    deviceLabel: text("device_label").notNull().default("This device"),
    createdAt: text("created_at").notNull(),
    lastUsedAt: text("last_used_at"),
  },
  (table) => [
    index("diary_biometric_credentials_user_idx").on(table.userId, table.createdAt),
  ],
);

/** One-shot WebAuthn challenges. Deleted as soon as they are used or expire. */
export const diaryWebauthnChallenges = sqliteTable(
  "diary_webauthn_challenges",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    challenge: text("challenge").notNull(),
    kind: text("kind", { enum: ["register", "unlock"] }).notNull(),
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("diary_webauthn_challenges_user_idx").on(table.userId, table.expiresAt),
  ],
);

/** Small, user-facing security trail shown on the diary lock settings page. */
export const diaryLockEvents = sqliteTable(
  "diary_lock_events",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    event: text("event", {
      enum: [
        "pin_set",
        "pin_changed",
        "pin_removed",
        "recovery_requested",
        "recovery_completed",
        "biometric_added",
        "biometric_removed",
        "grant_approved",
        "grant_denied",
        "auto_lock_changed",
        "lockout",
        "admin_reset",
      ],
    }).notNull(),
    detail: text("detail"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("diary_lock_events_user_idx").on(table.userId, table.createdAt),
  ],
);

/** A separate co-authored book. Type `collab` allows multiple blue/yellow collaborators; `partner` allows one person without a badge requirement. Created only by a blue-verified owner. */
export const sharedDiaryBooks = sqliteTable(
  "shared_diary_books",
  {
    id: text("id").primaryKey(),
    ownerUserId: text("owner_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    invitedUserId: text("invited_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("Our Diary"),
    bookType: text("book_type", { enum: ["collab", "partner"] }).notNull().default("partner"),
    coverMimeType: text("cover_mime_type"),
    coverDataBase64: text("cover_data_base64"),
    status: text("status", { enum: ["pending", "accepted", "declined", "revoked"] }).notNull().default("pending"),
    createdAt: text("created_at").notNull(),
    acceptedAt: text("accepted_at"),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("shared_diary_owner_idx").on(table.ownerUserId, table.updatedAt),
    index("shared_diary_invited_idx").on(table.invitedUserId, table.status, table.updatedAt),
  ],
);

/** Membership rows for multi-user collaborative and 1-on-1 partner diaries. */
export const sharedDiaryMembers = sqliteTable(
  "shared_diary_members",
  {
    id: text("id").primaryKey(),
    bookId: text("book_id").notNull().references(() => sharedDiaryBooks.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["pending", "accepted", "declined", "revoked"] }).notNull().default("pending"),
    createdAt: text("created_at").notNull(),
    acceptedAt: text("accepted_at"),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("shared_diary_members_book_user_idx").on(table.bookId, table.userId),
    index("shared_diary_members_user_status_idx").on(table.userId, table.status, table.updatedAt),
  ],
);

/** Pages are visible only to the two members of an accepted shared diary. */
export const sharedDiaryEntries = sqliteTable(
  "shared_diary_entries",
  {
    id: text("id").primaryKey(),
    bookId: text("book_id").notNull().references(() => sharedDiaryBooks.id, { onDelete: "cascade" }),
    authorUserId: text("author_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default(""),
    body: text("body").notNull(),
    mood: text("mood"),
    tags: text("tags").notNull().default("[]"),
    mediaLinks: text("media_links").notNull().default("[]"),
    entryDate: text("entry_date").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("shared_diary_entries_book_date_idx").on(table.bookId, table.entryDate),
    index("shared_diary_entries_author_idx").on(table.authorUserId, table.updatedAt),
  ],
);

/** One owner-controlled switch for sharing diary content with Creator MCP clients. */
export const diaryAiSharing = sqliteTable(
  "diary_ai_sharing",
  {
    userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
    enabled: integer("enabled").notNull().default(0),
    updatedAt: text("updated_at").notNull(),
  },
);

/**
 * A short-lived permission slip for one MCP credential to read or add diary
 * pages after the owner typed their PIN on a trusted BlackStudy screen.
 * The PIN itself is never part of the grant.
 */
export const diaryMcpGrants = sqliteTable(
  "diary_mcp_grants",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenId: text("token_id")
      .notNull()
      .references(() => creatorAccessTokens.id, { onDelete: "cascade" }),
    toolName: text("tool_name").notNull(),
    status: text("status", {
      enum: ["pending", "approved", "denied", "revoked", "expired"],
    })
      .notNull()
      .default("pending"),
    requestedAt: text("requested_at").notNull(),
    approvedAt: text("approved_at"),
    /** Pending requests and approved grants both stop working at this time. */
    expiresAt: text("expires_at").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("diary_mcp_grants_user_idx").on(table.userId, table.status, table.expiresAt),
    index("diary_mcp_grants_token_idx").on(table.tokenId, table.status, table.expiresAt),
  ],
);

/**
 * Owner-scoped calendar: reminders, habits and one-off events. Article slots
 * stay in `articles` and are merged at render time, so editing a schedule
 * never creates a second copy that can drift.
 */
export const calendarItems = sqliteTable(
  "calendar_items",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    /** `event` stands alone; `habit` and `reminder` repeat. */
    kind: text("kind", { enum: ["event", "reminder", "habit", "task"] })
      .notNull()
      .default("event"),
    /** First occurrence, IST civil date (YYYY-MM-DD). */
    itemDate: text("item_date").notNull(),
    /** 24-hour HH:MM in IST, null for an all-day item. */
    startTime: text("start_time"),
    endTime: text("end_time"),
    repeat: text("repeat", { enum: ["none", "daily", "weekly"] })
      .notNull()
      .default("none"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("calendar_items_user_date_idx").on(table.userId, table.itemDate),
    index("calendar_items_user_repeat_idx").on(table.userId, table.repeat),
  ],
);

/** One row per completed habit day. Deleting it unchecks the day. */
export const calendarItemChecks = sqliteTable(
  "calendar_item_checks",
  {
    itemId: text("item_id")
      .notNull()
      .references(() => calendarItems.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    checkDate: text("check_date").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.itemId, table.checkDate] }),
    index("calendar_item_checks_user_date_idx").on(table.userId, table.checkDate),
  ],
);

/**
 * Append-only ledger for privileged admin reads and writes. Diary views are
 * recorded here without the page body: the audit proves who looked, when and
 * why, without copying private content into a second table.
 */
export const adminAuditLog = sqliteTable(
  "admin_audit_log",
  {
    id: text("id").primaryKey(),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    targetLabel: text("target_label"),
    reason: text("reason"),
    metadata: text("metadata").notNull().default("{}"),
    ipHash: text("ip_hash"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("admin_audit_created_idx").on(table.createdAt),
    index("admin_audit_action_idx").on(table.action, table.createdAt),
    index("admin_audit_target_idx").on(table.targetType, table.targetId, table.createdAt),
  ],
);

/**
 * Admin-owned inventory of the MCP servers, APIs, plugins and webhooks the
 * project depends on. This is a registry, not an installer: a row records the
 * endpoint and the env var that holds its credential, never the credential.
 */
export const integrations = sqliteTable(
  "integrations",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    kind: text("kind", { enum: ["mcp", "api", "plugin", "webhook"] }).notNull(),
    endpoint: text("endpoint").notNull(),
    description: text("description").notNull().default(""),
    /** Env var name only, for example CLOUDFLARE_API_TOKEN. Never the value. */
    authEnv: text("auth_env"),
    enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
    status: text("status", { enum: ["unknown", "ok", "failing"] })
      .notNull()
      .default("unknown"),
    lastCheckedAt: text("last_checked_at"),
    lastError: text("last_error"),
    notes: text("notes").notNull().default(""),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("integrations_name_idx").on(table.name),
    index("integrations_kind_idx").on(table.kind, table.name),
    index("integrations_enabled_idx").on(table.enabled),
  ],
);

/**
 * The nine fixed hero billboard slots on /feed. `position` is 1..9 and is the
 * display order; `auto` rows resolve from the same queries the feed already
 * runs (featured/exam/fresh/subject/resource/programme), `custom` rows carry
 * their own copy plus an optional locally hosted video (`video_url`).
 */
export const heroSlots = sqliteTable("hero_slots", {
  position: integer("position").primaryKey(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  source: text("source", { enum: ["auto", "custom"] }).notNull().default("auto"),
  autoKey: text("auto_key"),
  eyebrow: text("eyebrow"),
  title: text("title"),
  dek: text("dek"),
  href: text("href"),
  cta: text("cta"),
  imageUrl: text("image_url"),
  videoUrl: text("video_url"),
  chip: text("chip"),
  meta: text("meta"),
  updatedAt: text("updated_at").notNull(),
});

export type HeroSlotRow = typeof heroSlots.$inferSelect;

/**
 * Admin-managed promo units that /feed drops between shelves, matching the
 * phone app's MX-style card. `position` is the display order; `image_url` is
 * optional and the card falls back to its typographic art.
 */
export const feedPromos = sqliteTable("feed_promos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  position: integer("position").notNull().default(1),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  href: text("href").notNull(),
  eyebrow: text("eyebrow").notNull(),
  title: text("title").notNull(),
  blurb: text("blurb").notNull(),
  cta: text("cta").notNull(),
  caption: text("caption"),
  imageUrl: text("image_url"),
  updatedAt: text("updated_at").notNull(),
});

export type FeedPromoRow = typeof feedPromos.$inferSelect;

export type Subject = typeof subjects.$inferSelect;
export type Resource = typeof resources.$inferSelect;
export type Review = typeof reviews.$inferSelect;
export type Comment = typeof comments.$inferSelect;
export type ContentReport = typeof contentReports.$inferSelect;
export type Contribution = typeof contributions.$inferSelect;
export type ExamSessionRow = typeof examSessions.$inferSelect;
export type ExamPaperRow = typeof examPapers.$inferSelect;
export type SiteSettingRow = typeof siteSettings.$inferSelect;
export type UserRow = typeof users.$inferSelect;
export type UserSessionRow = typeof userSessions.$inferSelect;
export type ArticleRow = typeof articles.$inferSelect;
export type UserFollowRow = typeof userFollows.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
export type ArticleRepostRow = typeof articleReposts.$inferSelect;
export type ArticleCollaboratorRow = typeof articleCollaborators.$inferSelect;
export type MediaUploadRow = typeof mediaUploads.$inferSelect;
export type SyllabusUnitRow = typeof syllabusUnits.$inferSelect;
export type IndexNowQueueRow = typeof indexnowQueue.$inferSelect;
export type SearchQueryRow = typeof searchQueries.$inferSelect;
export type SolvedQuestionRow = typeof solvedQuestions.$inferSelect;
export type PaperSolutionRow = typeof paperSolutions.$inferSelect;
export type CrawlerDailyStatRow = typeof crawlerDailyStats.$inferSelect;
export type CreatorOauthClientRow = typeof creatorOauthClients.$inferSelect;
export type CreatorAccessTokenRow = typeof creatorAccessTokens.$inferSelect;
export type CreatorMcpAuditRow = typeof creatorMcpAudit.$inferSelect;
export type DiaryEntryRow = typeof diaryEntries.$inferSelect;
export type DiaryBookSettingsRow = typeof diaryBookSettings.$inferSelect;
export type DiaryLockRow = typeof diaryLocks.$inferSelect;
export type DiaryMcpGrantRow = typeof diaryMcpGrants.$inferSelect;
export type DiaryLockRecoveryRow = typeof diaryLockRecoveries.$inferSelect;
export type DiaryBiometricCredentialRow = typeof diaryBiometricCredentials.$inferSelect;
export type DiaryLockEventRow = typeof diaryLockEvents.$inferSelect;
