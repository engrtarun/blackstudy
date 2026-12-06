# Search discovery and AI infrastructure — working plan

**Opened:** 2026-12-06
**Last updated:** 2026-12-06
**Status:** implementation complete; lint, typecheck, build and the full e2e suite
are recorded in docs/HANDOFF-2026-12-06.md (2026-12-06).

This plan tracks the 40-item roadmap that took BlackStudy from "a BCA site with
pages" to a catalogue every crawler and AI agent can discover, read and cite
without exposing a single student's account data. It is deliberately written to
be resumed in a later session: every phase names the files that implement it and
the checks that verify it.

Read this together with:

- `docs/audit/search-discovery-audit.md` — what existed before, what changed, and
  why the crawler/API/provenance rules are what they are.
- `TODO.md` — the live checklist. This document explains the shape; TODO is the
  gate.

---

## 1. Goal

1. Every real page has a stable canonical URL, appears in the sitemap once, and
   is crawlable by search engines.
2. Search crawlers and model-training crawlers are separate decisions. Training
   is opt-in through one environment variable.
3. Any programme in the database becomes a first-class course directory without a
   code change. BCA is no longer special.
4. Machines can read the catalogue without scraping HTML: JSON API, OpenAPI 3.1,
   RSS, `llms.txt`, Markdown articles and an MCP server.
5. Structured data describes the page that actually exists. No invented
   university, accreditation, review or citation.
6. Source provenance is explicit: a working link is not the same as a verified
   document, and an unknown publisher stays unknown.
7. Personal account data (email, phone, password hash, sessions, notification
   settings) is never part of a public response.

## 2. Non-goals (v1)

- No public write API. Writes stay behind signed-in server actions.
- No API keys or OAuth for the public read API.
- No session state in MCP. The endpoint is a stateless read-only tool server.
- No automatic web crawling or scraping by the site itself.
- No invented course, university, paper, review or exam date. Empty is allowed;
  guessing is not.
- No redesign. The black × ivory × acid-lime system stays.

## 3. Constraints

- Next.js 16 App Router, React 19, Cloudflare Workers via OpenNext, D1,
  Drizzle, Tailwind 4, Bun, Playwright.
- D1 limits matter: 50-byte `LIKE` patterns, bounded parameters per statement.
  Search terms go through `src/lib/sql-like.ts`.
- The repo is dirty by design while the auth/articles profile work lands. Never
  `git add -A`.
- `TODO.md` gates `lint`, `typecheck`, `build` and `test:e2e` until the user asks
  for them.

## 4. Phases

### Phase 0 — Audit (done)

Audited `robots.ts`, `sitemap.ts`, root metadata, `(site)/layout.tsx`, the
subject/library/article/profile pages, `src/db/schema.ts`, `src/db/queries.ts`,
the CBSE registry and the existing auth/articles surfaces.

Findings that shaped the plan:

- `sitemap.ts` listed static pages, subjects and resources, but not the seven
  CBSE pages, courses, articles or profiles.
- `robots.ts` used one wildcard group. Training crawlers were not separated.
- Canonicals existed on some pages; filter/sort URLs had no explicit rule.
- Structured data existed only on article and profile pages.
- There was no public API, OpenAPI, RSS, `llms.txt`, MCP or IndexNow.
- `subjects` could not say "this page is not ready to index" and resources had no
  provenance, verification or link status.
- The course picker was hardcoded to BCA + CBSE.

### Phase 1 — Technical discoverability (implemented)

Files:

- `src/lib/seo/site.ts` — origin, crawler registry, private paths, static route
  registry, agent endpoints.
- `src/lib/seo/metadata.ts` — one metadata shape; filter/pagination rules.
- `src/app/robots.ts` — separate search and training groups.
- `src/app/sitemap.ts` — static + courses + CBSE + subjects + resources +
  articles + profiles; skips broken/archived resources.
- `src/lib/cbse-routes.ts` — the seven curated CBSE pages as one registry.
- `src/lib/courses.ts` — `programmeSlug()` and the curated CBSE identity.

Rules:

| URL | Index | Follow | Canonical |
| --- | --- | --- | --- |
| Static pages | yes | yes | self |
| Course directories | yes | yes | self |
| Subject detail | yes unless `subjects.indexable = false` | yes | self |
| Resource detail | excluded from sitemap when verification is `broken`/`archived` | yes | self |
| Library/news list, page 1 | yes | yes | `basePath` |
| Library/news list, page N > 1 | yes | yes | `basePath?page=N` |
| Any filtered/sorted list | no (`noindex`) | yes (`follow`) | `basePath` or page URL |
| Admin, dashboard, write, login, signup | no | no | — |
| API, MCP, feeds | no (robots `/api/`) | n/a | n/a |

`libraryMetadata()` in `src/lib/seo/metadata.ts` implements the filter rule; the
five library-family route files pass their own base path.

### Phase 2 — Public read-only API v1 (implemented)

Shared contract:

- `src/lib/api/response.ts` — `{ data, meta? }` / `{ error: { code, message } }`,
  CORS, cache headers, D1-backed fixed-window rate limit (fails open on read),
  parameter parsing.
- `src/lib/api/serialize.ts` — allowlist serializers. These are the privacy
  boundary: routes never return a raw row.

Endpoints:

| Path | Purpose |
| --- | --- |
| `/api/v1` | index of endpoints and entry points |
| `/api/v1/programmes` | DB programmes + curated CBSE |
| `/api/v1/universities` | universities/boards with counts |
| `/api/v1/subjects` | filter by programme, university, semester, query |
| `/api/v1/subjects/{slug}` | subject + resources + syllabus units |
| `/api/v1/resources` | filters: kind, semester, subject, programme, university, academicYear, q, sort |
| `/api/v1/resources/{slug}` | resource + provenance |
| `/api/v1/articles` | published articles, q/subject/author/sort |
| `/api/v1/articles/{slug}` | article including Markdown body |
| `/api/v1/profiles/{username}` | public bio/links/articles only |
| `/api/v1/exams` | exam sessions from `src/data/exams.ts` |
| `/api/v1/search` | grouped 5-per-kind search |

Decisions:

- Read-only and CORS-open. A student should be able to call it from a notebook
  without a proxy.
- 120 requests/minute/IP for listings, 60 for search; 429 carries
  `retryAfterSeconds` and `Retry-After`.
- Cache headers: listings 60s browser / 300s shared; search 30/60; index and
  slow-changing directories 300/900.
- `pageSize` is capped at 100.
- Error codes are stable strings (`not_found`, `invalid_query`, `rate_limited`,
  `invalid_username`), not HTTP-status prose.

### Phase 3 — OpenAPI, documentation and machine-readable feeds (implemented)

- `src/lib/openapi.ts` + `src/app/openapi.json/route.ts` — OpenAPI 3.1.0,
  hand-written because the surface is small; every API path plus `/openapi.json`,
  `/llms.txt`, `/feed.xml` is described. Schemas cover Subject, Resource,
  Article, Programme, University, Profile, ExamSession and Error.
- `src/app/(site)/api-docs/page.tsx` — human-readable endpoint list, example
  request, MCP note, privacy statement.
- `src/app/llms.txt/route.ts` + `src/lib/agent-content.ts` — site index for
  agents: courses, CBSE subjects, DB subjects, article Markdown links, API/MCP
  instructions.
- `src/app/feed.xml/route.ts` — RSS 2.0, 50 newest published articles, summary
  only, canonical link, author name and tags.
- `src/app/(site)/articles/[slug]/index.md/route.ts` — article Markdown with YAML front
  matter (title, description, URLs, author, dates, tags).
- `src/app/indexnow-key.txt/route.ts` + `src/lib/indexnow.ts` — IndexNow key
  proof and D1 outbox.

IndexNow flow:

1. Publish/update/delete queues absolute URLs in `indexnow_queue`.
2. `/admin/seo` flushes one batch to `https://api.indexnow.org/indexnow` with
   `host`, `key`, `keyLocation`, `urlList`.
3. 200/202 → `sent`; 429/5xx → stay `queued`; other 4xx → `failed` with the
   response body; network error → attempts +1, queue unchanged.
4. Host-mismatched rows fail with an explicit reason instead of being marked
   sent.

### Phase 4 — Structured data (implemented)

