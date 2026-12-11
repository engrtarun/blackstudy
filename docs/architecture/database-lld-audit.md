# BlackStudy Database Architecture & Low-Level Design Audit

**Date:** 2026-12-11
**Repository:** `C:\Users\pocot\Music\Black Study`
**Branch:** `feat/diary-calendar-friends-tests`
**Commit:** `51bae84d27badff26f5081e5338102a2c996dd9b` (`51bae84`, 2026-12-10)
**Working tree:** dirty — 111 modified files, 61 untracked files (includes 5 untracked migrations and several new feature modules). The audit reads the working tree, not the last commit.
**Database technology:** Cloudflare D1 (SQLite), accessed through Drizzle ORM.
**Audit type:** read-only architectural audit. No application code, schema, migration, seed or production database was modified.

### Evidence labels used in this report

| Label | Meaning |
| --- | --- |
| **VERIFIED FACT** | Directly read from the repository or the local D1 database in this session. |
| **EXTERNAL DOCUMENTATION** | Read from an official documentation page; the URL is listed in section 19. |
| **REASONED INFERENCE** | Follows from code or docs but was not observed at runtime. |
| **RECOMMENDATION** | A proposed change; not implemented. |
| **UNKNOWN / UNVERIFIED** | Could not be established from the repository or the local environment. |

### Method and limitations

1. Every migration, the Drizzle schema, all `src/db/*` query modules, all 23 server-action modules, the auth/session layer, the media routes, the MCP creator tools, the OAuth server, the cron worker, the deploy workflow and the local D1 database were inspected.
2. Query plans were measured with `EXPLAIN QUERY PLAN` against the local development D1 file (read-only). They are plans for the local database, not production measurements.
3. **`websearch` was unavailable in this session (the search integration returned HTTP 402).** No web search was performed. Official documentation was fetched directly by URL with `webfetch`; every external claim in this report names a page that was actually fetched. No URL was invented.
4. Production D1 data was not read, exported or modified. Production row counts, database size and applied migration list are **UNKNOWN**.

---

## 1. Executive summary

BlackStudy runs on a single Cloudflare D1 database (`blackstudy`, binding `DB`) through Drizzle ORM inside a Next.js 16 application deployed as a Cloudflare Worker behind a Pages proxy. The committed schema is internally coherent: **40 application tables, 104 explicitly named indexes, 38 automatic indexes, 42 foreign keys, 0 views and 0 triggers** exist in the local database, and all **35 migration files** on disk are applied locally. A scripted column-by-column comparison found **zero column drift** between `src/db/schema.ts` and the migrated local database, and `PRAGMA integrity_check` / `PRAGMA foreign_key_check` are clean.

The architecture is sound for a read-heavy student platform, and several parts are genuinely well done: session and MCP tokens are stored only as SHA-256 hashes, OAuth uses PKCE with single-use hashed codes, foreign-key cascades are relied on only where D1 actually enforces them (D1 enforces foreign keys by default), and the public API serializes allowlists rather than raw rows.

The audit still found **39 findings**: **1 P0**, **9 P1**, **17 P2** and **12 P3**.

The most serious are:

1. **P0 / LLD-001 — Private uploaded files are publicly readable.** `GET /api/media/[id]` performs no authentication or ownership check and serves every `media_uploads` row, including `purpose = 'submission'` question papers and answer keys, with `Cache-Control: public, max-age=31536000, immutable`. The MCP instructions promise these files are not public until approved. Access is protected only by UUID unguessability, which is not access control.
2. **P1 / LLD-012 — Binary media is stored inside D1.** The default (zero-config) media provider writes base64 files into `media_uploads.data_base64`; diary covers live in `diary_book_settings.cover_data_base64`. The project runs on the Workers **Free** plan, whose D1 database cap is **500 MB** (official limit), and D1 is also the OLTP database. A few hundred 1 MB files can fill the database and stop all writes.
3. **P1 / LLD-008, LLD-010, LLD-009, LLD-011, LLD-016, LLD-017, LLD-015, LLD-032, LLD-033** cover non-atomic multi-statement writes, write-amplification loops that can exceed the Free plan's **50 queries per invocation**, and a migration workflow whose Drizzle journal stops at migration `0013` while `0034` exists.
4. **P1 / LLD-013** — After the PDF archive job clears a D1 blob, `/api/media/<id>` returns 404 for PDFs because the redirect branch only allows image MIME types. The archive script explicitly assumes the opposite.

No finding is a reason to rewrite the system. The recommended direction is to keep D1 as the relational system of record, move binary blobs out of it (R2 or the existing GitHub/CDN archive), add authorization to private media, make multi-write flows atomic with `db.batch()`, repair the migration workflow, and add indexes only where query plans show a full scan or a temp sort on a hot path.

---

## 2. Project architecture overview

**VERIFIED FACT.** The stack is:

| Layer | Technology | Evidence |
| --- | --- | --- |
| Framework | Next.js 16.4.6 App Router, React 19.3 | `package.json` |
| Runtime | Cloudflare Workers via `@opennextjs/cloudflare` 1.20.19 | `package.json`, `wrangler.jsonc` |
| Database | Cloudflare D1, binding `DB`, database `blackstudy` | `wrangler.jsonc:11-18` |
| ORM | Drizzle ORM 0.45.4, drizzle-kit 0.31.11 | `package.json` |
| DB access | `getDb()` in `src/db/index.ts`; no connection string, no fallback | `src/db/index.ts:11-17` |
| File storage | D1 base64 by default; optional ImageKit or Cloudinary; GitHub/jsDelivr archive for approved PDFs | `src/lib/media-storage.ts`, `scripts/archive-pdfs.mjs` |
| Object storage (R2) | **Not bound.** R2 appears only in the ops console's read-only Cloudflare account inventory | `wrangler.jsonc` (no `r2_buckets`), `src/lib/cloudflare-api.ts:47-91` |
| Analytics | Analytics Engine binding `ANALYTICS_ENGINE` (not relational) | `wrangler.jsonc:25-30`, `src/proxy.ts` |
| Background work | Separate cron Worker `blackstudy-cron-scheduler` calling `/api/internal/cron` | `workers/cron-scheduler/wrangler.toml`, `worker.mjs` |
| Public origin | Pages proxy `blackstudy` → Worker `blackstudy` | `docs/deployment.md:25-48` |

The request path is: browser → Pages proxy → Worker (Next.js) → server component or server action → `getDb()` → Drizzle → D1. Admin screens use a stateless HMAC cookie (`bs_admin`) rather than a database-backed admin identity. Member sessions are database-backed (`user_sessions`), with only `sha256(token)` stored.

### 2.1 Working-tree state

**VERIFIED FACT.** `git status --porcelain` reports 111 modified and 61 untracked paths. The untracked set includes:

- `migrations/0029_admin_ops_audit.sql`, `migrations/0030_integration_registry.sql`, `migrations/0032_calendar_items.sql`, `migrations/0033_hero_slots.sql`, `migrations/0034_hero_slots_reviews.sql`
- new modules for calendar, feed hero, admin access/audit/ops/integrations, media search, theme, service worker, and their tests.

Consequence: **the committed repository does not contain the schema the working tree and the local database use.** This is a deployment and review risk, recorded as LLD-033.

---

## 3. Existing database technology

### 3.1 D1 and SQLite semantics

**VERIFIED FACT.** D1 is SQLite: `src/db/schema.ts` uses `sqliteTable`, and query behaviour matches SQLite. The local database uses WAL journal mode, 4096-byte pages.

**EXTERNAL DOCUMENTATION.** The official D1 limits that shape this design:

| Limit | Workers Free | Workers Paid | Source |
| --- | --- | --- | --- |
| Maximum database size | **500 MB** | 10 GB | D1 Limits |
| Queries per Worker invocation | **50** | 1000 | D1 Limits |
| Maximum row / string / BLOB size | 2,000,000 bytes | 2,000,000 bytes | D1 Limits |
| Maximum bound parameters per query | 100 | 100 | D1 Limits |
| Maximum SQL statement length | 100 KB | 100 KB | D1 Limits |
| Maximum SQL query duration | 30 s | 30 s | D1 Limits |
| Maximum query result size | 50 MB | 50 MB | D1 Limits |
| Time Travel retention | **7 days** | 30 days | D1 Time Travel |
| `batch()` | One SQLite transaction; counts as one query against the invocation limit | | D1 D1Database / SQL statements |

**VERIFIED FACT.** The project documentation states the account is on the **Cloudflare Free plan** (`docs/deployment.md:105`), and the production budget is ₹0 (`AGENTS.md`). The Free column above therefore applies to production.

**EXTERNAL DOCUMENTATION.** D1 **enforces foreign keys by default**, equivalent to `PRAGMA foreign_keys = on` for every transaction (D1 "Define foreign keys"). This matters: SQLite itself defaults foreign keys **off** per connection (SQLite Foreign Key Support, section 2), and a raw `sqlite3` CLI connection to the local file reports `PRAGMA foreign_keys = 0`. The application is correct to rely on `ON DELETE CASCADE`/`SET NULL` when running on D1, but any offline repair script run through plain `sqlite3` would not enforce them unless it sets the pragma.

**EXTERNAL DOCUMENTATION.** D1 rejects `BEGIN`/`COMMIT`/`SAVEPOINT`; multi-statement atomicity is available only through `env.DB.batch([...])` (D1 SQL statements → Transactions). D1 supports FTS5, JSON and math extensions (same page). The installed Drizzle D1 driver exposes `db.batch()` (`node_modules/drizzle-orm/d1/driver.d.ts:9`).

### 3.2 ORM and migration tooling

**VERIFIED FACT.** `drizzle.config.ts` points at `src/db/schema.ts` with output `./migrations` (SQLite dialect). Production migrations are applied by `wrangler d1 migrations apply blackstudy --remote` (`package.json:20`), not by the application at runtime. There is no ORM migration at boot and no second database.

### 3.3 What is *not* used

- **No R2 binding** for media, despite R2 being the Cloudflare-recommended product for object storage and user-generated content (see section 13 and 19).
- **No D1 read replication / Sessions API.** Every query goes to the single primary database instance (which D1 describes as inherently single-threaded).
- **No queues, Durable Objects, KV, or Hyperdrive** for database work.
- **No full-text search.** Search is `LIKE '%term%'` over ordinary columns.
- **No database views, triggers or CHECK constraints beyond two.**

---

## 4. Current schema inventory

**VERIFIED FACT (local D1, all 35 migrations applied):**

| Metric | Count |
| --- | --- |
| Application tables | **40** |
| Explicitly created indexes (named, `sql IS NOT NULL`) | **104** |
| Automatic indexes (`sqlite_autoindex_*`, from PK/UNIQUE) | **38** |
| Foreign-key constraints | **42** |
| CHECK constraints | **2** (`shared_diary_books.status`, `hero_slots.position BETWEEN 1 AND 9`) |
| Views | 0 |
| Triggers | 0 |
| Migration files on disk / applied locally / tracked in git | **35 / 35 / 30** |
| Tables declared in `src/db/schema.ts` | **40** |
| Column-level drift schema ↔ local DB | **0** (scripted comparison) |

Tables by domain:

