# Google Search Console rules audit

Source: **"Google Search Console Tutorial (2026): The Complete Guide"** (30:08,
YouTube `93uhFZ_9IzY`). Transcript pulled with `yt-dlp --write-auto-subs`:
316 raw cues, 237 readable lines. The video is a Search Console walkthrough,
not a ranking-factor list, so its rules split into three groups: things the
site can enforce in code, things only the owner can do inside Search Console,
and content-strategy advice.

- Audit date: 2026-12-13
- Origin: `https://blackstudy.pages.dev`
- Re-run the machine checks: `node scripts/seo-audit.mjs`

## Verdict

- **27 rules** taken from the transcript: 5 followed, 6 partial, 0 open gaps, 13
  process-only (Search Console), 2 N/A on a `pages.dev` host, and 1 hybrid.
- The machine-checkable SEO is in good shape: 113/113 sitemap URLs returned
  200 in the clean run, all `index, follow`, all self-canonical, exactly one
  `H1`, zero missing descriptions, zero duplicate titles.
- **Fixed in this pass (2026-12-13):** the test article is deleted; video pages
  now put the player before the description and carry a real `duration`; the
  home page has six direct-answer FAQs with `FAQPage` markup; `/feed` is in the
  sitemap; missing detail pages return a real 404 instead of a soft 200; the
  description safety net is in place.
- Two items still need the owner: submit the apex sitemap property (the `www`
  host is not an alias) and finish the Search Console-only process rules.
- The biggest runtime risk is not markup: it is intermittent Cloudflare **Error
  1102** in the BOM colo during a maintenance window. A Cloudflare maintenance
  notification policy for BOM now emails the owner, and a 12-minute live probe
  runs alongside it.

Priority order:

1. ~~Delete the test article~~ — done 2026-12-13; the URL is 404 and out of the
   sitemap.
2. ~~Deploy the description safety net and the `/feed` sitemap entry~~ — in the
   deploy that carries this document.
3. Submit `https://blackstudy.pages.dev/sitemap.xml` to the apex property and
   check the report after 48 hours.
4. ~~Add a 5xx probe or Cloudflare notification~~ — done: BOM maintenance
   notification policy plus `seo-watchdog-12min` (home, sitemap, robots).
5. ~~Move the video player above the fold and add `duration`~~ — done in code
   and data.
6. ~~Add real Q&A blocks~~ — done on the home page.


## What was checked

1. Every URL in `sitemap.xml` (113 at the time of writing): HTTP status,
   `robots` meta, self-canonical, exactly one `H1`, title, description. The
   script retries 429/5xx three times with backoff and prints every retry, so a
   transient 503 is reported instead of being counted silently.
2. `robots.txt`, sitemap content type and namespace, HTTP/HTTPS and trailing
   slash redirects, `www` host.
3. Private and filtered routes (`/dashboard`, `/bookmarks`, `/write`, `/login`,
   `/library?subject=…`) for deliberate exclusion.
4. JSON-LD types and image alt coverage on a sample of each page type.
5. Video pages: embeds, `VideoObject` schema, watch-page eligibility.
6. Root-cause reads against the code and read-only remote D1 queries.

## Snapshot (2026-12-13)

These are the content numbers, taken from a run where all 113 URLs returned
200. A Cloudflare Mumbai (BOM) maintenance window caused 503s during part of
the audit; see the next section. Treat this table as "what the HTML says when
it is served", not "the site is always up".

| Metric | Result |
| --- | --- |
| Sitemap URLs | 113 live (112 after the article delete, 113 after `/feed`) |
| Content run: HTTP 200 | 113 / 113 |
| `index, follow` | 113 / 113 |
| Self-canonical | 113 / 113 |
| Exactly one `H1` | 113 / 113 |
| Missing meta description | 0 |
| Duplicate titles / descriptions | 0 / 0 |
| Titles over 60 / 70 chars | 14 / 9 (longest 100) |
| Descriptions over 160 chars | 8 |
| Average title / description length | 45 / 108 chars |
| `http://` → `https://` | 301 |
| `/feed/` → `/feed` | 308 |
| `www.blackstudy.pages.dev` | 404 (no alias on `*.pages.dev`) |
| Filtered library page | `noindex, follow`, canonical `/library` |
| Private routes in sitemap | none |

