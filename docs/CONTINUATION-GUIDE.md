# BlackStudy Continuation & Maintenance Guide

*Updated: 6 December 2026 · Branch base: `review/search-ai-infrastructure`*

This handbook is written so any future developer or AI coding agent can continue extending **BlackStudy** cleanly without breaking SEO, academic verification integrity, security boundaries, or Cloudflare Workers compatibility.

---

## 1. Architecture at a Glance

| Layer | Implementation | Key Files |
|---|---|---|
| Framework & Runtime | Next.js 16 (App Router) + React 19 + `@opennextjs/cloudflare` | `next.config.ts`, `wrangler.jsonc`, `open-next.config.ts` |
| Database | Cloudflare D1 (SQLite) + Drizzle ORM (`0000`–`0013`) | `src/db/schema.ts`, `migrations/` |
| Public Academic Catalog | Subjects, syllabus sessions/units, notes/papers/videos/books, solved questions, paper solutions | `src/db/queries.ts`, `src/db/catalog-queries.ts`, `src/lib/courses.ts` |
| Community & Profiles | Authors (`/u/[username]`), Markdown/Tiptap articles, threaded replies, reviews, zero-PII serialization | `src/db/article-queries.ts`, `src/db/discussion-queries.ts`, `src/lib/api/serialize.ts` |
| Technical SEO & Entities | Robots policy split, dynamic sitemap, dynamic `/api/og` PNG cards, JSON-LD (`Course`, `VideoObject`, `LearningResource`, `Article`, `ProfilePage`), breadcrumbs, `hreflang` | `src/app/robots.ts`, `src/app/sitemap.ts`, `src/app/api/og/route.tsx`, `src/lib/seo/*`, `src/lib/entity-graph.ts` |
| Agent & Feed Endpoints | REST `/api/v1/*`, OpenAPI 3.1 (`/openapi.json`), Streamable HTTP MCP (`POST /mcp`, 15 read-only tools), `/llms.txt`, `/feed.xml`, `/atom.xml`, Markdown (`.md` / `/index.md`) | `src/app/api/v1/**`, `src/app/mcp/route.ts`, `src/app/atom.xml/route.ts`, `src/lib/agent-content.ts` |
| Search, Quality & Monitoring | Synonym-aware weighted search, privacy-safe `search_queries` telemetry, duplicate detector, 7-point quality gate, IndexNow outbox, crawler CIDR/self-audit, Cron Worker | `src/lib/search-intelligence.ts`, `src/lib/search-telemetry.ts`, `src/lib/duplicate-detection.ts`, `src/lib/content-quality.ts`, `src/lib/crawler-verification.ts`, `src/app/api/internal/cron/route.ts` |

---

## 2. How to Safely Add New Content & Features

### A. Add a New Course / Programme (Not Hardcoded to BCA)
1. **No code edits required**: Add one or more subjects in `/admin/subjects/new` with `programme = "BBA"` (or any programme name), `university`, `semester`, `academicYear`, `syllabusUrl`, and set `indexingStatus = "indexable"` once at least one valid study resource is published.
2. BlackStudy derives `/courses`, `/courses/[programme]`, `/library` filter options, `/api/v1/programmes`, homepage course switcher & cards (`buildAvailableCourses` in `src/lib/courses.ts`), review pool (`listHomeReviewPool` in `src/db/queries.ts`), and `POST /mcp` automatically from live D1 `subjects` rows.
3. Curated CBSE board hubs (`class-12-cbse` and `class-10-cbse`) live in `src/lib/cbse-routes.ts` and `src/data/cbse-class-*.ts`; `/courses/[programme]` merges D1 records seamlessly for `class-10-cbse`.

### B. Manage Academic Session Versioning & Syllabus Units
1. Open `/admin/subjects/[id]`.
2. Scroll to **Syllabus units** -> enter `academicYear` (e.g. `2026-27`), `unitNumber`, `title`, comma-separated `topics`, `effectiveFrom`, `effectiveUntil`, and `changesFromPrevious`.
3. Link resources cleanly to a syllabus unit in `/admin/resources/[id]` (`Syllabus unit` dropdown) so students clicking a unit on `/subjects/[slug]` filter both materials and solved questions.