| Domain | Tables |
| --- | --- |
| Catalog & academics | `subjects`, `resources`, `syllabus_units`, `solved_questions`, `paper_solutions`, `exam_sessions`, `exam_papers` |
| Community & moderation | `reviews`, `comments`, `content_reports`, `contributions`, `article_reposts`, `article_collaborators` |
| Identity & sessions | `users`, `user_sessions`, `signup_challenges`, `password_reset_challenges`, `user_follows`, `notifications` |
| Content | `articles` |
| Media | `media_uploads` |
| Diary & calendar | `diary_entries`, `diary_book_settings`, `shared_diary_books`, `shared_diary_entries`, `diary_ai_sharing`, `calendar_items`, `calendar_item_checks` |
| Creator MCP / OAuth | `creator_oauth_clients`, `creator_oauth_codes`, `creator_access_tokens`, `creator_mcp_audit` |
| Operations | `rate_limits`, `site_settings`, `search_queries`, `indexnow_queue`, `crawler_daily_stats`, `admin_audit_log`, `integrations`, `hero_slots` |

### 4.1 Schema source vs deployed schema

Three different "schemas" exist and they do not fully agree:

1. **`src/db/schema.ts`** (Drizzle, TypeScript) — 40 tables, exact column parity with local D1.
2. **`migrations/*.sql`** (35 files) — the actual DDL history; contains constraints the Drizzle schema does not model (2 CHECK constraints, `users_username_unique`, FK actions written by hand).
3. **`migrations/meta/_journal.json` + snapshots** — stop at migration `0013`; only snapshots `0000`–`0005` and `0012` exist.

`db:generate` uses (3), so it can no longer be trusted to describe the delta between (1) and (2). This is LLD-032.

## 5. Table-by-table analysis

Row counts are from the **local development D1** on 2026-12-11 and only show which paths are exercised locally; they are not production volumes. "Idx" counts all indexes including automatic PK/UNIQUE indexes. Full column lists are in section 6.

### 5.1 Catalog and academics

| Table | Purpose | PK | Relationships | Unique | Idx | Main consumers | Lifecycle and notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `subjects` | Course/subject catalog | `id` | parent of `resources` (RESTRICT), `syllabus_units` (CASCADE), `solved_questions` (CASCADE), `paper_solutions` (CASCADE); `articles`/`contributions` SET NULL | `slug` | 6 | `catalog-queries.ts`, `queries.ts`, `admin-subjects.ts`, `site-queries.ts` | Created/edited only by admin. `updated_at` doubles as the CDN-manifest freshness stamp (`touchSubject`). **LLD-023** dual indexability flags; **LLD-024** semester duplicated into resources. |
| `resources` | Notes/papers/videos/links | `id` | `subject_id` → subjects RESTRICT | `slug` | 11 | `queries.ts`, `catalog-queries.ts`, `admin-queries.ts`, `admin-resources.ts`, `admin.ts` | Created by admin or contribution approval; deleted by admin (blocked when reviews exist). `syllabus_unit_id` has no FK (**LLD-025**). `semester` copied from subject (**LLD-024**). |
| `syllabus_units` | Versioned official syllabus | `id` | `subject_id` CASCADE | (`subject_id`,`academic_year`,`unit_number`) | 3 | `admin-academic.ts`, `catalog-queries.ts`, `seo-queries.ts` | Admin upsert by natural key. Read by subject hub and SEO freshness alerts. |
| `solved_questions` | Solved exam questions | `id` | subject CASCADE, unit SET NULL | `slug` | 6 | `admin-academic.ts`, `catalog-queries.ts` | Admin create/delete; public filtered listing. |
| `paper_solutions` | Paper → solution mapping | `id` | resource CASCADE, subject CASCADE | — | 3 | `admin-academic.ts`, `admin.ts`, `catalog-queries.ts` | Created on approval or admin edit. `subject_id` duplicates `resources.subject_id` (**LLD-028**). |
| `exam_sessions` | Exam timetable sessions | `id` | parent of `exam_papers` CASCADE | — | 2 | `site-queries.ts`, `admin-exams.ts` | Admin-managed; pages fall back to `src/data/exams.ts` when empty. |
| `exam_papers` | Exam papers per session | `id` | `session_id` CASCADE | — | 3 | `site-queries.ts`, `admin-exams.ts`, `seo-queries.ts` | Admin-managed. `subject_slug` is a soft link with no FK. |

### 5.2 Community and moderation

| Table | Purpose | PK | Relationships | Unique | Idx | Main consumers | Lifecycle and notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `reviews` | Student reviews | `id` | resource CASCADE, user SET NULL | — | 5 | `reviews.ts`, `queries.ts`, `admin.ts`, `discussion-queries.ts` | User writes auto-publish; admin hides. Survives user deletion with `name` snapshot (intended). |
| `comments` | Threaded comments | `id` | parent self CASCADE, user CASCADE | — | 4 | `discussions.ts`, `discussion-queries.ts`, `article-queries.ts` | Polymorphic `target_id` (no FK). Admin/user delete; depth capped at 6 in the action. |
| `content_reports` | Moderation reports | `id` | reporter SET NULL | — | 3 | `discussions.ts`, `discussion-queries.ts` | Polymorphic target. Open report dedupe is app-level, not a unique index. |
| `contributions` | Submitted study material | `id` | `subject_id` SET NULL only | — | 4 | `contributions.ts`, `admin.ts`, `queries.ts`, `creator-tools.ts` | `file_media_id`, `solution_media_id`, `submitter_user_id`, `published_resource_id` are unconstrained (LLD-025). Approval is non-atomic (LLD-008). |
| `article_reposts` | Profile reposts / quotes | `id` | article CASCADE, user CASCADE | (`article_id`,`user_id`) | 4 | `reposts.ts`, `article-queries.ts` | Toggle insert/delete. |
| `article_collaborators` | Co-author credits | `id` | article CASCADE, user CASCADE | (`article_id`,`user_id`) | 4 | `collaborators.ts`, `article-queries.ts` | Replaced wholesale on save; delete+insert not atomic (LLD-009). Role default/casing inconsistent (LLD-030). |

### 5.3 Identity, sessions and social

| Table | Purpose | PK | Relationships | Unique | Idx | Main consumers | Lifecycle and notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `users` | Member accounts | `id` | parent of most user-owned tables | `username` exact, `lower(username)`, `email`, `phone`, `google_id` | 7 | `auth.ts`, `user-auth.ts`, `profile.ts`, `admin-users.ts` | `email`, `phone`, `password_hash` nullable (Google-only / phone-only accounts). Exact email unique is case-sensitive (**LLD-004**). |
| `user_sessions` | DB-backed sessions | `id` | user CASCADE | `token_hash` | 4 | `auth.ts`, `session-queries.ts`, `admin-users.ts` | Created on login; revoked on logout/password change/ban; expired rows pruned. Only hashes stored. |
| `signup_challenges` | Pending signups | `id` | none | — | 3 | `user-auth.ts`, `admin-ops.ts` | Deleted on verify/expiry; swept opportunistically. Not FK-bound to users by design. |
| `password_reset_challenges` | Pending resets | `id` | user CASCADE | — | 3 | `password-reset.ts`, `admin-ops.ts` | Anti-enumeration rows exist for unknown emails; hashed codes; attempts capped. |
| `user_follows` | Follow graph | `id` | follower CASCADE, following CASCADE | (`follower_id`,`following_id`) | 4 | `follows.ts`, `notifications.ts`, `article-queries.ts`, `diary-friend-queries.ts` | Toggle; mutual relationship gates friends-tier diary. |
| `notifications` | In-app drop notifications | `id` | user CASCADE, actor CASCADE, article CASCADE | (`user_id`,`article_id`,`kind`) | 4 | `notifications.ts`, `article-queries.ts`, `follows.ts` | Written one row at a time in a loop (**LLD-016**); no retention job (**LLD-039**). |

### 5.4 Content

| Table | Purpose | PK | Relationships | Unique | Idx | Main consumers | Lifecycle and notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `articles` | Study-guide articles | `id` | author CASCADE, subject SET NULL | `slug` | 9 | `article-service.ts`, `article-queries.ts`, `admin-articles.ts`, `publish-scheduled.ts` | Central content table: drafts → pending/scheduled → published/rejected. Cascades comments, reposts, notifications, collaborators. `view_count` is never written (LLD-031). |

### 5.5 Media

| Table | Purpose | PK | Relationships | Unique | Idx | Main consumers | Lifecycle and notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `media_uploads` | Images/PDFs, metadata **and bytes** | `id` | uploader CASCADE | — | 3 | `media-storage.ts`, `api/media/[id]`, `creator-tools.ts`, `admin.ts` | Default provider stores base64 in D1 (LLD-012). Served publicly (LLD-001). Never garbage-collected (LLD-014). Approved PDFs are moved to GitHub and the blob cleared (LLD-013 breaks their URL). |

### 5.6 Diary and calendar

| Table | Purpose | PK | Relationships | Unique | Idx | Main consumers | Lifecycle and notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `diary_entries` | Private diary pages | `id` | user CASCADE | — | 4 | `diary.ts`, `diary/page.tsx`, `diary-friend-queries.ts`, `creator-tools.ts` | Owner-scoped; `visibility` private/friends. `entry_date` stores an ISO timestamp (LLD-027). |
| `diary_book_settings` | Diary title + cover | `user_id` | user CASCADE | PK | 1 | `diary.ts`, `api/diary/cover`, `diary/page.tsx` | Upsert; cover base64 up to 900 KB in D1 (LLD-012). |
| `shared_diary_books` | Co-authored diary invitations | `id` | owner CASCADE, invited CASCADE | **none** | 3 | `diary.ts`, `diary/shared/[id]` | No unique pair; duplicate invitations possible under concurrency (**LLD-011**). CHECK on status. |
| `shared_diary_entries` | Pages inside a shared book | `id` | book CASCADE, author CASCADE | — | 3 | `diary.ts`, `diary/shared/[id]`, `admin-ops-queries.ts` | Both members read all pages; author can edit/delete own pages. |
| `diary_ai_sharing` | Per-user MCP diary switch | `user_id` | user CASCADE | PK | 1 | `diary.ts`, `creator-tools.ts`, `admin-ops.ts` | Opt-in gate for all diary MCP tools. |
| `calendar_items` | Reminders/habits/events | `id` | user CASCADE | — | 3 | `calendar-queries.ts`, `actions/calendar.ts`, `creator-tools.ts` | Owner-scoped in SQL. |
| `calendar_item_checks` | Habit completion per day | (`item_id`,`check_date`) | item CASCADE, user CASCADE | PK | 2 | `calendar-queries.ts`, `creator-tools.ts` | `user_id` is redundant with the item owner (LLD-029). |

### 5.7 Creator MCP and OAuth

| Table | Purpose | PK | Relationships | Unique | Idx | Main consumers | Lifecycle and notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `creator_oauth_clients` | Dynamic client registration | `id` | parent of codes/tokens CASCADE | — | 2 | `creator/oauth.ts` | No cleanup of unused clients (LLD-039). |
| `creator_oauth_codes` | Single-use auth codes | `id` (sha256 of code) | client CASCADE, user CASCADE | PK | 3 | `creator/oauth.ts`, `consent.ts` | Burned in one UPDATE; no retention job. |
| `creator_access_tokens` | OAuth + personal tokens | `id` | client CASCADE, user CASCADE | `token_hash` | 4 | `creator/oauth.ts`, `mcp/creator/route.ts`, `admin-ops.ts` | Only hashes stored; expiry/revocation columns; `expires_idx` has no current query user. |
| `creator_mcp_audit` | MCP event trail | `id` | user CASCADE | — | 2 | `creator/oauth.ts`, `creator-tools.ts`, `diary.ts` | Append-only; `token_id` deliberately has no FK. |