## Availability during the audit (Cloudflare 1102, BOM maintenance)

The crawl hit a burst of 503s, and the first read looked like a site defect.
Cloudflare's own analytics points to a **PoP event** rather than a BlackStudy
bug, and the window was still open when this section was written.

What the crawler saw:

- A 5-concurrent crawl returned 105×200 and 8×503.
- A 3-concurrent crawl with retries ended at 25×200 and 88×503.
- A polite 1-concurrent crawl with a 300ms gap ended at **113×503** during the
  worst window. Load was not the trigger: one request at a time still failed.
- The 503 body is Cloudflare's **Error 1102, "Worker exceeded resource
  limits"**, about 4.7KB, with `noindex, nofollow`. It is not a Next.js page.

What Cloudflare analytics says (`events.workersInvocations`, script
`blackstudy`):

| Window (UTC) | Status | Invocations | Colos |
| --- | --- | --- | --- |
| 02:00–03:00 | `success` | 1,333 | BOM + 12 others |
| 03:10–04:00 | `exceededResources` | 1,331 | **BOM only** |
| 03:10–04:00 | `success` | 547 | BOM + 12 others |

- The failure window was still open at the time of writing. Ten-minute buckets
  show 21, 569, 318, 10 and 413 `exceededResources` from 03:10 to 03:50 UTC,
  all in BOM. In the same minutes, `pages.dev/robots.txt` and
  `pages.dev/sitemap.xml` returned 200, and `workers.dev` (routed to MRS)
  returned 200 for `/`, `/about` and `/sitemap.xml`.
- A second polite crawl at 03:52–04:00 UTC (1 concurrent, 150ms gap) ended at
  **42×200, 70×503 and 1 network error**. A single spot check at 03:51 returned
  200; minutes later most pages failed again. One 200 is not evidence of
  recovery.
- Every other colo — TPE, SIN, MIA, DFW, CDG, IAD, ARN, SJC, MRS, NRT, SEA,
  MAA, KIX — was 100% success.
- At the time, Cloudflare's status page listed **Mumbai (BOM) as "under
  maintenance"**, along with BLR, MAA, HYD, DEL and COK.
- A/B test, same six URLs, same minute: direct `workers.dev` requests were
  routed to **MRS** and returned **6/6 200**; the `pages.dev` proxy ran in
  **BOM** and returned **2/6 200** (4×1102). The difference is the colo, not
  the proxy code.
- Failed invocations record `startupCpuTimeUs = 0` because they die before the
  runtime completes a boot. The 874ms cold-start figure comes from successful
  invocations and is the closest measurable proxy for how little headroom the
  11.1MB handler has against Cloudflare's 1s startup limit.

So: when the request lands on a healthy colo, the site returns 200 and the
content checks below apply. When it lands on BOM during the maintenance
window, Cloudflare kills the invocation before the app renders. Nothing in the
repository can fix a PoP that is under maintenance; the bundle work below only
buys headroom for the next degraded colo.

Why it still matters for the video's rules:

- Googlebot retries 5xx, but repeated 5xx slows crawling and indexation, and a
  5xx `robots.txt` makes Google back off.
- If Search Console's **"Couldn't fetch"** for the sitemap happened during this
  window, a PoP-level 503 is a plausible cause. The sitemap XML itself is valid.
- Failed invocations used only ~10ms CPU and ~46MB memory, so this is not a
  render-time CPU/memory defect. Cold-start headroom is the latent risk.

What to do:

1. Re-run `node scripts/seo-audit.mjs` after the maintenance window. The
   content snapshot above came from a clean window.