### C. Add Solved Questions & Pair Previous-Year Papers with Solutions
1. **Solved Questions**: Add unit-mapped 2 / 5 / 10-mark Q&A pairs on `/admin/subjects/[id]`. Answers accept clean Markdown and render in SSR HTML via accessible `<details>` elements (and export cleanly through `GET /api/v1/questions`, `/subjects/[slug].md`, and MCP `get_solved_questions`).
2. **Paper-Solution Mapping**: On any paper in `/admin/resources/[id]`, attach official marking schemes, worked PDFs, video walkthroughs, or notes under **Paper-Solution Mapping**. They surface on `/subjects/[slug]`, `/library/[slug]`, `/api/v1/papers`, and MCP `get_paper_solutions`.

### D. Privacy Rules for Public Profiles & APIs (Zero PII)
- Public profiles (`/u/[username]`, `GET /api/v1/profiles/[username]`, MCP `get_profile`) expose: `name`, `username`, DP (`avatarUrl`), `bio`, `location`, `website`, `socialLinks`, `articles`, `repostedArticles`, approved public `comments`, and approved `reviews`.
- **Never select or serialize**: `email`, `phone`, `passwordHash`, `googleId`, `ipHash`, `userSessions`, or `notifyEmail` on any public query or serializer.

---

## 3. Database & Schema Update Workflow

1. Schema source of truth: `src/db/schema.ts`.
2. Add numbered SQL migrations under `migrations/0014_<slug>.sql` and keep `migrations/meta/_journal.json` in sync.
   - Note: `migrations/meta/` historically lacked snapshots `0006`–`0011`; verify snapshot state or write additive SQL migrations verified with `wrangler d1 migrations apply blackstudy --local`.
3. Always run migrations **local first**, then remote:
   ```bash
   bunx wrangler d1 migrations apply blackstudy --local
   bunx wrangler d1 execute blackstudy --local --file seed/academic-intelligence-seed.sql
   ```
   For production D1 (only when ready to release schema updates):
   ```bash
   bunx wrangler d1 migrations apply blackstudy --remote
   ```
4. SQLite/D1 Limits:
   - Keep `LIKE` terms truncated via `likePattern()` (`<= 48` UTF-8 bytes, D1 pattern cap is 50 bytes).
   - Keep `inArray(...)` chunked (`<= 90` parameters, D1 max bound parameters is 100).

---

## 4. Cloudflare & Production Environment Checklist

Set these environment variables / Wrangler secrets cleanly before deploying:
- `NEXT_PUBLIC_SITE_URL`: `"https://blackstudy.pages.dev"` (or custom production domain).
- `AI_TRAINING_CRAWLERS`: leave unset (training crawlers `GPTBot`, `ClaudeBot`, `Google-Extended`, `CCBot`, etc. stay disallowed while search/user bots stay allowed). Only set `"allow"` after recording policy update in `docs/CONTENT-POLICY.md`.
- `INDEXNOW_KEY`: 32–128 char `[a-zA-Z0-9-]` secret powering `/indexnow-key.txt` & `/admin/seo` IndexNow flush.
- `CRON_SECRET`: strong random secret required as Bearer token for `POST /api/internal/cron`.
- `GOOGLE_SITE_VERIFICATION` & `BING_SITE_VERIFICATION` (optional): emits verification meta tags automatically in `src/app/layout.tsx`.
- **Scheduled Weekly Maintenance Worker**:
  Deploy `workers/cron-scheduler/` with `CRON_SECRET` set via `wrangler secret put CRON_SECRET -c workers/cron-scheduler/wrangler.toml`, or point an external scheduler weekly (Sunday 03:00 UTC) at `POST https://blackstudy.pages.dev/api/internal/cron`.

---

## 5. Verification Commands (Must Pass Before Merging)

Run lightweight static and bundle verification locally:

```bash
bun run lint
bun run typecheck
bun run security:scan
bun run security:audit
bun run build
bunx opennextjs-cloudflare build
```

> [!IMPORTANT]
> **E2E Policy (GitHub Actions Only):** Do NOT run `bun run test:e2e` / Playwright locally on this workstation unless explicitly requested by the user. Full Playwright browser verification runs on **GitHub Actions** (`.github/workflows/ci.yml` -> `e2e` job on `ubuntu-latest`) via pull requests or `workflow_dispatch` (`gh workflow run ci.yml --ref <branch>`).

See also:
- Search Console & WAF Runbook: `docs/operations/search-monitoring.md`
- AI Citation Benchmark: `docs/operations/ai-citation-benchmark.md`
- Search & AI Plan: `docs/plans/2026-12-search-ai-infrastructure.md`
