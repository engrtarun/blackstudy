# Search discovery and AI-readiness audit

**Date:** 2026-12-06
**Scope:** public pages, `robots.txt`, `sitemap.xml`, metadata, structured data,
crawler policy, public API surface, MCP endpoint, IndexNow, source provenance,
privacy of public responses.
**Companion:** `docs/plans/2026-12-search-ai-infrastructure.md`

This is the evidence file. It records what the site looked like before the
search/AI work, what changed, and which rules future changes must not break. It
is not a marketing summary; it is the checklist a reviewer can test.

---

## 1. Before

| Area | State |
| --- | --- |
| Crawler policy | one `User-Agent: *` group; no search/training split |
| Sitemap | static pages, DB subjects, DB resources |
| Missing from sitemap | 7 curated CBSE pages, course directories, articles, profiles |
| Canonicals | present on some pages; no rule for filters/sort/pagination |
| Structured data | article and profile pages only |
| Course model | picker hardcoded to BCA and Class 12 CBSE |
| Library filters | semester/subject/search; no programme/university/year |
| Public API | none |
| OpenAPI / llms.txt / RSS / Markdown | none |
| MCP | none |
| IndexNow | none |
| Subject readiness | no way to mark a page "do not index yet" |
| Resource provenance | no publisher, author, licence, verification or link status |
| Admin visibility | no search-health screen |
| Search SQL safety | several `LIKE` patterns built with 80-character slices |

The last row was a runtime bug waiting to happen: D1 rejects `LIKE` patterns
longer than 50 bytes, and an 80-character slice of Devanagari or emoji is far
longer than 50 bytes.

## 2. After

### 2.1 Crawler policy

`src/lib/seo/site.ts` defines two lists and `src/app/robots.ts` renders them.

| Group | Members | Default | Private paths |
| --- | --- | --- | --- |
| Search / user fetch | `*`, Googlebot, Bingbot, DuckDuckBot, OAI-SearchBot, ChatGPT-User, PerplexityBot, Perplexity-User, Claude-SearchBot, Claude-User | allowed | disallowed |
| Model training | GPTBot, ClaudeBot, Google-Extended, CCBot, Applebot-Extended, Bytespider, meta-externalagent | **disallowed** | n/a |

Training is opt-in: `AI_TRAINING_CRAWLERS=allow` flips the training group to
allow. The switch is documented in the plan and must not be flipped without a
licensing decision in `docs/CONTENT-POLICY.md`.

Private paths: `/admin`, `/api/`, `/bookmarks`, `/dashboard`, `/write`, `/login`,
`/signup`, `/u/*/settings`. Robots is not authentication; every private route
also checks the session server-side.

### 2.2 URL and metadata rules

`src/lib/seo/metadata.ts` is the single source:

- `pageMetadata()` sets a self-canonical, Open Graph, Twitter card and robots
  directives. `noindex` keeps `follow` so a thin page still passes links.
- `libraryMetadata()` detects any filter/sort parameter (`q`, `subject`,
  `semester`, `programme`, `university`, `year`, `academicYear`, `sort`) and sets
  `noindex, follow`. Plain page 1 is indexable with a self-canonical; page N is
  indexable with `?page=N` as its canonical.

Subject pages call `pageMetadata({ noindex: !subject.indexable })`. This is the
editorial escape hatch for an empty or thin subject.

### 2.3 Sitemap

`src/app/sitemap.ts` emits, in order:

1. `STATIC_SEO_ROUTES` (home, courses, subjects, library, articles, exams, notes,
   papers, videos, resources, reviews, contribute, about, privacy, terms,
   security, api-docs)
2. curated CBSE course + every DB programme
3. the 7 curated CBSE subject pages
4. indexable DB subjects
5. resources whose `verificationStatus` is not `broken`/`archived`
6. published articles
7. public profiles

Every `lastModified` is real data or a recorded editorial review date; when the
date is missing or invalid the field is omitted rather than faked.

### 2.4 Structured data