- Site-level `WebSite` + `Organization` graph lives only in
  `src/app/(site)/layout.tsx`. Course pages must not repeat it.
- Builders in `src/lib/seo/json-ld.ts`: `WebPage`, `CollectionPage` + `ItemList`,
  `BreadcrumbList`, `LearningResource`, `curatedSubjectJsonLd`.
- Rendered by `src/components/seo/json-ld.tsx` (safe `<script type="application/ld+json">`).
- Applied to: home, courses index, each course page, subjects index/detail,
  resource detail, exams, the seven CBSE layouts, articles and profiles.
- Article/profile inline markup was extended, not duplicated.

### Phase 5 — MCP server (implemented)

`src/app/mcp/route.ts` is a dual-era, stateless Streamable HTTP JSON-RPC 2.0
endpoint:

- Modern (2026-07-28): mandatory `server/discover`, per-request `_meta`
  (`protocolVersion` + `clientCapabilities`), `MCP-Protocol-Version`,
  `Mcp-Method`, `Mcp-Name` for `tools/call`, `resultType: "complete"`,
  `ttlMs`/`cacheScope` on discover and tools/list.
- Legacy: `initialize` and `ping` still work so existing clients are not broken.
- Errors: `-32020` header mismatch, `-32022` unsupported version, unknown method
  returns HTTP 404 for modern clients and HTTP 200 JSON-RPC error for legacy.
- Origin validation rejects non-http(s) origins; CORS is open; rate limit 60/min.
- 12 read-only tools: `search_catalog`, `list_programmes`, `list_universities`,
  `list_subjects`, `get_subject`, `get_syllabus`, `get_question_papers`,
  `get_resource`, `list_articles`, `get_article`, `get_exam_schedule`,
  `get_site_index`.
- No sessions, no writes, no admin tools.

### Phase 6 — Data model (implemented)

`src/db/schema.ts` + `migrations/0012_search_ai_infrastructure.sql`:

- `subjects`: `syllabus_url`, `academic_year`, `indexable` (default 1),
  `updated_at` (default `""` for old rows), university/updated indexes.
- `resources`: `source_publisher`, `source_author`, `licence`,
  `verification_status`, `last_verified_at`, `next_review_at`, `link_status`,
  `link_checked_at`, plus university/verification/review indexes.
- New `syllabus_units` (unique subject + academic year + unit number).
- New `indexnow_queue` (partial unique index: one queued row per URL).
- New `search_queries` (analytics for on-site search; not written yet).

Resource provenance and verification are separate fields on purpose:

- `verificationStatus` answers "is this the right document?".
- `linkStatus` answers "does the URL resolve?".
- A 200 from a URL never upgrades `verificationStatus` by itself.

### Phase 7 — Admin and operations (implemented)

- `/admin/seo` (`src/db/seo-queries.ts`): published resources, missing publisher
  or licence, unknown links, due link checks, needs-review, due-for-review,
  subject/syllabus gaps, article metadata gaps, IndexNow queue state and recent
  attempts.
- `src/lib/actions/admin-seo.ts`: same-origin + admin guard, key check, flush,
  link audit, revalidate.
- `src/lib/link-audit.ts`: SSRF guards, redirect validation, 404/410-only
  `unavailable` rule, 7-day due window (manual trigger).
- Admin subject/resource forms carry the new fields; shared
  `src/components/admin/provenance-fields.tsx` explains "unknown stays empty".

## 5. Key decisions and why

1. **Programmes are derived, not enumerated.** `listProgrammeSummaries()` groups
   by `subjects.programme`, so adding a BBA subject creates `/courses/bba` on the
   next request. CBSE is the one curated exception because those pages are not D1
   rows yet.
2. **Search and training crawlers are separate.** `SEARCH_CRAWLERS` is always
   allowed; `AI_TRAINING_CRAWLERS` is disallowed unless
   `AI_TRAINING_CRAWLERS=allow`. A licensing decision must be recorded in
   `docs/CONTENT-POLICY.md` before flipping it.
3. **Filtered URLs are noindex but followable.** They are useful to readers and
   pass link equity; indexing every combination would bloat the index.