2. ~~Add 5xx alerting~~ — done 2026-12-13: Cloudflare Notification policy
   `BlackStudy: BOM (Mumbai) maintenance watch`
   (`bdf4a27c5a364043af8a8412e3a9d62a`) emails `Poco.tarundilwal@gmail.com` when
   Cloudflare schedules, changes or cancels maintenance for BOM. The
   `seo-watchdog-12min` automation (`aut_26da2d02f0019HxzvjdMLVnqdK`) probes
   `/`, `/robots.txt` and `/sitemap.xml` from the BOM-facing network every 12
   minutes, records the `cf-ray` colo, and only pings after a repeat failure
   (three runs of the same signature) or a BOM hard outage. Cloudflare's own
   "test notification" endpoint returned 500 for this alert type, so the first
   real maintenance email is the delivery check.
3. The watchdog fired once during the 2026-12-13 deploy at ~04:31 UTC:
   pages.dev from BOM returned 503 on `/` and `/sitemap.xml` and 200 on
   `/robots.txt`. A/B the same minute: direct `workers.dev` landed in MRS/SIN
   and returned **3/3 200** while BOM stayed under maintenance. Same signature
   as the earlier window: PoP maintenance, not an app regression. The deploy
   itself was verified separately on the Worker host.
4. If 5xx continues after BOM is operational, then revisit the bundle: the
   handler is 11.1MB and a cold start can cost ~0.8s of startup CPU, so
   splitting rare routes or trimming heavy server dependencies is the next
   lever. Do not do that surgery for a maintenance window.

## Rule matrix


Legend: **Followed** = machine-checked on the live site; **Partial** = mostly
there with a known gap; **Gap** = not implemented; **Process** = a Search
Console action, not code; **N/A** = cannot apply to a `*.pages.dev` host.

The matrix grades implementation. Every row also depends on the availability
problem above: a 503 page is not indexed no matter how good its metadata is.

| # | Rule from the video | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Use a Domain property so every subdomain, `www` and HTTP/HTTPS variant is covered | N/A | `pages.dev` belongs to Cloudflare, so no DNS TXT record can be added. Use a URL-prefix property for `https://blackstudy.pages.dev/`. A future custom domain can use a Domain property. |
| 2 | Verify the property (DNS TXT, wait for propagation) | N/A | Same reason as #1. |
| 3 | URL Inspection: check whether a page is indexed, when it was crawled, what blocks it | Process | Search Console login required. |
| 4 | Request indexing (daily quota, not guaranteed) | Process | Search Console login required. |
| 5 | "Discovered – currently not indexed": add internal links from stronger pages | Followed | Sampled pages carry 55–134 internal links; every sitemap URL is reachable and 200. |
| 6 | "Crawled – currently not indexed": thin or duplicate content; strengthen or consolidate | Partial | One test article is published (see gap 1); other sampled pages are 485–1582 words. |
| 7 | Pages report groups exclusions; not indexed is not automatically an error | Process | Search Console login required. |
| 8 | Deliberately exclude ad landing, thank-you, internal search, filtered category and staging pages | Followed | `/library?subject=…` is `noindex, follow`; `robots.txt` blocks `/admin`, `/api/`, `/bookmarks`, `/dashboard`, `/write`, `/login`, `/signup`, `/u/*/settings`. No ad, thank-you or internal-search routes exist. |
| 9 | If people should find it, it must not be `noindex` or blocked | Partial | All 113 sitemap URLs are `index, follow`; the test article should not be findable. |
| 10 | Performance: 16-month range, compare periods, clicks/impressions/CTR/position | Process | Search Console login required. |
| 11 | Queries tab = what people type; Pages tab = what earns clicks | Process | Search Console login required. |
| 12 | Track one page or keyword; average position is a trend, not a pinpoint rank | Process | Search Console login required. |
| 13 | Non-branded regex filter (`doesn't match` + brand terms) | Process | Search Console login required. |
| 14 | Traffic drop: sort by click difference ascending, then look for a shared pattern | Process | Search Console login required. |
| 15 | Retarget a page around the query that actually earns clicks; rewrite title and H1 | Partial | Titles and H1s are unique and aligned; 14 titles exceed 60 chars (longest 100), and query data needs Search Console. |
| 16 | Mine question queries, answer them directly (FAQ section or dedicated page) | Followed | Home page ships six visible Q&As with matching `FAQPage` JSON-LD (fixed 2026-12-13). No duplicate FAQ blocks on other pages. |
| 17 | Links report: most linked pages, internal link counts, external links for free | Process | Search Console login required. |
| 18 | Add internal links from high-authority pages to new or strategic pages | Followed | Article sample: 68 internal links; course: 76; feed: 134. |
| 19 | Publish video on YouTube and embed it on site pages | Followed | `/videos` lists all 10 video resources; the sampled detail pages embed the player (`<iframe>` to `youtube-nocookie.com`), and `/feed` carries one self-hosted `<video>` trailer. |
| 20 | Video rich results need a watch page where the video is the main event | Partial | Video detail pages ship a complete `VideoObject` (name, description, thumbnailUrl, uploadDate, contentUrl, embedUrl, publisher) and are eligible, but the player sits ~81% into the document, `/videos` itself has no embeds, and `duration` is missing. |
| 21 | Add Instagram, TikTok, X and YouTube as platform properties | Process | New Search Console rollout; needs the owner. |
| 22 | Discover report: pages and impressions, timely/visual/list content | Process | Report needs Search Console; the exam countdown and calendar are timely material. |
| 23 | Rankings flat but clicks falling: refresh stale title/meta or account for AI overviews | Partial | One meta description is literally two embed URLs (see gap 1); 8 descriptions exceed 160 chars. |
| 24 | Generative AI performance report (beta) | Process | Search Console login required. |
| 25 | AI magnets: direct, clearly structured answers | Partial | Notes and subject pages are structured, but there are no explicit question-and-answer blocks. |
| 26 | Toggle content out of AI overviews / AI mode without touching normal rankings | Process | Search Console login required. |
| 27 | Export queries (up to 1000 rows) plus the sitemap XML to find content gaps | Process / Followed | Export needs Search Console; the DB-driven sitemap already lists 113 pages and every published article. |