### 5.8 Operations and configuration

| Table | Purpose | PK | Relationships | Unique | Idx | Main consumers | Lifecycle and notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `rate_limits` | D1-backed fixed-window counters | (`key`,`window_start`) | none | PK | 2 | `security.ts`, `api/response.ts` | Atomic upsert. Prune predicate scans; index is on the wrong column (**LLD-020**). |
| `site_settings` | JSON key/value config | `key` | none | PK | 1 | `site-queries.ts`, `admin-settings.ts`, `admin-ops.ts` | Values validated in code, not by schema. |
| `search_queries` | Privacy-safe search telemetry | `id` (autoincrement) | none | — | 2 | `search-telemetry.ts` | Sanitized text only; pruned by cron/admin. Writes are fire-and-forget (**LLD-021**). |
| `indexnow_queue` | IndexNow outbox | `id` | none | partial unique on queued `url` | 3 | `indexnow.ts`, `seo-queries.ts`, `admin-seo.ts` | Queued → sent/failed; flushed by admin/cron. |
| `crawler_daily_stats` | Daily discovery-route probes | `id` (autoincrement) | none | (`day`,`crawler_name`,`route`,`status_code`) | 2 | `crawler-verification.ts` | Upsert aggregates hits. |
| `admin_audit_log` | Privileged action ledger | `id` | none | — | 4 | `admin-audit.ts`, `admin-ops-queries.ts` | Append-only by convention; pruned at 180 days by default. **No actor column** (LLD-002) and only partially written (LLD-003). |
| `integrations` | External service registry | `id` | none | `name` | 4 | `integration-queries.ts`, `admin-integrations.ts` | Stores env var *names*, never secrets. Name uniqueness is case-sensitive. |
| `hero_slots` | Nine fixed `/feed` hero positions | `position` (1–9, CHECK) | none | PK | 0 (rowid PK) | `hero-slots.ts`, `admin-feed-hero.ts` | Admin upsert; CHECK constraint is not modeled in `schema.ts` (LLD-037). |

---

## 6. Column-level data dictionary

**VERIFIED FACT.** The following dictionary was generated from the local D1 schema (`PRAGMA table_info` / `foreign_key_list`) after all 35 migrations. A scripted comparison against `src/db/schema.ts` found the same 40 tables and the same column set for every table (0 drift). Types are SQLite storage classes as declared; SQLite affinity applies. `PK` = primary key, `NULL` = nullable.


### `admin_audit_log`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `action` | TEXT | NOT NULL |  |  |
| `target_type` | TEXT | NOT NULL |  |  |
| `target_id` | TEXT | NULL |  |  |
| `target_label` | TEXT | NULL |  |  |
| `reason` | TEXT | NULL |  |  |
| `metadata` | TEXT | NOT NULL | '{}' |  |
| `ip_hash` | TEXT | NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `article_collaborators`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `article_id` | TEXT | NOT NULL |  | articles.id (CASCADE) |
| `user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `role` | TEXT | NOT NULL | 'Co-author' |  |
| `position` | INTEGER | NOT NULL | 0 |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `article_reposts`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `article_id` | TEXT | NOT NULL |  | articles.id (CASCADE) |
| `user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `created_at` | TEXT | NOT NULL |  |  |
| `quote_note` | TEXT | NULL |  |  |

### `articles`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `slug` | TEXT | NOT NULL |  |  |
| `author_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `subject_id` | TEXT | NULL |  | subjects.id (SET NULL) |
| `title` | TEXT | NOT NULL |  |  |
| `summary` | TEXT | NOT NULL |  |  |
| `cover_image_url` | TEXT | NULL |  |  |
| `content` | TEXT | NOT NULL |  |  |
| `content_json` | TEXT | NULL |  |  |
| `tags` | TEXT | NOT NULL | '[]' |  |
| `seo_title` | TEXT | NULL |  |  |
| `meta_description` | TEXT | NULL |  |  |
| `canonical_url` | TEXT | NULL |  |  |
| `rejection_reason` | TEXT | NULL |  |  |
| `view_count` | INTEGER | NOT NULL | 0 |  |
| `status` | TEXT | NOT NULL | 'pending' |  |
| `published_at` | TEXT | NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |
| `series_slug` | TEXT | NULL |  |  |
| `series_title` | TEXT | NULL |  |  |
| `series_order` | INTEGER | NULL |  |  |
| `theme` | TEXT | NOT NULL | 'auto' |  |
| `accent` | TEXT | NOT NULL | 'lime' |  |
| `cover_image_credit` | TEXT | NULL |  |  |
| `scheduled_for` | TEXT | NULL |  |  |
| `cover_color` | TEXT | NULL |  |  |
| `theme_hex` | TEXT | NULL |  |  |
| `accent_hex` | TEXT | NULL |  |  |
| `cover_gallery_json` | TEXT | NULL |  |  |

### `calendar_item_checks`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `item_id` | TEXT | NOT NULL |  | PK(1); calendar_items.id (CASCADE) |
| `user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `check_date` | TEXT | NOT NULL |  | PK(2) |
| `created_at` | TEXT | NOT NULL |  |  |

### `calendar_items`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `title` | TEXT | NOT NULL |  |  |
| `notes` | TEXT | NOT NULL | '' |  |
| `kind` | TEXT | NOT NULL | 'event' |  |
| `item_date` | TEXT | NOT NULL |  |  |
| `start_time` | TEXT | NULL |  |  |
| `end_time` | TEXT | NULL |  |  |
| `repeat` | TEXT | NOT NULL | 'none' |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `comments`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `target_type` | TEXT | NOT NULL |  |  |
| `target_id` | TEXT | NOT NULL |  |  |
| `parent_id` | TEXT | NULL |  | comments.id (CASCADE) |
| `user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `body` | TEXT | NOT NULL |  |  |
| `status` | TEXT | NOT NULL | 'approved' |  |
| `ip_hash` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `content_reports`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `target_type` | TEXT | NOT NULL |  |  |
| `target_id` | TEXT | NOT NULL |  |  |
| `reporter_user_id` | TEXT | NULL |  | users.id (SET NULL) |
| `reason` | TEXT | NOT NULL |  |  |
| `details` | TEXT | NULL |  |  |
| `status` | TEXT | NOT NULL | 'open' |  |
| `ip_hash` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `contributions`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `kind` | TEXT | NOT NULL |  |  |
| `title` | TEXT | NOT NULL |  |  |
| `description` | TEXT | NOT NULL |  |  |
| `url` | TEXT | NOT NULL |  |  |
| `subject_id` | TEXT | NULL |  | subjects.id (SET NULL) |
| `semester` | INTEGER | NULL |  |  |
| `contributor_name` | TEXT | NOT NULL |  |  |
| `contributor_email` | TEXT | NULL |  |  |
| `status` | TEXT | NOT NULL | 'pending' |  |
| `published_resource_id` | TEXT | NULL |  |  |
| `ip_hash` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `reviewed_at` | TEXT | NULL |  |  |
| `submitter_user_id` | TEXT | NULL |  |  |
| `source` | TEXT | NOT NULL | 'web' |  |
| `file_media_id` | TEXT | NULL |  |  |
| `solution_media_id` | TEXT | NULL |  |  |
| `solution_url` | TEXT | NULL |  |  |
| `exam_year` | INTEGER | NULL |  |  |

### `crawler_daily_stats`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | NOT NULL |  | PK |
| `day` | TEXT | NOT NULL |  |  |
| `crawler_name` | TEXT | NOT NULL |  |  |
| `purpose` | TEXT | NOT NULL |  |  |
| `route` | TEXT | NOT NULL |  |  |
| `status_code` | INTEGER | NOT NULL | 200 |  |
| `verified_by_ip` | INTEGER | NOT NULL | 0 |  |
| `hits` | INTEGER | NOT NULL | 1 |  |
| `last_checked_at` | TEXT | NOT NULL |  |  |

### `creator_access_tokens`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `token_hash` | TEXT | NOT NULL |  |  |
| `kind` | TEXT | NOT NULL |  |  |
| `client_id` | TEXT | NULL |  | creator_oauth_clients.id (CASCADE) |
| `user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `scope` | TEXT | NOT NULL |  |  |
| `expires_at` | TEXT | NULL |  |  |
| `revoked_at` | TEXT | NULL |  |  |
| `last_used_at` | TEXT | NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `creator_mcp_audit`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `token_id` | TEXT | NULL |  |  |
| `event` | TEXT | NOT NULL |  |  |
| `detail` | TEXT | NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `creator_oauth_clients`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `name` | TEXT | NOT NULL |  |  |
| `secret_hash` | TEXT | NULL |  |  |
| `redirect_uris` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `last_used_at` | TEXT | NULL |  |  |

### `creator_oauth_codes`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `client_id` | TEXT | NOT NULL |  | creator_oauth_clients.id (CASCADE) |
| `user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `redirect_uri` | TEXT | NOT NULL |  |  |
| `scope` | TEXT | NOT NULL |  |  |
| `code_challenge` | TEXT | NOT NULL |  |  |
| `expires_at` | TEXT | NOT NULL |  |  |
| `used_at` | TEXT | NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `diary_ai_sharing`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `user_id` | TEXT | NOT NULL |  | PK; users.id (CASCADE) |
| `enabled` | INTEGER | NOT NULL | 0 |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `diary_book_settings`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `user_id` | TEXT | NOT NULL |  | PK; users.id (CASCADE) |
| `title` | TEXT | NOT NULL | 'My Diary' |  |
| `cover_mime_type` | TEXT | NULL |  |  |
| `cover_data_base64` | TEXT | NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `diary_entries`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `title` | TEXT | NOT NULL | '' |  |
| `body` | TEXT | NOT NULL |  |  |
| `mood` | TEXT | NULL |  |  |
| `tags` | TEXT | NOT NULL | '[]' |  |
| `entry_date` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |
| `media_links` | TEXT | NOT NULL | '[]' |  |
| `visibility` | TEXT | NOT NULL | 'private' |  |

### `exam_papers`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `session_id` | TEXT | NOT NULL |  | exam_sessions.id (CASCADE) |
| `code` | TEXT | NOT NULL |  |  |
| `subject` | TEXT | NOT NULL |  |  |
| `subject_slug` | TEXT | NULL |  |  |
| `date` | TEXT | NOT NULL |  |  |
| `start` | TEXT | NOT NULL |  |  |
| `end` | TEXT | NOT NULL |  |  |
| `marks` | INTEGER | NOT NULL |  |  |
| `duration_minutes` | INTEGER | NOT NULL |  |  |
| `sort_order` | INTEGER | NOT NULL | 0 |  |

### `exam_sessions`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `programme` | TEXT | NOT NULL | 'BCA' |  |
| `semester` | INTEGER | NOT NULL |  |  |
| `label` | TEXT | NOT NULL |  |  |
| `time_zone` | TEXT | NOT NULL | 'Asia/Kolkata' |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `hero_slots`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `position` | INTEGER | NOT NULL |  | PK |
| `enabled` | INTEGER | NOT NULL | 1 |  |
| `source` | TEXT | NOT NULL | 'auto' |  |
| `auto_key` | TEXT | NULL |  |  |
| `eyebrow` | TEXT | NULL |  |  |
| `title` | TEXT | NULL |  |  |
| `dek` | TEXT | NULL |  |  |
| `href` | TEXT | NULL |  |  |
| `cta` | TEXT | NULL |  |  |
| `image_url` | TEXT | NULL |  |  |
| `video_url` | TEXT | NULL |  |  |
| `chip` | TEXT | NULL |  |  |
| `meta` | TEXT | NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `indexnow_queue`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `url` | TEXT | NOT NULL |  |  |
| `event` | TEXT | NOT NULL |  |  |
| `status` | TEXT | NOT NULL | 'queued' |  |
| `attempts` | INTEGER | NOT NULL | 0 |  |
| `last_error` | TEXT | NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `integrations`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `name` | TEXT | NOT NULL |  |  |
| `kind` | TEXT | NOT NULL |  |  |
| `endpoint` | TEXT | NOT NULL |  |  |
| `description` | TEXT | NOT NULL | '' |  |
| `auth_env` | TEXT | NULL |  |  |
| `enabled` | INTEGER | NOT NULL | true |  |
| `status` | TEXT | NOT NULL | 'unknown' |  |
| `last_checked_at` | TEXT | NULL |  |  |
| `last_error` | TEXT | NULL |  |  |
| `notes` | TEXT | NOT NULL | '' |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `media_uploads`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `uploader_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `mime_type` | TEXT | NOT NULL |  |  |
| `filename` | TEXT | NOT NULL |  |  |
| `size_bytes` | INTEGER | NOT NULL |  |  |
| `data_base64` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `purpose` | TEXT | NOT NULL | 'article' |  |
| `provider` | TEXT | NOT NULL | 'd1' |  |
| `url` | TEXT | NULL |  |  |