4. **The API returns an allowlist.** `serialize.ts` copies documented fields; new
   database columns never leak by default.
5. **MCP is dual-era.** The 2026-07-28 spec is strict, but breaking every legacy
   client on day one would be hostile. Modern behaviour is opt-in through
   `_meta`, and both eras share the same tools.
6. **IndexNow is an outbox.** Publishing never waits for a search engine. The
   queue is observable and retryable from `/admin/seo`.
7. **Provenance is separate from link health.** This is the difference between
   "the PDF downloads" and "the PDF is the 2024 OS paper from the right board".
8. **Empty is honest.** Optional provenance fields stay null; no placeholder
   publisher, year, licence or university.

## 6. Verification plan

Order (do not skip):

1. `bun run typecheck`
2. `bun run lint`
3. `bun run build`
4. `bun run test:e2e`

New specs to add/run:

- `tests/e2e/seo.spec.ts` — robots groups, sitemap coverage, JSON-LD presence,
  canonical on plain list, noindex on filtered list, non-indexable subject.
- `tests/e2e/api.spec.ts` — envelope shape, pagination, 404/400 errors, privacy
  shape (no email/phone/password keys), OpenAPI paths, MCP discover/legacy
  initialize/tools/list/header validation.

Manual checks after build:

- `curl /mcp` with a modern `tools/list` request including all three headers.
- `curl /mcp` with a legacy `initialize`.
- `/admin/seo` with a queued URL and `INDEXNOW_KEY` set (staging only).
- `/admin/seo` "Check due links" against one known 404 and one bot-walled URL:
  the 404 becomes `unavailable`; the bot wall stays inconclusive.
- A filtered `/library?q=DBMS` response carries `noindex, follow`.
- A `verificationStatus = broken` resource is absent from `sitemap.xml`.

### Evidence (2026-12-06)

| Check | Result |
| --- | --- |
| `bun run lint` | 0 errors, 5 pre-existing warnings |
| `bun run typecheck` | exit 0 |
| `bun run build` | pass; `/courses`, `/api/v1/*`, `/mcp`, `/openapi.json`, `/llms.txt` and `/feed.xml` are in the route list |
| `smoke.spec.ts` | 14/14 |
| `seo.spec.ts` / `api.spec.ts` | pass in the full 66/66 run |
| `articles-auth.spec.ts` | both viewports pass alone and in the full suite |
| full suite | **66/66 passed (4.3m)** on 2026-12-06 |

## 7. Remaining work

### Must do before shipping

- [x] Run `lint`, `typecheck` and `build`; all pass on 2026-12-06.
- [ ] Run the full e2e suite; the result is recorded in docs/HANDOFF-2026-12-06.md.
- [ ] Run and pass the two added e2e specs (`seo.spec.ts`, `api.spec.ts`).
- [x] Reconcile `TODO.md` checkboxes with reality (built vs verified is now
      explicit).

### Known gaps

- **Migration snapshot chain:** `migrations/meta/` is missing snapshots 0006–0011
  while `_journal.json` lists them. `drizzle-kit generate` works today because
  0012 is the latest snapshot, but the next schema change should first rebuild
  the chain (or squash to a clean baseline).
- **Broken-link audit:** implemented as a manual `/admin/seo` action
  (`src/lib/link-audit.ts`). It checks up to six due URLs per run, one per host,
  follows at most four redirects, and re-validates every redirect target. Only
  404/410 marks a link `unavailable`; 401/403/429, 5xx, timeouts and network
  errors leave the previous status and record the check date. URLs with
  credentials, non-80/443 ports, single-label hosts, private IPv4/IPv6 ranges or
  blocked suffixes are never fetched. Scheduling it weekly is still manual:
  add a cron trigger or an external scheduler before relying on it.
- **`search_queries`:** the table exists but v1 writes nothing. Decision: no
  on-site search logging until a privacy review approves an anonymised shape
  (truncated query, no IP, no user id, short retention). Until then the table
  stays empty; do not add writes "just for analytics".
- **Resource delete events:** resources and subjects now queue a `deleted`
  IndexNow event on delete; article deletes already did. Verify in staging.
