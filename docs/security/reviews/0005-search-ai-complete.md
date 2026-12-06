# Security Review 0005 — Search, Academic Intelligence & Discovery Complete

Date: `2026-12-06`
Branch: `review/search-ai-infrastructure`
Status: Pending verification pass

---

## 1. Scope Reviewed

- Migration `0013_academic_intelligence_and_monitoring.sql` (`subjects.indexing_status`, `syllabus_units` session dates & diffs, `resources.syllabus_unit_id`/`source_institution`/`copyright_status`, `solved_questions`, `paper_solutions`, `crawler_daily_stats`).
- Public profile comment/review exposure across `/u/[username]`, `GET /api/v1/profiles/[username]`, `GET /api/v1/articles/[slug]`, `GET /api/v1/resources/[slug]`, and MCP `get_profile`.
- New endpoints: `GET /api/og`, `GET /api/v1/papers`, `GET /api/v1/questions`, `GET /atom.xml`, `GET /subjects/[slug]/index.md`, `GET /library/[slug]/index.md`, `.md` rewrites, and `POST /api/internal/cron`.
- Admin actions (`createSyllabusUnit`, `createSolvedQuestion`, `createPaperSolution`, `runCrawlerSelfAuditAction`, `pruneTelemetryAction`) and duplicate/quality helpers.

## 2. Security Verification Controls

1. **Zero-PII Enforcement on Public Endpoints**:
   - `getPublicProfileByUsername` (`src/db/article-queries.ts`), `publicProfile` (`src/lib/api/serialize.ts`), `/api/v1/articles/[slug]`, `/api/v1/resources/[slug]`, and MCP `get_profile` explicitly project only public fields (`name`, `username`, `avatarUrl`, `bio`, `location`, `website`, `socialLinks`, approved `comments` body/target, approved `reviews` rating/course/body).
   - `email`, `phone`, `passwordHash`, `googleId`, `ipHash`, `userSessions`, and `notifyEmail` are never queried or serialized.
2. **CORS Policy Justification (`wildcard-cors` exception in read-only `/api/v1/*` + `/mcp` + `/openapi.json`)**:
   - `src/lib/api/response.ts`, `src/app/mcp/route.ts`, `src/app/openapi.json/route.ts`, and `src/app/api/v1/skills/[slug]/route.ts` use `Access-Control-Allow-Origin: *` strictly on unauthenticated, read-only (`GET` / `OPTIONS` / stateless read-only `POST /mcp`) public catalog endpoints with zero credentials or cookies (`Access-Control-Allow-Credentials` is never sent). Authenticated app actions (`/api/internal/*`, `/admin/**`, `/api/articles`, `/api/profile`) stay same-origin only via `assertSameOrigin()`.
3. **Cron Webhook Fail-Closed Auth**:
   - `POST /api/internal/cron` validates `Authorization: Bearer <token>` against `process.env.CRON_SECRET` via `crypto.timingSafeEqual`. When `CRON_SECRET` is unset it returns `503` (fail closed), and mismatched tokens return `401`.
4. **No Raw HTML Injection (`JsonLd`)**:
   - `src/components/seo/json-ld.tsx` renders `<script type="application/ld+json">{payload}</script>` without `dangerouslySetInnerHTML`, escaping `<` as `\u003c`.
5. **Dynamic OG Card Clamping (`/api/og`)**:
   - Clamps string lengths (`title <= 110`, `subtitle <= 160`, `eyebrow <= 40`, `code <= 24`), strips control whitespace, sets immutable/public cache headers, and performs zero remote font/image fetches.
6. **Admin SSRF & CSRF Integrity**:
   - `admin-academic.ts` and `admin-seo.ts` call `assertSameOrigin()` + `getAdminSession()` on every write action; external link checks continue using `safeLinkHost()` + redirect caps.
7. **Privacy-Safe Search Telemetry**:
   - `logSearchQuery()` truncates to 80 chars, redacts email-like & 8+ digit substrings, stores zero IP/user/session identifiers, and prunes rows older than 90 days.