| Page | Types |
| --- | --- |
| Site-wide (`(site)/layout.tsx`) | `WebSite` + `Organization` graph |
| Home | `WebPage` + `ItemList` of entry points |
| `/courses` | `CollectionPage` + `BreadcrumbList` |
| `/courses/[programme]` | `CollectionPage` + `BreadcrumbList` |
| `/subjects` and `/subjects/[slug]` | `WebPage` / `CollectionPage` + `BreadcrumbList` |
| `/library/[slug]` | `LearningResource` + breadcrumb |
| `/exams` | `WebPage` + `BreadcrumbList` |
| CBSE layouts | `LearningResource` via `curatedSubjectJsonLd` |
| Articles | `Article`/`BlogPosting` + `BreadcrumbList` |
| Profiles | `ProfilePage` + `Person` + breadcrumb |

The site-level graph is only in the site layout. A page that adds its own JSON-LD
must not repeat `WebSite`/`Organization`.

`src/components/seo/json-ld.tsx` serializes via `JSON.stringify` and renders one
`<script type="application/ld+json">`. It escapes `<` to prevent a `</script>`
breakout.

### 2.5 Public API and privacy

API routes live under `src/app/api/v1/`. The response contract is
`{ data, meta? }` / `{ error: { code, message, details? } }`.

Privacy boundary:

- Routes never `select` an email, phone, password hash or session column.
- `src/lib/api/serialize.ts` copies an explicit field list. A new database
  column is invisible until someone adds it there.
- `publicProfile()` returns name, username, avatar, bio, website, location,
  social links, verified flag, role, join date, counts, published/reposted
  articles and links. Nothing else.
- Usernames are validated (`^[a-zA-Z0-9_.]{3,30}$`) before a profile query.
- Article author objects contain name, username, avatar, bio and verified flag —
  not the account row.

Read behaviour:

- CORS `*`, GET/OPTIONS only.
- Rate limit 120/min (listings) and 60/min (search), D1-backed, fails open on a
  read path so a limiter outage cannot take the catalogue offline.
- 429 includes `retryAfterSeconds` and `Retry-After`.
- Cache: 60/300 listings, 30/60 search, 300/900 slow directories, `no-store` for
  errors and detail lookups where staleness matters.

### 2.6 MCP

`/mcp` is POST-only JSON-RPC 2.0, stateless, read-only.

- Modern clients: `server/discover`; `_meta` must carry protocol version and
  client capabilities; `MCP-Protocol-Version` must match; `Mcp-Method` required;
  `Mcp-Name` required for `tools/call`; results include `resultType`; discovery
  and tool listing include `ttlMs` + `cacheScope`.
- Legacy clients: `initialize` / `ping` are still answered.
- Unknown modern method → HTTP 404; unknown legacy method → HTTP 200 with a
  JSON-RPC error (legacy behaviour).
- Unsupported version → `-32022`; header mismatch → `-32020`.
- Origin header, when present, must parse as http(s); anything else is 403.
- Rate limit 60/min; CORS allows `content-type`, `mcp-protocol-version`,
  `mcp-method`, `mcp-name`.

### 2.7 IndexNow

- Key must match `^[a-f0-9]{8,128}$` and is served at `/indexnow-key.txt`; a
  missing key returns 404, never a placeholder.
- Outbox table `indexnow_queue`; one queued row per URL through a partial unique
  index.
- Publish/update queue the subject/resource/article URL; delete queues a removal
  for articles, resources and subjects.
- Flush posts one batch (max 10,000) to `api.indexnow.org` with `host`, `key`,
  `keyLocation`, `urlList`.
- 200/202 sent; 429/5xx remain queued; other 4xx failed; network error increments
  attempts without losing the row.
- URLs are absolute and host-checked against `NEXT_PUBLIC_SITE_URL`; rows from a
  different host fail with an explicit reason.

### 2.8 Search SQL safety

`src/lib/sql-like.ts::likePattern()` truncates by UTF-8 bytes, not UTF-16 units,
and leaves room for the two `%` wildcards. All public and admin `LIKE` search
paths use it: `queries.ts`, `catalog-queries.ts`, `article-queries.ts`,
`admin-queries.ts`.

### 2.9 Provenance and freshness

Resource columns answer two separate questions:

- `verificationStatus`: `pending`, `link_verified`, `source_verified`,
  `academically_verified`, `needs_review`, `broken`, `archived`.
- `linkStatus`: `unknown`, `working`, `redirected`, `unavailable`.