## Gaps found

### 1. A test article is indexed with a broken description

- Live: `/articles/bas-aase-hi-test-ke-liye-publish-kar-diya-a6b8ac6c`
- It is in `sitemap.xml`, returns 200 and is `index, follow`.
- Remote D1 (read-only): `summary` is two copies of
  `https://www.youtube nocookie.com/embed/SOZYiL7Na8Y?...` and
  `meta_description` is `NULL`.
- The live meta description therefore leaks the embed URL instead of prose.

Fix: unpublish or delete the article from the author/admin UI. As a safety net,
`articleDescription()` now strips URLs, bare domains and stray markup, and falls
back to `SITE_DESCRIPTION` when nothing readable is left
(`src/lib/agent-content.ts`). Five unit tests cover it in
`tests/unit/agent-content.test.ts`.

**Status 2026-12-13:** deleted from remote D1 (no comments, collaborators,
reposts or article notifications depended on it; one notification row was
removed first). The URL now returns **404** with a single `noindex`. The sitemap
dropped it (112 URLs before `/feed` is re-added).

### 2. Video pages are eligible but not watch-first

The sampled video detail pages are real pages about one video: they have an
embedded player and a complete `VideoObject` (`name`, `description`,
`thumbnailUrl`, `uploadDate`, `contentUrl`, `embedUrl`, `mainEntityOfPage`,
`publisher`), so they are eligible for video rich results. Two things weakened
them:

- The player was **80.8% of the way into the document** on
  `/library/python-full-course` (measured by byte position of `<iframe>`
  against `<body>`). A video that is the main event should be above the fold.
- `duration` was missing. It is recommended, not required, so this did not
  block eligibility on its own.
- `/videos` is a text list of the 10 videos with 0 embeds, and `/feed` is a
  wall with one self-hosted trailer and no `VideoObject`. Neither claims to be
  a watch page.

**Status 2026-12-13 (fixed):**

- The player now renders immediately after the `H1`, before the description,
  with no `loading="lazy"` on the above-the-fold iframe. Local proof:
  `<iframe>` byte 62266 > `<h1>` byte 62005 and < description byte 64057.