- **Sitemap duplicates:** if a database subject is later created with programme
  `Class 12 · CBSE`, the curated block and the DB block are now deduplicated at
  every merge site (sitemap, `/courses`, API, MCP, llms.txt) by filtering the
  curated slug out of the DB list. Keep that filter if you add another curated
  programme.
- **CBSE library link:** curated CBSE has no D1 resources; API links point at
  `/library?q=CBSE`. If real CBSE resources are seeded, change this to a
  programme/university filter.
- **`profiles` API scope:** it returns published and reposted articles; if the
  product adds follower lists or bookmarks, they must not be added here without
  a privacy review.

### Phase 2–4 Shipped Follow-Ups (2026-12-06)

All formerly deferred V2 capabilities are now implemented in code (`docs/CONTINUATION-GUIDE.md`):
- Dynamic per-page PNG Open Graph card generator at `GET /api/og` (`next/og`, wired into `pageMetadata`).
- Curated Class 10 CBSE course parity (`/courses/class-10-cbse`), dynamic homepage multi-course switching/cards/reviews (`src/lib/courses.ts`), dynamic library semester/year/unit filters.
- Subject hub academic architecture (`0013`): syllabus session versioning (`effectiveFrom`/`effectiveUntil`/`changesFromPrevious`), unit filters, solved question library (`2/5/10` marks), paper-solution links (`paper_solutions`), community guides, `<SourceCitation />`, and prev/next navigation.
- Public creator profiles (`/u/[username]`, `/api/v1/profiles/[username]`, MCP `get_profile`) exposing avatar DP, bio, articles, and approved public comments/reviews with zero PII.
- Expanded API (`/api/v1/papers`, `/api/v1/questions`, cursor pagination), `/atom.xml`, Markdown `.md` rewrites, 15 MCP tools (`POST /mcp`), hybrid synonym/relevance search (`search-intelligence.ts`), privacy-safe `search_queries` analytics (`search-telemetry.ts`), duplicate detection, 7-point content quality gate, crawler CIDR verification + self-audit (`crawler-verification.ts`), scheduled cron webhook (`/api/internal/cron`), and monitoring docs (`docs/operations/*`).
- Public writes & API OAuth remain deliberately out of scope.

## 8. File map

```
src/lib/seo/site.ts              origin, crawler registry, static routes
src/lib/seo/metadata.ts          page + library metadata, canonical rules
src/lib/seo/json-ld.ts           structured-data builders
src/lib/link-audit.ts            SSRF-safe external link checker
src/components/seo/json-ld.tsx   safe JSON-LD script renderer
src/lib/cbse-routes.ts           curated CBSE registry
src/lib/courses.ts               programme slug + curated CBSE identity
src/app/robots.ts                search vs training groups
src/app/sitemap.ts               full public URL list
src/lib/api/response.ts          API envelope, CORS, rate limit, params
src/lib/api/serialize.ts         privacy allowlist shapes
src/lib/openapi.ts               OpenAPI 3.1 document
src/lib/indexnow.ts              outbox + flush
src/lib/agent-content.ts         llms.txt + article Markdown
src/lib/sql-like.ts              D1-safe LIKE patterns
src/db/catalog-queries.ts        programme/university/subject queries
src/db/seo-queries.ts            /admin/seo health numbers
src/app/mcp/route.ts             dual-era MCP server
migrations/0012_...sql           schema changes for this work
```

## 9. Official references checked

- IndexNow protocol: <https://www.indexnow.org/documentation>
- OpenAI crawlers (OAI-SearchBot, ChatGPT-User, GPTBot):
  <https://platform.openai.com/docs/bots>
- Perplexity crawlers: <https://docs.perplexity.ai/>
- Anthropic crawler controls: <https://support.anthropic.com/>
- MCP 2026-07-28 specification (versioning, discovery, tools, transports):
  <https://modelcontextprotocol.io/specification/2026-07-28>
- Cloudflare MCP guidance:
  <https://developers.cloudflare.com/agents/model-context-protocol/>
- D1 limits (50-byte LIKE, bound parameters):
  <https://developers.cloudflare.com/d1/platform/limits/>
- OpenAPI 3.1: <https://spec.openapis.org/oas/v3.1.0.html>
- llms.txt: <https://llmstxt.org/>