### `notifications`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `actor_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `article_id` | TEXT | NOT NULL |  | articles.id (CASCADE) |
| `kind` | TEXT | NOT NULL | 'article_published' |  |
| `title` | TEXT | NOT NULL |  |  |
| `message` | TEXT | NOT NULL |  |  |
| `email_status` | TEXT | NOT NULL | 'skipped' |  |
| `read_at` | TEXT | NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `paper_solutions`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `resource_id` | TEXT | NOT NULL |  | resources.id (CASCADE) |
| `subject_id` | TEXT | NOT NULL |  | subjects.id (CASCADE) |
| `title` | TEXT | NOT NULL |  |  |
| `solution_type` | TEXT | NOT NULL | 'worked_pdf' |  |
| `solution_url` | TEXT | NOT NULL |  |  |
| `youtube_id` | TEXT | NULL |  |  |
| `summary` | TEXT | NULL |  |  |
| `exam_year` | INTEGER | NULL |  |  |
| `verified_status` | TEXT | NOT NULL | 'verified' |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `password_reset_challenges`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `user_id` | TEXT | NULL |  | users.id (CASCADE) |
| `email` | TEXT | NOT NULL |  |  |
| `next_path` | TEXT | NULL |  |  |
| `code_hash` | TEXT | NOT NULL |  |  |
| `attempts` | INTEGER | NOT NULL | 0 |  |
| `expires_at` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `rate_limits`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `key` | TEXT | NOT NULL |  | PK(1) |
| `window_start` | INTEGER | NOT NULL |  | PK(2) |
| `count` | INTEGER | NOT NULL | 0 |  |
| `updated_at` | TEXT | NOT NULL | CURRENT_TIMESTAMP |  |

### `resources`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `slug` | TEXT | NOT NULL |  |  |
| `kind` | TEXT | NOT NULL |  |  |
| `title` | TEXT | NOT NULL |  |  |
| `description` | TEXT | NOT NULL |  |  |
| `subject_id` | TEXT | NOT NULL |  | subjects.id (RESTRICT) |
| `semester` | INTEGER | NOT NULL |  |  |
| `chapter` | TEXT | NULL |  |  |
| `topic` | TEXT | NULL |  |  |
| `tags` | TEXT | NOT NULL | '[]' |  |
| `external_url` | TEXT | NULL |  |  |
| `youtube_id` | TEXT | NULL |  |  |
| `channel` | TEXT | NULL |  |  |
| `difficulty` | TEXT | NULL |  |  |
| `recommendation_reason` | TEXT | NULL |  |  |
| `university` | TEXT | NULL |  |  |
| `exam_type` | TEXT | NULL |  |  |
| `academic_year` | INTEGER | NULL |  |  |
| `max_marks` | INTEGER | NULL |  |  |
| `contributor_name` | TEXT | NOT NULL |  |  |
| `status` | TEXT | NOT NULL | 'pending' |  |
| `featured` | INTEGER | NOT NULL | false |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |
| `source_publisher` | TEXT | NULL |  |  |
| `source_author` | TEXT | NULL |  |  |
| `licence` | TEXT | NULL |  |  |
| `verification_status` | TEXT | NOT NULL | 'pending' |  |
| `last_verified_at` | TEXT | NULL |  |  |
| `next_review_at` | TEXT | NULL |  |  |
| `link_status` | TEXT | NOT NULL | 'unknown' |  |
| `link_checked_at` | TEXT | NULL |  |  |
| `syllabus_unit_id` | TEXT | NULL |  |  |
| `source_institution` | TEXT | NULL |  |  |
| `copyright_status` | TEXT | NOT NULL | 'unknown' |  |

### `reviews`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `resource_id` | TEXT | NULL |  | resources.id (CASCADE) |
| `name` | TEXT | NOT NULL |  |  |
| `course` | TEXT | NULL |  |  |
| `rating` | INTEGER | NOT NULL |  |  |
| `body` | TEXT | NOT NULL |  |  |
| `status` | TEXT | NOT NULL | 'approved' |  |
| `ip_hash` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `user_id` | TEXT | NULL |  | users.id (SET NULL) |
| `avatar_url` | TEXT | NULL |  |  |