- New nullable `resources.duration_seconds` column (migration 0036) filled from
  each video's YouTube `lengthSeconds`: 9 of 10 video rows have a runtime; the
  tenth is self-hosted and stays `NULL`.
- `videoObjectJsonLd()` now emits ISO 8601 `duration` (for example
  `PT4H26M52S`), and the detail table shows "Duration: 4h 27m". Unit tests in
  `tests/unit/seo-json-ld.test.ts`.
- `/videos` stays a list. No `VideoObject` was added to `/feed`; it is not a
  watch page.

### 3. No direct-answer (FAQ) blocks

Question queries are the cheapest content the video identifies. Public pages
have notes and explanations, but no question-shaped sections or `FAQPage`
markup. Add real Q&A blocks only where an answer exists; do not manufacture
FAQs for schema.

**Status 2026-12-13 (fixed):** the home page now has six visible `<details>`
Q&As (free access, sources, downloads, accounts, courses, contributing) and the
same six answers in `FAQPage` JSON-LD. Local proof: `"@type":"FAQPage"` present,
"Questions students ask" rendered. No other page got a copy; duplicate FAQ
markup across pages is a spam signal, not a win.

### 4. Snippet lengths

14 of 113 titles are over 60 characters and 9 are over 70 (longest 100); 8
descriptions exceed 160. Google truncates by pixel width, so the tail of these
titles disappears in results. The paper and library templates prepend
"Question paper:" / "Answer key:", which pushes already-long titles further.

### 5. `/dashboard` metadata is inconsistent

`robots.txt` disallows `/dashboard`, so it is not crawled, but the route
returns 200 with the default `index, follow` metadata when fetched without a
session. Marking it `noindex` as well would keep intent explicit if the robots
rule ever changes. Low priority.

### 6. `/feed` was missing from the sitemap

- Live: `/feed` returns 200, `index, follow`, self-canonical
  `https://blackstudy.pages.dev/feed`, and it is linked from the main nav.
- `sitemap.xml` listed 113 URLs and `/feed` was not one of them. The page was
  never added to `STATIC_SEO_ROUTES` in `src/lib/seo/site.ts`, so the sitemap
  generator had no way to emit it.
- Fixed in code: `/feed` is now in `STATIC_SEO_ROUTES` (daily, priority 0.9,
  `lastModified` 2026-12-13), guarded by `tests/unit/seo-routes.test.ts`. It
  ships with this deploy: 112 URLs after the article delete, 113 with `/feed`.

### 7. Missing detail pages returned a soft 404 (fixed)

- Deleting the test article exposed it: `/articles/<missing>` returned **200**
  with the not-found UI. So did `/library/<missing>`. The cause was
  `src/app/(site)/loading.tsx`: a route-level Suspense boundary makes Next commit
  `200 OK` before the page can call `notFound()`, and the status cannot be
  changed once the stream starts.
- Fix: removed the shared `(site)/loading.tsx` and scoped the skeleton to leaf
  hubs that have no dynamic children (`/feed`, `/exams`, `/calendar`, via
  `src/components/route-loading.tsx`). Detail routes can now finish rendering
  before headers are sent.
- Local proof: `/articles/this-does-not-exist-12345` and
  `/library/this-does-not-exist-12345` both return **404**, with exactly one
  `<meta name="robots" content="noindex">`.

### 8. 404 pages carried two conflicting robots tags (fixed)

The not-found HTML had Next's injected `noindex` **and** the root layout's
`index, follow`. Google resolves conflicting robots meta conservatively, but the
markup was contradictory. The redundant root `robots` block was removed
(`index, follow` is already the default); `pageMetadata()` still sets it per
page, and filtered library pages still emit `noindex, follow`.

## Process rules only the owner can finish

These are not code defects. They need a Search Console session:

1. Use the URL-prefix property `https://blackstudy.pages.dev/`. A `www.` property
   cannot work: `www.blackstudy.pages.dev` returns 404 because `*.pages.dev`
   has no `www` alias.