`lastVerifiedAt`, `nextReviewAt` and `linkCheckedAt` are dates, not timestamps.
`sourcePublisher`, `sourceAuthor`, `licence` stay null when unknown. The admin
form says so in plain language and the serializer exposes the nulls honestly.

`/admin/seo` surfaces:

- resources missing publisher/licence, unknown links, due link checks,
  needs-review, due-for-review and verification/link breakdowns
- subjects missing syllabus/university and non-indexable counts
- articles missing meta description/subject
- IndexNow queued/sent/failed and recent attempts

### 2.10 Link audit

`src/lib/link-audit.ts` implements the manual "Check due links" action:

- URLs must be http(s), at most 2048 characters, with no embedded credentials
  and no port other than 80/443.
- Hosts must be public names: single-label hosts, `localhost`, `.local`,
  `.internal`, `.home`, `.lan`, `.test`, `.invalid`, `.example`, `.onion`,
  RFC1918/loopback/link-local/CGNAT/documentation IPv4 ranges, and IPv6
  `::`-prefixed (loopback, unspecified, IPv4-mapped/compatible), ULA,
  link-local, multicast, NAT64, 6to4 and documentation ranges are rejected
  before any request. Trailing-dot hostnames are normalised for host dedupe.
- Redirects are followed manually (maximum four); every `Location` target goes
  through the same guard. A body is cancelled as soon as headers arrive.
- Only 404/410 records `unavailable`. 401/403/429, 5xx, timeouts and network
  errors are inconclusive: the status is kept and only `linkCheckedAt` moves.
- At most six URLs are checked per run, one per host, with a seven-day due
  window. The query reads 60 candidates so duplicate hosts cannot starve the
  batch. Scheduling is manual; there is no cron trigger yet.
- A public hostname that resolves to a private address cannot be caught from a
  Worker (no DNS lookup API). Cloudflare egress cannot reach private networks;
  do not run the checker on an untrusted network without an egress firewall.

## 3. What a reviewer should test

### Discovery

- `GET /robots.txt` has the search group and the training group; training has
  `Disallow: /` by default.
- `GET /sitemap.xml` includes `/courses`, `/courses/class-12-cbse`, all seven
  `/cbse/class-12/*` URLs, indexable subjects, published resources, articles and
  profiles. A `broken`/`archived` resource is absent.
- `/library?q=DBMS` returns `<meta name="robots" content="noindex, follow">` and
  a canonical of `/library`.
- `/library?page=2` is indexable and self-canonical.
- A subject with `indexable = false` returns `noindex` and is absent from the
  sitemap.

### Structured data

- Home contains exactly one `WebSite` and one `Organization`.
- A course page has no `WebSite`/`Organization` duplicate.
- CBSE pages describe a `LearningResource` about the course, not an official CBSE
  publication.
- Article pages keep a single `Article` graph plus breadcrumbs.

### API

- `GET /api/v1` returns `{ data }` with endpoints.
- `GET /api/v1/subjects?pageSize=101` clamps to 100.
- `GET /api/v1/subjects/does-not-exist` → 404 `not_found`.
- `GET /api/v1/search?q=x` → 400 `invalid_query`.
- `GET /api/v1/profiles/<user>` has no `email`, `phone`, `password`, `sessions`,
  `notifyEmail` or hash keys anywhere in the JSON.
- `GET /openapi.json` parses as OpenAPI 3.1.0; every implemented path is present.
- `GET /feed.xml` is well-formed RSS 2.0 with `atom:link` and `dc:creator`.

### MCP

- Modern `server/discover` with `_meta` and all headers returns
  `supportedVersions`, `capabilities`, `ttlMs`, `cacheScope`, `resultType`.
- Legacy `initialize` returns a legacy protocol version and `serverInfo`.
- `tools/list` returns 12 tools, each with `inputSchema` and `annotations`.
- Missing `Mcp-Method` on a modern request → `-32020`.
- Mismatched `MCP-Protocol-Version` → `-32020`.
- Unsupported version → `-32022`.
- Unknown modern method → HTTP 404.

### Link audit