### `search_queries`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | INTEGER | NOT NULL |  | PK |
| `query` | TEXT | NOT NULL |  |  |
| `result_count` | INTEGER | NOT NULL |  |  |
| `scope` | TEXT | NOT NULL | 'catalog' |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `shared_diary_books`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `owner_user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `invited_user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `title` | TEXT | NOT NULL | 'Our Diary' |  |
| `status` | TEXT | NOT NULL | 'pending' |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `accepted_at` | TEXT | NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `shared_diary_entries`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `book_id` | TEXT | NOT NULL |  | shared_diary_books.id (CASCADE) |
| `author_user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `title` | TEXT | NOT NULL | '' |  |
| `body` | TEXT | NOT NULL |  |  |
| `mood` | TEXT | NULL |  |  |
| `tags` | TEXT | NOT NULL | '[]' |  |
| `media_links` | TEXT | NOT NULL | '[]' |  |
| `entry_date` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `signup_challenges`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `email` | TEXT | NOT NULL |  |  |
| `phone` | TEXT | NULL |  |  |
| `name` | TEXT | NOT NULL |  |  |
| `username` | TEXT | NOT NULL |  |  |
| `password_hash` | TEXT | NOT NULL |  |  |
| `next_path` | TEXT | NULL |  |  |
| `code_hash` | TEXT | NOT NULL |  |  |
| `attempts` | INTEGER | NOT NULL | 0 |  |
| `expires_at` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `site_settings`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `key` | TEXT | NOT NULL |  | PK |
| `value` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `solved_questions`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `slug` | TEXT | NOT NULL |  |  |
| `subject_id` | TEXT | NOT NULL |  | subjects.id (CASCADE) |
| `syllabus_unit_id` | TEXT | NULL |  | syllabus_units.id (SET NULL) |
| `academic_year` | TEXT | NULL |  |  |
| `exam_year` | INTEGER | NULL |  |  |
| `marks` | INTEGER | NOT NULL | 5 |  |
| `difficulty` | TEXT | NOT NULL | 'medium' |  |
| `question` | TEXT | NOT NULL |  |  |
| `answer_markdown` | TEXT | NOT NULL |  |  |
| `source_label` | TEXT | NULL |  |  |
| `source_url` | TEXT | NULL |  |  |
| `verified_status` | TEXT | NOT NULL | 'community_reviewed' |  |
| `status` | TEXT | NOT NULL | 'published' |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |

### `subjects`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `slug` | TEXT | NOT NULL |  |  |
| `name` | TEXT | NOT NULL |  |  |
| `code` | TEXT | NOT NULL |  |  |
| `programme` | TEXT | NOT NULL | 'BCA' |  |
| `university` | TEXT | NULL |  |  |
| `semester` | INTEGER | NOT NULL |  |  |
| `description` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `syllabus_url` | TEXT | NULL |  |  |
| `academic_year` | TEXT | NULL |  |  |
| `indexable` | INTEGER | NOT NULL | 1 |  |
| `updated_at` | TEXT | NOT NULL | '' |  |
| `indexing_status` | TEXT | NOT NULL | 'indexable' |  |

### `syllabus_units`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `subject_id` | TEXT | NOT NULL |  | subjects.id (CASCADE) |
| `academic_year` | TEXT | NOT NULL |  |  |
| `unit_number` | INTEGER | NOT NULL |  |  |
| `title` | TEXT | NOT NULL |  |  |
| `topics` | TEXT | NOT NULL | '[]' |  |
| `source_url` | TEXT | NULL |  |  |
| `last_verified_at` | TEXT | NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `effective_from` | TEXT | NULL |  |  |
| `effective_until` | TEXT | NULL |  |  |
| `changes_from_previous` | TEXT | NULL |  |  |
| `is_active` | INTEGER | NOT NULL | 1 |  |

### `user_follows`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `follower_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `following_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `notify_email` | INTEGER | NOT NULL | 1 |  |
| `created_at` | TEXT | NOT NULL |  |  |

### `user_sessions`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `user_id` | TEXT | NOT NULL |  | users.id (CASCADE) |
| `token_hash` | TEXT | NOT NULL |  |  |
| `expires_at` | TEXT | NOT NULL |  |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `auth_method` | TEXT | NULL |  |  |
| `user_agent` | TEXT | NULL |  |  |
| `ip_hash` | TEXT | NULL |  |  |
| `country` | TEXT | NULL |  |  |
| `region` | TEXT | NULL |  |  |
| `city` | TEXT | NULL |  |  |
| `last_seen_at` | TEXT | NULL |  |  |
| `reauthed_at` | TEXT | NULL |  |  |

### `users`

| Column | Type | Null | Default | Key / reference |
| --- | --- | --- | --- | --- |
| `id` | TEXT | NOT NULL |  | PK |
| `name` | TEXT | NOT NULL |  |  |
| `username` | TEXT | NOT NULL |  |  |
| `email` | TEXT | NULL |  |  |
| `phone` | TEXT | NULL |  |  |
| `password_hash` | TEXT | NULL |  |  |
| `google_id` | TEXT | NULL |  |  |
| `avatar_url` | TEXT | NULL |  |  |
| `bio` | TEXT | NULL |  |  |
| `role` | TEXT | NOT NULL | 'member' |  |
| `created_at` | TEXT | NOT NULL |  |  |
| `updated_at` | TEXT | NOT NULL |  |  |
| `website` | TEXT | NULL |  |  |
| `location` | TEXT | NULL |  |  |
| `social_links` | TEXT | NOT NULL | '{}' |  |
| `verified_badge` | INTEGER | NOT NULL | 0 |  |
| `follower_offset` | INTEGER | NOT NULL | 0 |  |
| `avatar_url_secondary` | TEXT | NULL |  |  |
| `gender` | TEXT | NULL |  |  |
| `pronouns` | TEXT | NULL |  |  |
| `yellow_badge` | INTEGER | NOT NULL | 0 |  |

---

## 7. Relationships and ER diagram

**VERIFIED FACT.** There are 42 foreign-key constraints. The complete relationship model is best read in three domains. Mermaid renders each block below.

```mermaid
erDiagram
    users ||--o{ user_sessions : "user_id (cascade)"
    users ||--o{ user_follows : "follower_id (cascade)"
    users ||--o{ user_follows : "following_id (cascade)"
    users ||--o{ articles : "author_id (cascade)"
    users ||--o{ media_uploads : "uploader_id (cascade)"
    users ||--o{ reviews : "user_id (set null)"
    users ||--o{ comments : "user_id (cascade)"
    users ||--o{ article_reposts : "user_id (cascade)"
    users ||--o{ article_collaborators : "user_id (cascade)"
    users ||--o{ notifications : "user_id (cascade)"
    users ||--o{ notifications : "actor_id (cascade)"
    users ||--o{ content_reports : "reporter_user_id (set null)"
    articles ||--o{ comments : "target_id (polymorphic, no FK)"
    comments ||--o{ comments : "parent_id (cascade)"
    articles ||--o{ article_reposts : "article_id (cascade)"
    articles ||--o{ article_collaborators : "article_id (cascade)"
    articles ||--o{ notifications : "article_id (cascade)"
    resources ||--o{ reviews : "resource_id (cascade)"
    contributions }o..o| resources : "published_resource_id (no FK)"
    contributions }o..o| media_uploads : "file/solution_media_id (no FK)"
    content_reports }o..o| comments : "target_id (polymorphic)"
    content_reports }o..o| reviews : "target_id (polymorphic)"

    users {
        text id PK
        text username UK
        text email UK
        text phone UK
        text google_id UK
        text password_hash
        text role
    }
    user_sessions {
        text id PK
        text user_id FK
        text token_hash UK
        text expires_at
    }
    articles {
        text id PK
        text slug UK
        text author_id FK
        text subject_id FK
        text status
        text published_at
        text scheduled_for
    }
    comments {
        text id PK
        text target_type
        text target_id
        text parent_id FK
        text user_id FK
    }
    reviews {
        text id PK
        text resource_id FK
        text user_id FK
        integer rating
    }
    media_uploads {
        text id PK
        text uploader_id FK
        text purpose
        text provider
        text url
        text data_base64
    }
```

```mermaid
erDiagram
    subjects ||--o{ resources : "subject_id (restrict)"
    subjects ||--o{ syllabus_units : "subject_id (cascade)"
    subjects ||--o{ solved_questions : "subject_id (cascade)"
    subjects ||--o{ paper_solutions : "subject_id (cascade)"
    subjects ||--o{ articles : "subject_id (set null)"
    subjects ||--o{ contributions : "subject_id (set null)"
    syllabus_units ||--o{ solved_questions : "syllabus_unit_id (set null)"
    resources ||--o{ paper_solutions : "resource_id (cascade)"
    resources }o..o| syllabus_units : "syllabus_unit_id (no FK)"
    exam_sessions ||--o{ exam_papers : "session_id (cascade)"

    subjects {
        text id PK
        text slug UK
        integer semester
        text programme
        integer indexable
        text indexing_status
        text updated_at
    }
    resources {
        text id PK
        text slug UK
        text subject_id FK
        integer semester
        text status
        text verification_status
        text syllabus_unit_id
    }
    syllabus_units {
        text id PK
        text subject_id FK
        text academic_year
        integer unit_number
    }
    solved_questions {
        text id PK
        text slug UK
        text subject_id FK
        text syllabus_unit_id FK
    }
    paper_solutions {
        text id PK
        text resource_id FK
        text subject_id FK
    }
    exam_sessions {
        text id PK
        integer semester
    }
    exam_papers {
        text id PK
        text session_id FK
        text subject_slug
    }
```

```mermaid
erDiagram
    users ||--o{ diary_entries : "user_id (cascade)"
    users ||--|| diary_book_settings : "user_id (cascade)"
    users ||--|| diary_ai_sharing : "user_id (cascade)"
    users ||--o{ shared_diary_books : "owner_user_id (cascade)"
    users ||--o{ shared_diary_books : "invited_user_id (cascade)"
    shared_diary_books ||--o{ shared_diary_entries : "book_id (cascade)"
    users ||--o{ shared_diary_entries : "author_user_id (cascade)"
    users ||--o{ calendar_items : "user_id (cascade)"
    calendar_items ||--o{ calendar_item_checks : "item_id (cascade)"
    users ||--o{ calendar_item_checks : "user_id (cascade)"
    users ||--o{ creator_access_tokens : "user_id (cascade)"
    creator_oauth_clients ||--o{ creator_access_tokens : "client_id (cascade)"
    creator_oauth_clients ||--o{ creator_oauth_codes : "client_id (cascade)"
    users ||--o{ creator_oauth_codes : "user_id (cascade)"
    users ||--o{ creator_mcp_audit : "user_id (cascade)"

    diary_entries {
        text id PK
        text user_id FK
        text entry_date
        text visibility
        text media_links
    }
    diary_book_settings {
        text user_id PK
        text title
        text cover_data_base64
    }
    shared_diary_books {
        text id PK
        text owner_user_id FK
        text invited_user_id FK
        text status
    }
    shared_diary_entries {
        text id PK
        text book_id FK
        text author_user_id FK
    }
    calendar_items {
        text id PK
        text user_id FK
        text item_date
        text repeat
    }
    calendar_item_checks {
        text item_id PK
        text check_date PK
        text user_id FK
    }
    creator_access_tokens {
        text id PK
        text token_hash UK
        text user_id FK
        text client_id FK
        text kind
    }
```

### 7.1 Ownership and referential behaviour

**VERIFIED FACT** (from the FK dump of the local database):

| Parent deleted | Behaviour |
| --- | --- |
| `users` | **CASCADE**: sessions, articles, comments, follows (both directions), notifications, media, reposts, collaborators, diary entries/book settings/shared books and entries/AI sharing, calendar items/checks, password-reset challenges, creator codes/tokens/audit. **SET NULL**: reviews, content reports, articles' subject, contributions' subject. |
| `resources` | **CASCADE**: reviews, paper solutions. **RESTRICT** from subjects: a subject with resources cannot be deleted. |
| `articles` | **CASCADE**: article reposts, collaborators, notifications. Comments on an article are **not** cascaded: `comments.target_id` is polymorphic with no FK, so deleting an article leaves its comments behind unless the application removes them. |
| `comments` | **CASCADE** to child replies. |
| `shared_diary_books` | **CASCADE** to entries. |
| `calendar_items` | **CASCADE** to checks. |
| `creator_oauth_clients` | **CASCADE** to codes and tokens. |

**Ownership model:** every private table is user-owned (`user_id`, `author_user_id`, `owner_user_id`/`invited_user_id`, `uploader_id`) and every application query that was inspected filters on the owner. The one media read path that does not is LLD-001.

**Polymorphic relationships (no FK possible):** `comments.target_id` and `content_reports.target_id` are typed by `target_type`; the application validates the target before insert. Consequence: deleting a target does not remove its comments/reports automatically, and nothing prevents a dangling `target_id`.

---

## 8. Index analysis

### 8.1 Inventory

**VERIFIED FACT.** 104 explicitly named indexes + 38 automatic indexes across 40 tables (section 4). The schema declares 97 named indexes; the 7-index difference is explained in 8.4.

### 8.2 Measured query plans (local D1, read-only)

`EXPLAIN QUERY PLAN` was run against the local database for representative queries from the code. "Verdict" is an interpretation of the plan, not a runtime benchmark.

| # | Representative query (source) | Plan | Verdict |
| --- | --- | --- | --- |
| 1 | `listResources`: published, newest first (`queries.ts:103-142`) | `SEARCH resources USING resources_status_idx (status=?)` + `USE TEMP B-TREE FOR ORDER BY` | Index used for filter; **sort not indexed** (LLD-018). |
| 2 | `listArticles`: published, recency (`article-queries.ts:255-336`) | `SEARCH articles USING articles_scheduled_idx (status=?)` + temp B-tree | `ORDER BY coalesce(published_at, created_at)` cannot use an index. |
| 3 | Article by slug (`article-queries.ts:384-403`) | `SEARCH articles USING articles_slug_unique` | Good. |
| 4 | Profile by `lower(username)` (`article-queries.ts:512-541`) | `SEARCH users USING users_username_lower_unique (<expr>=?)` | Good; the lower-case functional index is used. |
| 5 | Comment tree by target (`discussion-queries.ts:121-162`) | `SEARCH comments USING comments_target_idx` + temp sort | Filter fully indexed; small sort acceptable. |
| 6 | Comment counts per article (`article-queries.ts:148-162`) | `SEARCH comments USING COVERING INDEX comments_target_idx` | Good (covering). |
| 7 | Approved reviews list (`queries.ts:428-483`) | `SEARCH reviews USING reviews_status_idx` + temp sort | Filter indexed; sort by badge/date not indexed. |
| 8 | Unread notifications (`article-queries.ts:843-876`) | `SEARCH notifications USING COVERING INDEX notifications_read_idx` | Good (covering). |
| 9 | Session by id + expiry (`auth.ts:177-188`) | `SEARCH user_sessions USING sqlite_autoindex_user_sessions_1 (id=?)` | Good (PK). |
| 10 | Creator token by hash (`creator/oauth.ts:552-605`) | `SEARCH creator_access_tokens USING creator_access_tokens_token_hash_unique` | Good. |
| 11 | Rate-limit upsert (`security.ts:218-254`) | PK conflict target | Good. |
| 12 | Sitemap resources (`queries.ts:570-598`) | `SEARCH resources USING resources_status_idx` + temp B-tree | Sort not indexed (LLD-018). |
| 13 | Resource search `LIKE '%x%'` (`queries.ts:54-71`) | `SEARCH resources USING resources_status_idx` + per-row `LIKE` | Leading wildcard cannot use an index (LLD-019). |
| 14 | Friends-tier diary (`diary-friend-queries.ts:44-63`) | `SEARCH diary_entries USING diary_entries_visibility_idx` | Good. |
| 15 | Solutions for a resource (`catalog-queries.ts:429-438`) | `SEARCH paper_solutions USING paper_solutions_resource_idx` + temp sort | Filter indexed; sort by year not indexed. |
| 16 | Due scheduled articles (`publish-scheduled.ts:28-53`) | `SEARCH articles USING articles_scheduled_idx (status=? AND scheduled_for<?)` | Good. |
| 17 | Follow pair (`follows.ts:58-62`) | `SEARCH user_follows USING user_follows_pair_unique` | Good. |
| 18 | Profile articles by author (`article-queries.ts:555-567`) | `SEARCH articles USING articles_series_idx (author_id=?)` + temp sort | Leftmost prefix used; status+sort not indexed (LLD-018). |
| 19 | Admin users newest (`article-queries.ts:1083-1106`) | `SCAN users USING users_created_idx` | Ordered scan; fine. |
| 20 | Media by id (`api/media/[id]/route.ts:19-29`) | `SEARCH media_uploads USING sqlite_autoindex_media_uploads_1 (id=?)` | Good. |
| 21 | **Rate-limit prune** (`admin-ops.ts:512-519`) | **`SCAN rate_limits`** | **Full table scan** despite `rate_limits_updated_idx` (LLD-020). |
| 22 | Dashboard articles by author, updated (`article-queries.ts:897-923`) | `SEARCH articles USING articles_series_idx (author_id=?)` + temp sort | Sort not indexed. |
| 23 | Due link checks (`seo-queries.ts:299-332`) | `SEARCH resources USING resources_status_idx` + temp sort | No index on `link_checked_at`. |
| 24 | Search telemetry 30-day aggregate (`search-telemetry.ts:53-88`) | `SCAN search_queries USING search_queries_query_idx` + temp sort | Range on `created_at` not used as the driving index. |

### 8.3 Interpretation

- **Hot-path sorts are the dominant pattern.** D1 bills rows *read*, and a temp B-tree still reads every matching row before sorting. Composite indexes whose first columns match the equality filters and whose last column matches the sort would remove the sort for the most frequent lists: resources (`status, created_at`), articles (`status, published_at` / `author_id, status, published_at`), sitemap (`status, updated_at`), paper solutions (`resource_id, exam_year`). These are proposed only because the plans above show the temp sort (LLD-018).
- **The rate-limit prune index does not match its query.** `rate_limits_updated_idx` indexes `updated_at`, but the only prune predicate is `window_start < ?`. The plan is a full scan. Two fixes are possible: index `window_start`, or delete by primary-key range using the composite key's second column (SQLite cannot use the second PK column without equality on the first, so an explicit index is the honest fix). LLD-020.
- **LIKE search cannot use B-trees.** Official D1 guidance says a leading `%` prevents index use and suggests FTS5 with the trigram tokenizer for substring search; D1 supports FTS5. At the current catalog size this is acceptable, but it is the main scaling cliff for `/api/search`, `/api/v1/search` and MCP `search_catalog` (LLD-019).
- **No index is added merely because a column exists.** Every proposal in LLD-018 is tied to a query in the table above.

### 8.4 Redundant and unused indexes

**VERIFIED FACT / REASONED INFERENCE.** Index maintenance costs writes on D1, so redundant indexes are not free:

| Index | Why it is redundant or unused |
| --- | --- |
| `users_username_unique` | `users_username_lower_unique` on `lower(username)` is strictly stronger for uniqueness; every lookup normalises case. Kept only for legacy reasons. |
| `user_follows_follower_idx` | Leftmost prefix of `user_follows_pair_unique (follower_id, following_id)`. |
| `article_reposts_article_idx` | Leftmost prefix of `article_reposts_pair_unique (article_id, user_id)`. |
| `articles_author_idx` | Leftmost prefix of `articles_series_idx (author_id, series_slug)`; the FK check can use either. |
| `creator_access_tokens_expires_idx` | No query in `src/` filters creator tokens by expiry; revoke/verify use id/hash. |
| `rate_limits_updated_idx` | No query filters by `updated_at`; the prune filters `window_start`. |

These are P3 clean-ups; none is a correctness problem. Removing indexes is a migration and should be validated with `EXPLAIN QUERY PLAN` before and after.

---

## 9. Migration history

**VERIFIED FACT.** 35 migration files exist (`0000`–`0034`); all are applied in the local D1 (`d1_migrations` has 35 rows, latest `0034_hero_slots_reviews.sql`). Only 30 are tracked by git.

| Range | What they added | Style |
| --- | --- | --- |
| `0000`–`0005` | Core catalog, reviews, subjects, exams, settings, articles, media, sessions, users; table rebuilds for users/articles | drizzle-kit generated |
| `0006`–`0011` | Series, follows, notifications, badges, follower offset, discussions, reposts, case-insensitive username index | drizzle-kit + hand-written 0011 |
| `0012`–`0013` | Search/AI provenance fields, syllabus units, IndexNow outbox, search telemetry, solved questions, paper solutions, crawler stats, indexing status | hand-written |
| `0014`–`0023` | Signup OTP, scheduling/theme/cover fields, repost quotes, collaborators, cover gallery, password reset, Creator MCP, study submissions, session metadata | hand-written |
| `0024`–`0034` | Personal/shared diaries, book settings, profile fields, diary media/visibility, admin audit, integration registry, calendar, hero slots | hand-written |

### 9.1 Findings

1. **Journal/snapshot drift (LLD-032).** `migrations/meta/_journal.json` contains entries only for `0000`–`0013`, and snapshot files exist only for `0000`–`0005` and `0012`. `package.json:17` still exposes `db:generate`. A `drizzle-kit generate` run would diff `schema.ts` against a stale snapshot and can re-emit changes already applied by `0014`–`0034` (or emit destructive drops for constraints the snapshot knows but the current schema file does not declare, such as `users_username_unique`).
2. **Untracked migrations (LLD-033).** `0029`, `0030`, `0032`, `0033`, `0034` are untracked. A deploy built from git does not contain them.
3. **Deployment does not migrate.** `.github/workflows/deploy.yml:37-41` only runs `bun run deploy` (OpenNext build + `wrangler deploy`). `docs/deployment.md:143-154` says migrations must be run manually first. There is no CI check that remote schema matches `migrations/`.
4. **Production schema state is UNKNOWN.** `docs/deployment.md:21-23` says the production database is migrated but not seeded, last verified 2026-12-09. That claim predates the five untracked migrations in this working tree and could not be verified remotely in this audit.
5. **Legacy rebuilds disable foreign keys unsafely (LLD-035).** `0003` and `0005` wrap table rebuilds in `PRAGMA foreign_keys=OFF`. On D1 this pragma cannot change enforcement inside a migration transaction; the documented tool is `PRAGMA defer_foreign_keys = on`. On a populated database, `DROP TABLE users/articles` with enforcement on would execute the implicit delete and fire `ON DELETE CASCADE`. These migrations already ran, so this is historical, but the pattern must not be copied.
6. **No `PRAGMA optimize` after migrations (LLD-036).** D1 recommends it after schema changes so the planner has statistics.
7. **Schema file does not model two CHECK constraints (LLD-037).** `0028` and `0033` added CHECKs that `schema.ts` omits; a future generated table rebuild could drop them.

---

## 10. Application-to-database traceability

**VERIFIED FACT** for entry points and table use (read from the modules); the "authorization verified" column states what the code actually checks, not what middleware exists.

| # | Operation | Entry point | AuthN | Authorization actually checked | Validation | Tables touched | Query shape |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Sign-up + emailed OTP | `src/lib/actions/user-auth.ts:132-502` | anonymous | n/a | Zod, honeypot/time, Turnstile, rate limit | `signup_challenges`, `users`, `user_sessions`, `rate_limits` | PBKDF2 hashes; conflict SELECT; insert; upsert session; prune |
| 2 | Login | `user-auth.ts:520-648` | anonymous | n/a (credential proof) | Zod, 2 rate buckets, PBKDF2 verify | `users`, `user_sessions`, `rate_limits` | Lookup by email/canonical Gmail/phone/lower(username); session insert |
| 3 | Google sign-in | `src/app/api/auth/google/callback/route.ts` | OAuth state + PKCE | Google `email_verified`, Gmail-only, canonical ambiguity refusal | State cookie, host allowlist | `users`, `user_sessions` | Find-or-create user; session insert |
| 4 | Logout | `auth.ts:429-444` | session cookie | Deletes only the presented session id | n/a | `user_sessions` | Delete by PK |
| 5 | Saved-account switch | `lib/actions/account-switching.ts:44-62`, `auth.ts:285-322` | remembered cookie | Verifies secret hash, rejects banned, own remembered list | UUID regex | `user_sessions`, `users` | Per-account select; cookie swap |
| 6 | Change password | `lib/actions/profile.ts:232-295` | session | Own account; current password verified | Zod | `users`, `user_sessions` | Update hash; revoke other sessions |
| 7 | Password reset | `lib/actions/password-reset.ts` | anonymous → OTP | Challenge id + hashed code; attempts capped | Zod, rate limit, Turnstile | `password_reset_challenges`, `users`, `user_sessions` | Challenge insert/update/delete; password update; revoke all; new session |
| 8 | Delete own account | `profile.ts:320-389` | session | Own account; exact username; password (if set) | Zod | `users` (+ cascades) | One DELETE, FK cascades |
| 9 | Read article | `article-queries.ts:384-403` | optional | Non-published rows only for the author (`isOwner`) | n/a | `articles`, `users`, `subjects`, `comments`, `article_reposts`, `article_collaborators` | 1 + 4 queries |
| 10 | Write/publish article | `article-service.ts:79-380` | session | Update path scoped by `author_id`; collaborator ownership resolved | Zod, quality gate (MCP), rate, Turnstile (web) | `articles`, `article_collaborators`, `subjects`, `indexnow_queue`, `notifications` (after) | Insert/update + collaborator resync + notify fan-out |
| 11 | Autosave | `src/app/api/articles/autosave/route.ts` | session + same-origin | `WHERE author_id = user.id`; never overwrites published | Manual field validation | `articles`, `article_collaborators` | Insert/update; no editorial gate (draft-only) |
| 12 | Delete own article | `lib/actions/articles.ts:51-80` | session | `WHERE id = ? AND author_id = ?` | Zod | `articles` (+ cascades) | One DELETE with RETURNING |
| 13 | Post comment/reply | `lib/actions/discussions.ts:68-200` | session | Target must be published article / approved review; parent chain re-walked and matched | Zod, honeypot, rate | `comments`, `articles`/`reviews`, `rate_limits` | Insert; revalidate path lookups |
| 14 | Report content | `discussions.ts:202-290` | optional | Target existence checked | Zod, honeypot/time, rate | `content_reports`, `reviews`/`comments` | Existence SELECT; dedupe SELECT; insert |
| 15 | Repost/quote | `lib/reposts.ts:22-146` | session | Published article only | UUID, control chars, length, rate | `article_reposts`, `articles` | Select; insert/update/delete; count |
| 16 | Follow/unfollow | `lib/actions/follows.ts:11-96` | session | Not self, target exists, not banned | Zod, rate | `user_follows`, `users`, `rate_limits` | Select; insert/delete; count |
| 17 | Submit contribution (web) | `lib/actions/contributions.ts` | anonymous | n/a | Zod, honeypot/time, rate, Turnstile | `contributions`, `subjects`, `rate_limits` | Subject check; insert |
| 18 | Approve/reject contribution | `lib/actions/admin.ts:95-246` | admin HMAC | Shared admin credential | Zod | `contributions`, `resources`, `subjects`, `media_uploads`, `paper_solutions`, `indexnow_queue` | Claim UPDATE; insert; touch subject; optional solution |
| 19 | Upload media | `src/app/api/media/upload/route.ts` | session + same-origin | Uploader is the session user | Magic bytes, size, rate | `media_uploads`, `rate_limits` | Insert (with base64 body) |
| 20 | **Read media** | `src/app/api/media/[id]/route.ts` | **none** | **none** (UUID format only) | UUID regex | `media_uploads` | Select by PK (LLD-001) |
| 21 | Diary page CRUD | `lib/actions/diary.ts:34-119` | session | `WHERE id = ? AND user_id = ?` on update/delete | Manual length/enums | `diary_entries`, `diary_book_settings` | Insert/update/delete |
| 22 | Diary AI sharing | `diary.ts:121-138` | session | Owner row | n/a | `diary_ai_sharing`, `creator_mcp_audit` | Upsert; audit insert |
| 23 | Friends-tier diary view | `db/diary-friend-queries.ts:44-63` | session | Mutual follow + page visibility = friends | n/a | `diary_entries`, `user_follows` | 2 follow checks; list |
| 24 | Shared diary flows | `diary.ts:140-233` | session (invite also badge) | Book membership / invited user / accepted status | Regex, lengths | `shared_diary_books`, `shared_diary_entries`, `users` | Select; insert/update/delete (no transaction) |
| 25 | Calendar CRUD | `lib/actions/calendar.ts`, `db/calendar-queries.ts` | session | Every write filters `user_id`; habit check verifies item ownership and occurrence | Normalizers, date checks | `calendar_items`, `calendar_item_checks` | Insert/update/delete/upsert |
| 26 | MCP OAuth | `src/app/mcp/creator/{register,authorize,token,revoke}` | client identity | Exact redirect URI, PKCE S256, single-use hashed code, audience param | Manual | `creator_oauth_clients`, `creator_oauth_codes`, `creator_access_tokens`, `creator_mcp_audit` | Code claim UPDATE; token inserts |
| 27 | MCP tool call | `src/app/mcp/creator/route.ts` | Bearer token | Scope per tool + ownership filters inside each tool | Tool-specific | `creator_access_tokens`, `rate_limits` + tool tables | Token lookup; last-used throttled update; rate upsert; tool work |
| 28 | Admin login | `lib/actions/admin.ts:48-86` | admin password | Shared credential | Zod, rate | `rate_limits` | Constant-time compare; HMAC cookie |
| 29 | Admin moderation | `admin-articles.ts`, `admin.ts`, `discussions.ts:367-428` | admin HMAC | Shared credential | Zod | `articles`, `contributions`, `resources`, `reviews`, `comments`, `content_reports` | Updates; **audit not written** (LLD-003) |
| 30 | Global search | `src/app/api/search/route.ts`, `api/v1/search/route.ts` | anonymous | n/a | q length | `resources`, `subjects`, `articles`, `users`, `comments`, `article_reposts`, `article_collaborators`, `search_queries` | 4 parallel list queries + engagement; telemetry fire-and-forget |
| 31 | Cron maintenance | `src/app/api/internal/cron/route.ts` | `CRON_SECRET` bearer | n/a | Task param | `articles`, `resources`, `indexnow_queue`, `crawler_daily_stats`, `search_queries`, `rate_limits` | Scheduled publish loop; 8 link checks; IndexNow flush; 10 audit upserts; prune |
| 32 | Public API reads | `src/app/api/v1/**` | anonymous | Rate-limited; published-only filters | Param parsers | catalog tables | 1 rate upsert + count + page + detail queries |
| 33 | Admin ops prunes | `lib/actions/admin-ops.ts:469-561` | admin HMAC | Shared credential | Zod where form-driven | `user_sessions`, `signup_challenges`, `password_reset_challenges`, `rate_limits`, `search_queries`, `admin_audit_log` | Bulk delete with RETURNING |
| 34 | IndexNow flush | `lib/indexnow.ts:83-216` | admin/cron | n/a | URL host match | `indexnow_queue` | Select queued; one POST; chunked updates |

**Observations from the trace.**
- Authorization is consistently enforced *in the query* for user-owned rows (calendar, diary, articles, sessions, tokens). The exception is the media read (row 20).
- Admin authorization is a single shared password; there is no per-person identity (LLD-002).
- Several operations span 4–8 tables without a transaction (rows 7, 10, 18, 24, 31); see section 11.4 and LLD-008–LLD-010.
- The public API never selects `email`, `phone`, `password_hash` or session columns; `serialize.ts` allowlists fields.

---

## 11. Query and performance analysis

### 11.1 Platform context

**EXTERNAL DOCUMENTATION.** D1 is single-threaded per database: throughput is roughly `1 / average query duration`, and `batch()` is recommended to amortise per-request overhead (D1 Limits FAQ). On the Free plan a Worker invocation may issue **50 queries**. A batch counts as **one** query against that limit. This makes both "fewer round trips" and "batch multi-writes" directly valuable.

### 11.2 Query fan-out per request

**VERIFIED BY CODE INSPECTION** (counts are statements issued through Drizzle, excluding PBKDF2 and email):

| Function | Statements | Worst case |
| --- | --- | --- |
| `getPublicProfileByUsername` (`article-queries.ts:512-756`) | 1 user + 9 parallel + 3 lists × 4 engagement | **~22** (18 anonymous) |
| `listHomeReviewPool` (`queries.ts:493-568`) | 2 + up to 12 per-programme slices | **~14** |
| `getSubjectHubData` (`catalog-queries.ts:538-628`) | subject + 6 parallel + resource loader + units | **~9** |
| `getArticleBySlug` (`article-queries.ts:384-403`) | 1 + 4 engagement | **5** |
| `listArticles` with a signed-in viewer | count + page + 4 engagement | **6** |
| `getAdminUserDetail` (`admin-ops-queries.ts:53-125`) | 1 + 7 parallel | **8** |
| `getCurrentUser` (`auth.ts:534-620`) | 1 select (+ 1 update every 15 min) | **2** |
| `rateLimit` (`security.ts:218-254`) | 1 upsert (+ periodic prune) | **2** |
| `notifyFollowersOfArticle` (`notifications.ts:11-98`) | 1 select + 1 insert **per follower** | **201** |
| `publishDueArticles` (`publish-scheduled.ts:23-98`) | 1 select + 3 per due article | **61** (+ notification fan-out) |

The per-page totals compose: a profile page adds layout/nav queries and the diary checks; a single render can approach the Free plan's 50-query ceiling when several of these functions run together. This is a **REASONED INFERENCE** from the code, not a production measurement. LLD-015.

### 11.3 Write amplification

1. **Follower notifications.** `notifyFollowersOfArticle` sends emails in bounded concurrency and then inserts notification rows one at a time inside a `for` loop (up to 200). Each insert is a separate D1 round trip; the function runs inside `after()` (waitUntil), but the queries still belong to the same Worker invocation. LLD-016.
2. **Scheduled publishing.** `publishDueArticles` selects up to 20 due rows, then per row runs an UPDATE, a queue SELECT and a queue INSERT, and schedules a notification fan-out. LLD-017.
3. **Crawler self-audit.** `runCrawlerAccessSelfAudit` performs 10 HTTP probes and then 10 sequential upserts (`crawler-verification.ts:178-211`).
4. **Rate limiting** writes on almost every action (atomic upsert) — correct for correctness, but it is a write per request on a single-threaded database.

### 11.4 Transaction boundaries

**VERIFIED FACT.** No D1 transaction or `db.batch()` exists in `src/` (the only `.transaction(` calls are IndexedDB in `src/lib/cache/cache-store.ts`). Multi-statement flows therefore rely on ordering and compensating writes:

| Flow | Failure window | Consequence |
| --- | --- | --- |
| Contribution approval (`admin.ts:138-232`) | Claim committed, resource insert fails | Compensating UPDATE restores `pending`; a Worker crash between the two leaves `approved` with no resource (LLD-008). |
| Collaborator sync (`collaborators.ts:125-147`) | Delete succeeded, insert failed | Article loses all co-authors while the save reports success (LLD-009). |
| Password reset (`password-reset.ts:318-339`) | Password updated, revoke/session create failed | Old sessions may survive a reset (LLD-010). |
| Media upload + avatar update (`creator-tools.ts:1618-1674`) | Media insert succeeded, user update failed | Orphan media row (LLD-014). |
| Shared-diary invite (`diary.ts:140-162`) | Two concurrent requests both pass the existence check | Duplicate books (LLD-011). |

D1's documented answer is `db.batch([...])` (atomic) plus conditional `UPDATE ... WHERE ... RETURNING` claims.

### 11.5 Read patterns

- **Pagination** is consistent: list functions clamp page/pageSize and compute a safe page after the count. Public API pageSize is capped at 100. Admin lists use hard limits (100/150/250) instead of pagination, which is acceptable for small tables but not for `users` growth.
- **Sorting** is the main unindexed cost (section 8.2).
- **Search** is leading-wildcard LIKE (LLD-019); `likePattern` also does not escape `%`/`_` in user input, so a query of `%` matches everything (`src/lib/sql-like.ts:9-19`) — cosmetic today, a scan amplifier at scale.
- **Aggregations** (counts, averages) are backed by the indexes shown in 8.2 and are cheap at current sizes.
- **No N+1 in list rendering** was found for the main lists: engagement is batched with `IN (...)`, admin sessions are fetched per page, and collaborators are fetched in one query. The N+1 that does exist is the notification insert loop.

### 11.6 Capacity and growth

**REASONED INFERENCE** using the official Free-plan limits:

- `media_uploads` + diary covers can consume the 500 MB database. At the 1 MiB upload cap (~1.4 MB base64), roughly 350 maximum-size uploads would fill most of the database; average files are smaller, but the direction is clear. LLD-012.
- `notifications` grows as followers × articles; no retention exists. LLD-039.
- `search_queries`, `rate_limits`, `admin_audit_log`, sessions and OAuth rows have pruning paths (manual or cron); media does not.
- The 50 MB result cap can be hit by the unbounded diary export/print queries for a long-lived diary (LLD-022).

### 11.7 Measured vs theoretical

Only section 8.2 is measured (query plans). No production latency, rows-read or database-size measurement was possible. Every performance claim elsewhere is labelled as an inference.

---

## 12. Security review

### 12.1 What is implemented well (VERIFIED FACT)

- **Session tokens:** only `sha256(token)` is stored; the cookie carries `<sessionId>.<secret>`; comparison uses a constant-time helper (`auth.ts:177-188`, `security.ts:27-32`).
- **Creator MCP tokens:** same hash-only discipline; OAuth codes are hashed and burned in one guarded UPDATE; PKCE S256 required; redirect URIs exact-match (loopback port exception only); RFC 8707 audience check (`creator/oauth.ts`, `creator/consent.ts`).
- **Admin session:** HMAC-signed stateless cookie with expiry and nonce; configuration refuses to enable with short password/secret (`security.ts:100-116`).
- **CSRF:** every server action and cookie-authenticated route calls `assertSameOrigin` / `requestIsSameOrigin`.
- **SQL injection:** no injectable raw SQL was found in application code. Raw values go through Drizzle bindings (`sql`` templates, `likePattern`, `sql.join`); the only string-built SQL is in maintenance scripts (`pack-to-sql.mjs` escapes quotes; `archive-pdfs.mjs` sources values from D1). This is a code-level assessment, not a scanner result.
- **Password and OTP storage:** PBKDF2-SHA256 with per-row salt; OTP codes are hashed; raw IPs are never stored, only salted hashes.
- **Authorization in queries:** diary, calendar, sessions, articles, submissions and MCP tokens are filtered by owner in SQL (section 10).
- **Public API:** allowlist serializers; no user credentials or session fields.

### 12.2 Access control

**LLD-001 (P0).** `GET /api/media/[id]` is an unauthenticated object read for every row in `media_uploads`, including `purpose = 'submission'` files. The only check is a UUID regex. The response is cached publicly for a year and marked immutable. This is a broken-access-control defect (OWASP Top 10 A01 category): the application's own statements say submissions are private until approved (`creator-tools.ts` tool description and `get_setup_guide`), and the storage layer treats "PDFs always land in D1 ... so a private answer key never gets a public CDN URL" as a privacy measure (`media-storage.ts:270-276`) — but the D1 URL itself is public. Mitigating factor: IDs are random UUIDs, so exploitation requires the URL to leak (shared links, admin screens, logs, chat transcripts). That lowers likelihood, not impact. Fix: require a session and authorize `uploader_id = user.id` OR admin for non-public purposes; serve public purposes without auth; use `Cache-Control: private, no-store` for submission files.

**Ownership checks elsewhere** were verified in the SQL predicates, not just in UI hiding: `diary.ts:115, 214, 230`, `calendar-queries.ts:49, 97, 109`, `article-queries.ts:410, 721`, `reposts.ts:74`, `follows.ts:61`, `oauth.ts:661-675`.

### 12.3 Authentication and account identity

- **LLD-004 (P2, carried from the existing auth bug list):** `users_email_unique` is an exact-string unique index while Gmail equivalence (dots, `+tag`) is enforced only in application code. The existing `docs/security/auth-logic-bug-list.md` records this as AUTH-02/17. The app-side checks are extensive, but a canonical unique key (or `lower(email)` index after backfill) would make the guarantee structural instead of procedural.
- **Session rotation:** sessions are not rotated on privilege change or every request (`docs/security/auth-logic-bug-list.md`, AUTH-22). Password change revokes other sessions; reset/ban revoke all. P3 backlog.
- **Phone identity is unverified** by design (₹0 budget); documented in `docs/security/phone-verification.md`. Not a new finding.

### 12.4 Admin and audit

**LLD-002 (P2).** The admin surface uses one shared password. `admin_audit_log` has no actor column, so the ledger proves *what* happened but never *who* did it. For a single-operator project this may be an accepted trade-off; it should be an explicit decision (decision log DEC-005). A minimal fix is to name the operator in the admin session payload and store it in the audit row.

**LLD-003 (P2).** Audit coverage is partial. Only `admin-ops.ts` (user lifecycle, maintenance, Cloudflare), `admin-users.ts`, `admin-integrations.ts` and the diary-view page call `logAdminAction`. The following privileged mutations are **not** audited: article moderation/delete (`admin-articles.ts`), contribution approval/rejection (`admin.ts`), resource CRUD (`admin-resources.ts`), subject CRUD (`admin-subjects.ts`), exam CRUD (`admin-exams.ts`), syllabus/solved/solution CRUD (`admin-academic.ts`), report decisions and review moderation (`discussions.ts:367-428`, `admin.ts:248-275`), hero-slot and site-settings writes. The README-level claim that the ledger is append-only is true; the claim that it records privileged activity is not yet true.

**LLD-005 (P2).** `deleteSyllabusUnit` and `deletePaperSolution` delete by the child id from the form without checking it belongs to the parent id in the URL (`admin-academic.ts:195-205, 310-320`). Admin is trusted, but a tampered form can delete an unrelated unit/solution. Cheap to scope.

### 12.5 Data exposure and privacy

- `reviews.user_id` SET NULL keeps review text after account deletion (intended, with `name` snapshot).
- Diary content is never written to the audit row (only metadata); the admin diary view requires a reason and a successful audit write (`admin/users/[id]/page.tsx:127-143`).
- `/api/diary/cover` is owner-only and `no-store` (`api/diary/cover/route.ts:9-22`).
- Submission media is the one private-content exposure (LLD-001).
- IP hashes are salted with `RATE_LIMIT_SALT`; production throws if it is missing (`security.ts:195-205`).

### 12.6 Rate limiting and abuse

The D1-backed fixed-window limiter is atomic (upsert with `count = count + 1`) and shared across isolates. Read-only API limits fail open on database error by design (`api/response.ts:88-107`); write actions fail closed. Login has both IP+identifier and per-account buckets (`user-auth.ts:536-555`). The cleanup delete is fire-and-forget and can be cancelled (`security.ts:240-246`) — LLD-021.

### 12.7 Summary of security findings

| LLD | Severity | Security issue |
| --- | --- | --- |
| LLD-001 | **P0** | Unauthenticated/unauthorized media read of private submission files |
| LLD-002 | P2 | No actor attribution in admin audit |
| LLD-003 | P2 | Partial audit coverage of privileged mutations |
| LLD-004 | P2 | Email uniqueness is exact-string, Gmail canonicalization is app-only |
| LLD-005 | P2 | Admin deletes not scoped to the parent record |

---

## 13. Cloudflare infrastructure review

### 13.1 D1

- **Binding:** `DB` → database `blackstudy` (`b6ce57d3-…`), `migrations_dir: migrations` (`wrangler.jsonc:11-18`).
- **Connection pattern:** `getDb()` per request; no pooling or connection string; a missing binding throws rather than falling back (`src/db/index.ts:11-17`).
- **Migrations:** manual (`wrangler d1 migrations apply`), not part of deploy. Local state in `.wrangler/state/v3/d1`.
- **Backups:** Time Travel is automatic (7 days on Free); no scheduled export exists. `docs/deployment.md:181` still has "Set up D1 backups" unchecked.
- **Production vs development:** same schema migrations; local is seeded, production intentionally not. Production schema state UNKNOWN (LLD-033).
- **Read replication:** not enabled/used; all reads hit the primary.

### 13.2 R2

**VERIFIED FACT.** R2 is **not bound** to the Worker. It appears only in the ops console as a read-only inventory of the account's buckets (`cloudflare-api.ts:47-91`, rendered under `/admin/ops`). There is no `r2_buckets` entry in `wrangler.jsonc`, no R2 upload/read code, and no object-deletion lifecycle to audit.

**Database ↔ R2 consistency:** not applicable today. It becomes applicable if the LLD-012 recommendation is accepted. The existing GitHub/jsDelivr archive is the closest analogue, and it already demonstrates the right pattern: verify the round-trip hash before clearing the D1 blob (`archive-pdfs.mjs:229-258`). Its URL continuity assumption is broken by LLD-013.

### 13.3 Workers, Pages and configuration

- Worker `blackstudy` runs the OpenNext bundle with `nodejs_compat`, an `ASSETS` binding and `WORKER_SELF_REFERENCE` service binding; observability enabled (`wrangler.jsonc`).
- Pages project `blackstudy` proxies to the Worker and forwards the public host header; the deploy workflow publishes the Worker first, then the proxy (`deploy.yml:40-56`).
- Public vars include the site URL, account id, Pages project, video download URL, Turnstile site key, and an Analytics Engine dataset. Secrets (admin password/secret, rate-limit salt, Turnstile secret, email/API keys) are Worker secrets, not in the repo.
- **Analytics Engine** (`BlackStudy` dataset) is written by `src/proxy.ts` for HTML navigations only and read by `/admin/ops` through the SQL API. It is separate from D1 and not part of this relational audit.

### 13.3.1 Cron architecture

A separate Worker `blackstudy-cron-scheduler` has two cron triggers (`*/5 * * * *` and Sunday 03:00 UTC) and POSTs to `/api/internal/cron` with `CRON_SECRET` (`workers/cron-scheduler/wrangler.toml`, `worker.mjs`). The webhook authenticates with a constant-time bearer comparison (`api/internal/cron/route.ts:25-41`). Because the whole cron job is one Worker invocation, the 50-query Free-plan limit applies to everything it does (publish loop + link checks + IndexNow + self-audit + prune) — see LLD-017.

### 13.4 Error handling, backup and recovery

- Missing D1 binding is a hard error (good).
- Many non-critical writes swallow errors (`.catch(() => undefined)`); this keeps pages up but can hide data loss (notifications, audit, media-orphans). The audit recommends surfacing counts where correctness matters.
- Recovery: Time Travel restore is in-place and destructive; it returns a bookmark that can undo the restore (official docs). No long-term export exists, so anything older than 7 days is unrecoverable on the Free plan (LLD-034).

---

## 14. Technical debt

| Area | Debt | Findings |
| --- | --- | --- |
| Schema source of truth | Drizzle schema, SQL migrations and metadata journal disagree; hand-written vs generated styles mix | LLD-032, LLD-037 |
| Deployment | Migrations not gated by CI; 5 untracked; production state unknown | LLD-033 |
| Transactions | No `db.batch` despite D1's atomic batch support; compensating writes only | LLD-008, LLD-009, LLD-010 |
| Storage | Binary blobs in the OLTP database; no garbage collection; public serving of private files | LLD-001, LLD-012, LLD-014, LLD-013 |
| Query budget | High per-request fan-out and unbounded write loops against a 50-query Free limit | LLD-015, LLD-016, LLD-017 |
| Indexes | Hot sorts unindexed; one index on the wrong column; several redundant indexes | LLD-018, LLD-020 |
| Search | Leading-wildcard LIKE; no FTS index | LLD-019 |
| Denormalization | `indexable`/`indexing_status`, `resources.semester`, `paper_solutions.subject_id`, `calendar_item_checks.user_id` | LLD-023, LLD-024, LLD-028, LLD-029 |
| Soft links | No FKs on media/unit/resource pointers | LLD-025 |
| Constraints | Only 2 CHECK constraints for dozens of enum-like columns | LLD-026 |
| Retention | Media, notifications, OAuth rows, IndexNow rows lack pruning | LLD-014, LLD-039 |
| Observability/audit | Partial audit; no actor; fire-and-forget writes | LLD-002, LLD-003, LLD-021 |
| Identity | Gmail canonical key missing at DB level; mixed-case username lookups | LLD-004, LLD-006 |
| Dead/duplicated state | `view_count` never written; role/position inconsistencies | LLD-031, LLD-030 |
| Backups | No export automation beyond 7-day Time Travel | LLD-034 |

---

## 15. Identified risks

| Risk | Likelihood | Impact | Evidence | Mitigation |
| --- | --- | --- | --- | --- |
| Private submission files leak via media URL | Medium (UUID must leak) | High (answer keys, personal docs) | LLD-001 | Add authorization + private caching |
| D1 reaches the 500 MB Free cap and all writes fail | Medium over time | Critical (total outage) | LLD-012 | Move blobs to R2/CDN; retain and archive; monitor size |
| A migration is applied out of order or regenerated wrongly | High (journal stale, 5 untracked) | High (schema corruption / data loss) | LLD-032, LLD-033 | Re-baseline journal; CI migration gate; backup before migrate |
| Free-plan 50-query limit hit on a page or cron | Medium at growth | High (500 errors, missed publishes) | LLD-015, LLD-016, LLD-017 | Batch queries, consolidate, measure per route |
| Partial write leaves inconsistent state | Medium | Medium/High | LLD-008, LLD-009, LLD-010 | `db.batch` atomic sections |
| Approved paper link 404s after PDF archive | High once archive runs | Medium | LLD-013 | Redirect for PDF MIME types; update resource URL |
| Gmail duplicate accounts / wrong-account login | Low now (app-mitigated) | High | LLD-004 | Canonical unique key after backfill |
| Admin action cannot be attributed | Certain | Medium | LLD-002 | Named operator in session + audit |
| Database loss beyond 7 days | Low/Medium | Critical | LLD-034 | Scheduled exports |
| Search degrades as catalog grows | Medium | Medium | LLD-019 | FTS5 trigram when measured |