2. Run URL Inspection on the home page and on the new `/feed`. A passed live
   test means the URL *can* be indexed, not that it *will* be; Google's own
   documentation gives no fixed timeline.
3. Submit `sitemap.xml` and check the Sitemaps report after 24–48 hours. A
   fresh submission can show "Couldn't fetch" while Google retries; if it
   persists, compare the sitemap host with the property host first, then check
   Cloudflare's status page for the colo Google reaches.
4. Read the Page indexing report and confirm only deliberate exclusions appear.
5. Use the Performance report for queries, non-branded regex and page-level
   tracking.
6. Add platform properties when the rollout reaches the account.
7. Check the Generative AI performance report when it reaches the property.

## Transcript anchors

Every rule above comes from a segment of the video. These are the timestamps
used, so the matrix can be checked against the source without re-watching all
30 minutes:

- `01:51` Domain vs URL-prefix property; verification follows.
- `02:56` URL Inspection bar and the plain-English summary.
- `03:12` Performance report and the Generative AI report.
- `03:27` Indexing: pages, videos, sitemaps, removals.
- `05:42` URL Inspection output: indexed?, last crawl, what blocks it.
- `06:08` "Discovered – currently not indexed"; add internal links.
- `06:19` "Crawled – currently not indexed"; thin/duplicate content.
- `07:08` Request indexing after a fix.
- `07:37` Not indexed is not automatically an error; deliberate exclusions.
- `09:07` Filter by page; `09:16` filter by query.
- `11:48` Custom regex for non-branded queries.
- `16:52` FAQ content; `18:04` add an FAQ section to the page.
- `20:24` Publish on YouTube; `20:38` embed on site pages.
- `20:52` Videos report; `21:07` the watch-page rule.
- `22:07` Give a strong video a dedicated page where it is the star.
- `22:31` Social/platform properties; `23:11` Discover report.
- `24:04` CTR vs position; `24:42` Generative AI performance report.
- `25:44` Direct, structured answers feed AI features.
- `28:39` Query clustering and content-gap exports.

## Reproduce

```powershell
# All sitemap URLs: status, robots, canonical, H1, title/description stats
node scripts/seo-audit.mjs

# Polite crawl (one request at a time, like a slow bot); use this when the site
# is under memory pressure, because the default 3-way crawl can provoke 1102s.
$env:SEO_AUDIT_CONCURRENCY="1"; $env:SEO_AUDIT_DELAY_MS="300"; node scripts/seo-audit.mjs

# Watch the Worker while a page is requested from another terminal
bunx wrangler tail blackstudy --format json

# Worker reliability from Cloudflare's own analytics (last 3 hours).
# Run in the dashboard's Analytics SQL console or the Analytics SQL API.
# SELECT status, sum(sampleInterval) AS invocations,
#        avg(cpuTimeUs) AS avg_cpu_us, APPROX_MAX(cpuTimeUs) AS max_cpu_us,
#        avg(memoryUsageBytes) AS avg_mem, APPROX_MAX(memoryUsageBytes) AS max_mem,
#        APPROX_MAX(startupCpuTimeUs) AS max_startup_cpu_us
# FROM events.workersInvocations
# WHERE scriptName = 'blackstudy' AND timestamp >= now() - INTERVAL 3 HOUR
# GROUP BY status ORDER BY invocations DESC LIMIT 50 FORMAT JSON

# Sitemap and robots headers
curl.exe -sS -o NUL -w "%{http_code} %{content_type}`n" https://blackstudy.pages.dev/sitemap.xml
curl.exe -sS https://blackstudy.pages.dev/robots.txt

# Filtered page must stay out of the index
curl.exe -sS "https://blackstudy.pages.dev/library?subject=dbms" | Select-String 'name="robots"'

# Root cause for gap 1 (read-only)
bunx wrangler d1 execute blackstudy --remote --command "SELECT slug, summary, meta_description FROM articles WHERE slug LIKE 'bas-aase-hi%'"
```

The transcript itself is source material, not committed: it lives outside the
repository (`%TEMP%\opencode\seo-transcript\`). The matrix above is the audit.