- "Check due links" is disabled when `dueLinkCheck` is 0.
- A URL on `127.0.0.1`, `10.0.0.1`, `[::1]`, `[::ffff:127.0.0.1]`, `localhost`,
  a single-label host or a non-80/443 port is never fetched.
- A redirect whose target is a private literal fails as "Redirect blocked by URL
  safety rules".
- A 404/410 sets `linkStatus = unavailable` and moves `linkCheckedAt`; a 403
  leaves the previous status and still moves `linkCheckedAt`.
- One host appears at most once in a run; other hosts behind duplicate rows are
  reached because 60 candidates are scanned.

## 4. Risks and open items

1. **Gates are evidenced for the static checks and targeted e2e.** `lint`
   reports 0 errors (5 pre-existing warnings), `typecheck` exits 0, `build`
   passes, and `smoke`/`seo`/`api` plus both creator journeys pass when run.
   The final full-suite result is recorded in docs/HANDOFF-2026-12-06.md; do not
   treat an unrecorded run as proof.
2. **Migration snapshot gap (0006–0011).** The journal and SQL files (including `0013_academic_intelligence_and_monitoring.sql`) are complete,
   but the historical meta snapshots `0006`–`0011` remain ungenerated. Rebuild the snapshot chain before using `drizzle-kit generate`.
3. **Broken-link audit & cron scheduler (implemented, awaiting secret in prod).** `POST /api/internal/cron` and `workers/cron-scheduler/` run weekly link checks, IndexNow retries, crawler self-audits, and 90-day search telemetry cleanup once `CRON_SECRET` is configured.
4. **`search_queries` telemetry (implemented, privacy-reviewed).** `logSearchQuery()` writes only sanitized/redacted lowercase query strings (`<=80` chars, zero PII, zero IP/userId) with 90-day pruning and `/admin/seo` gap reporting.
5. **Curated CBSE vs DB programmes.** If CBSE subjects become DB rows with
   programme `Class 12 · CBSE`, the curated and DB lists are deduplicated at the
   merge sites (sitemap, courses page, API, MCP, llms.txt). Keep filtering the
   curated slug when you add another curated programme.
6. **External links and `nofollow`.** Subject syllabus links use
   `rel="noopener noreferrer nofollow"`; that is deliberate for unverified
   external documents. Do not relax it without checking the source.
7. **Training opt-in is one env var.** A typo (`true` instead of `allow`) leaves
   training disallowed, which is the safe failure. Never invert the default.
8. **Rate limiting is IP-based.** Cloudflare supplies the client IP; local dev
   may share one. Do not lower the limits without measuring.

## 5. Change rules

- Add a public route → add it to `STATIC_SEO_ROUTES` or the sitemap builder, and
  to OpenAPI if it is JSON.
- Add a database column → decide whether it belongs in
  `src/lib/api/serialize.ts`. Default: it does not.
- Add a page type → add JSON-LD via the builders, not inline ad-hoc JSON.
- Add a crawler → put it in `SEARCH_CRAWLERS` or `AI_TRAINING_CRAWLERS`; never
  both.
- Add a search filter → use `likePattern()` and add the parameter to
  `libraryMetadata()` so filtered URLs stay noindex.
- Add an IndexNow event → queue after the database write succeeds, never before.
- Add an MCP tool → read-only, typed `inputSchema`, `annotations.readOnlyHint`,
  and a test in `tests/e2e/api.spec.ts`.

## 6. Verification log (2026-12-06)

| Command | Result |
| --- | --- |
| `bun run lint` | 0 errors, 5 warnings (pre-existing in `scripts/` and `skills/`) |
| `bun run typecheck` | exit 0 |
| `bun run build` | pass; the new routes are present |
| `bunx playwright test tests/e2e/smoke.spec.ts --workers=1` | 14/14 |
| `bunx playwright test tests/e2e/articles-auth.spec.ts --workers=1` | mobile and desktop pass when run alone |
| `bunx playwright test --workers=2` | **66/66 passed (4.3m)** |
| `curl /api/v1`, `/llms.txt`, `/openapi.json`, `/feed.xml` | 200 |
| MCP modern `tools/list` | 12 tools, all read-only |
| `/api/v1/profiles/engrtarundilwal` | no email, phone or password keys |

The final full-suite result lives in docs/HANDOFF-2026-12-06.md.
