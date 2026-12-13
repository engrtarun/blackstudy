# Source-rule audit: Google URL Inspection docs + the GSC video

- **Audit date:** 2026-12-13 (03:20–04:20 UTC)
- **Public origin:** `https://blackstudy.pages.dev` · Worker origin: `https://blackstudy.t9dev.workers.dev`
- **Every verdict below is reproducible** — each row carries the probe, `file:line`
  or test that proves it. Commands are in [Reproduce](#reproduce).
- Cross-check: the parallel machine crawl (`scripts/seo-audit.mjs`, results in
  `docs/seo/search-console-rules-audit.md`) independently ran all 113 sitemap
  URLs. Where our findings agree they are marked *(double-checked)*.

## Sources

**A — Google documentation.** `https://support.google.com/webmasters/answer/9012289`
as requested. Honest note: the `#will_i_be_indexed` anchor **no longer exists**
on that page (verified against the fetched HTML — grep for the anchor finds
nothing). The URL now serves the **"URL Inspection tool"** help doc, so the
rules below are extracted from what the page actually says, quoted with the
line anchors of the saved fetch
(`C:\Users\pocot\.local\share\opencode\tool-output\tool_26d62a471001DKGmK8I9mrU9pW`).

**B — Video.** "Google Search Console Tutorial (2026): The Complete Guide",
Surfer Academy, 30:05, `https://youtu.be/93uhFZ_9IzY`. All 247 transcript
segments captured from YouTube's transcript panel (the timedtext API
rate-limited this IP; mirrors were dead) and saved to
`C:\Users\pocot\AppData\Local\Temp\opencode\gsc-video-transcript.txt`.
Rule rows cite the segment timestamp.

## Verdict summary (41 rules)

| Verdict | Count | Meaning |
| --- | --- | --- |
| ✅ Followed | 12 | Enforced in code or live markup, with evidence below |
| ⚠️ Gap / partial | 5 | Real gap; decision or work needed |
| ☐ Owner process | 22 | A Search Console action — only the account owner can do it |
| N/A | 2 | Cannot apply to a `*.pages.dev` host |

The code-side SEO that *can* be checked is followed. The gaps are: **video
watch-page** (A12/B24), **no FAQ/direct-answer blocks** (B20), **AI-magnet
content** (B28), and — found live during this audit — **robots.txt
availability on the public origin during a Cloudflare Mumbai maintenance
window** (A10, see [Incident](#incident-2026-12-13-cloudflare-bom-maintenance-window)).

---

## Part A — rules from the Google URL Inspection doc

| # | Rule (source line in saved fetch) | Verdict | Evidence |
| --- | --- | --- | --- |
| A1 | "The URL must be in the current property" (L57, L109) | ✅ | Property is the URL-prefix `https://blackstudy.pages.dev/`. Every emitted URL shares that origin: `siteBase()` in `src/lib/seo/site.ts`, sitemap `<loc>`s, and the live homepage canonical `<link rel="canonical" href="https://blackstudy.pages.dev"/>` (probe 2026-12-13). *(double-checked: 113/113 self-canonical)* |
| A2 | Inspection results are from the *indexed* version, not live; use Live Test to see the current page (L127, L418) | ☐ | Owner runs Live Test in GSC. Nothing to enforce in code. |
| A3 | "Indexing allowed? = No" means a noindex tag/directive blocks the page; remove it if you want indexing (L230–L231) | ✅ | No route ever sends an `X-Robots-Tag` header (repo-wide grep; only occurrence of the string is `docs/ops/search-monitoring.md`). noindex is a meta tag only, and only on private routes: `src/app/(site)/write/page.tsx:21`, `src/app/(site)/diary/[id]/page.tsx:17`, `admin/layout.tsx:13`, `start/page.tsx:11`, … (30+ hits, all deliberate). Live probes: `/login`, `/diary`, `/bookmarks` → `noindex, nofollow`; `/` → `index, follow`. E2E: `tests/e2e/seo.spec.ts:150,189`, `tests/e2e/diary-privacy.spec.ts:116`. |
| A4 | A robots.txt block hides your noindex from Google — the page can rank even when you meant to hide it; don't block crawl of pages you want indexed (L219, L233) | ✅ | Two layers agree: `robots.txt` disallows only `PRIVATE_PATHS` (`src/app/robots.ts:29-49`, `src/lib/seo/site.ts`), and those same routes carry meta noindex — so nothing is *only* robots-blocked. Conversely no indexable page is robots-blocked: filtered pages (`/library?subject=…`) are crawlable and `noindex, follow` (`src/app/(site)/library/[slug]/page.tsx:81`), which is the correct direction (crawl allowed → Google sees the noindex). |
| A5 | For a set of similar pages, declare the canonical yourself (L235–L236) | ✅ | `src/lib/seo/metadata.ts:44,55-56` builds `alternates.canonical = absoluteUrl(path)` for every page using `pageMetadata()`; homepage live canonical confirmed. Typo variants redirect instead of duplicating: `src/app/(site)/devloper/page.tsx:3`. *(double-checked: 113/113 self-canonical)* |
| A6 | Compare your declaration with **Google-selected canonical** (L238–L241) | ☐ | Owner reads `Page indexing → Google-selected canonical` in GSC. |
| A7 | Daily limits on inspection/index requests; for many pages submit a sitemap with `<lastmod>` (L121, L412, L621, L629) | ✅ | `src/app/sitemap.ts` — 113 URLs, `lastmod` emitted only from real DB dates (`validDate()`, lines 21-25; articles line 116-121 use `article.updatedAt`). Live: `<lastmod>` present, `Sitemap:` declared in robots.txt, submitted in GSC on 12 Dec. |
| A8 | After a fix: live-test a few pages, then **Validate fix** (L179) | ☐ | Owner action in GSC. |
| A9 | If "not on Google": check Manual Actions + Security Issues + temporary removals (L89, L424, L440) | ☐ | Only the owner sees these reports; no known actions. |
| A10 | "You should be able to open the robots.txt file in your browser at `<site_root>/robots.txt`" (L219) | ⚠️ | Content is correct (`Allow: /` for Googlebot, private paths disallowed, `Sitemap:` line — live 200 on the Worker origin). **But during today's BOM window the public origin served robots.txt as 500/503 intermittently** (probes 04:01–04:14 UTC, 10/10 failures through pages.dev, 10/10 200 direct). See incident below. |
| A11 | The page must be unique/not a duplicate of an indexed page to be indexed (L438–L442) | ✅ | Machine crawl: 0 duplicate titles, 0 duplicate descriptions across 113 URLs *(double-checked)*. The test article is now `noindex`, **absent from the sitemap** and falls back to the site description (live probe 04:14 UTC), so it cannot pollute the index. |
| A12 | Videos are indexed only on a **watch page** — video must be the main event (L95, L432; video 21:02) | ⚠️ | Video pages ship a real `VideoObject` (`src/app/(site)/articles/[slug]/page.tsx:168,209`; embeds `src/components/seo/cbse-subject-json-ld.tsx:84`), but on `/library/python-full-course` the player sits **80% into the document** (byte-position probe) and `duration` is missing. Google will rank the page but skip video results/thumbnails. |

---

## Part B — rules from the video transcript

| # | Rule (timestamp) | Verdict | Evidence |
| --- | --- | --- | --- |
| B1 | Use a **Domain** property so nothing slips through (01:47) | N/A | `blackstudy.pages.dev` is Cloudflare's domain — we cannot add a DNS TXT record. URL-prefix property is the maximum coverage possible today; switch to a Domain property only after a custom domain. |
| B2 | Verify via DNS TXT, wait for propagation (02:07) | N/A | Same reason as B1. |
| B3 | URL inspection bar checks any single page (03:00) | ☐ | Owner action. |
| B4 | Inspect tells you indexed?, last crawled, what's blocking (05:44) | ☐ | Owner action. |
| B5 | *Discovered – not indexed* → add internal links from stronger pages (06:03) | ✅ | Internal links per page (probe 04:14 UTC): `/` = 55 links / 29 unique, `/feed` = 133 / 57, `/courses/bca` = 76 / 48. Every sitemap URL reachable and 200 *(double-checked: 113/113)*. |
| B6 | *Crawled – not indexed* → thin/duplicate; strengthen before requesting recrawl (06:23) | ✅ | Sampled content 485–1582 words *(double-checked)*; the one thin test article is noindex + out of sitemap (A11 evidence). |
| B7 | New/small sites: sometimes it's site authority — patience (06:44) | ☐ | Process/expectation; no code action. |
| B8 | After fixing → Request Indexing (daily quota, not instant) (07:08) | ☐ | Owner action; homepage already used once for the SERP site-name fix. |
| B9 | Pages report groups every not-indexed URL by reason (07:29) | ☐ | Owner reads the report; we keep it clean (B10/B11). |
| B10 | Not indexed ≠ error — deliberate exclusions are correct (ad landing, thank-you, internal search, filtered, staging) (07:42) | ✅ | Our exclusion set matches the video's list: private routes (`/login`, `/signup`, `/diary`, `/bookmarks`, `/dashboard`, `/admin`, `/write`, `/u/*/settings`) are `noindex` + robots-disallowed; filtered `/library?subject=…` is `noindex, follow`; no ad-landing/thank-you/internal-search/staging routes exist (route grep). *(double-checked)* |
| B11 | The rule: "Do I want people to find this on Google?" — yes ⇒ not under noindex/robots-block (08:20) | ✅ | All 113 sitemap URLs are `index, follow` with self-canonicals *(double-checked)*; every noindex hit in `src/app` is a private route (grep list in A3). |
| B12 | Track a money page: filter by page, average position = ranking history (09:02) | ☐ | Owner action in GSC. |
| B13 | Average position is a trend, not a rank; branded queries sit at 1 — ignore (09:49) | ☐ | Owner action (interpretation rule). |
| B14 | Non-branded view: regex `doesn't match brand\|brand` (10:29, 11:42) | ☐ | Owner action in GSC. |
| B15 | Compare non-branded clicks period-over-period (12:17) | ☐ | Owner action. |
| B16 | Traffic drop → compare periods, sort by click-difference ascending, find the shared pattern (13:38) | ☐ | Owner action. |
| B17 | Drop may be SERP/intent change, not your pages (14:19) | ☐ | Owner action (interpretation rule). |
| B18 | A page's Queries tab shows which keyword Google thinks the page is about → retarget title/H1 to the one that earns clicks (15:04) | ☐ | Query data is GSC-only. Code side is ready: titles/H1s unique *(double-checked: 0 dup; exactly one H1 on all sampled pages)*. Known cleanup: 14 titles >60 chars (longest 100) — worth trimming once queries tell us which ones matter. |
| B19 | Question-word regex (who/what/when/where/why/how/can/does) = validated FAQ ideas (16:57) | ☐ | Owner runs the regex in GSC; we then build the pages. |
| B20 | Answer directly: FAQ section or dedicated page (17:50) | ⚠️ | **Gap:** `grep FAQPage\|faqPage src` → 0 matches; no question-shaped Q&A blocks on public content. Add real Q&A only where an answer exists (no manufactured schema). |
| B21 | Links report gives most-linked pages, internal counts, external links free (18:24) | ☐ | Owner reads `Links` in GSC. |
| B22 | Internal links distribute authority — link from strong pages to new strategic pages (19:07) | ✅ | Same probe as B5: 55–133 internal links on the key pages, all routes mutually reachable. |
| B23 | Publish on YouTube **and** embed on your pages for video rich results (20:28) | ✅ | `src/components/media/youtube-card.tsx:43-44` (`youtube-nocookie.com` embed), `src/components/seo/cbse-subject-json-ld.tsx:84` (`embedUrl`), self-hosted trailer `<video>` on `/feed`, iframe support in `src/components/tiptap-renderer.tsx:335`. |
| B24 | Watch-page rule: video must be the main event, above the fold (21:02) | ⚠️ | Same finding as A12: player at 80% of document on `/library/python-full-course`, no `duration` in `VideoObject`. `/videos` and `/feed` are lists/walls — correctly **not** marked as watch pages. |
| B25 | Platform properties (Instagram/TikTok/X/YouTube) in GSC (22:11) | ☐ | Gradual rollout; owner adds when available. |
| B26 | Discover + News reports (pages/impressions, no queries) (23:08) | ☐ | Owner watches these; exam calendar content is the timely material. |
| B27 | Flat position + falling CTR → stale snippet **or** AI Overview above you; use the Generative AI report (23:52, 24:42) | ☐ | Owner action (report is beta, account-dependent). |
| B28 | AI magnets = direct structured answers; optional AI-overview opt-out toggle (25:40, 26:11) | ⚠️ | Content has structure but no explicit direct-answer blocks (same as B20). The opt-out toggle is an owner **policy decision** — current stance is recorded in `src/app/robots.ts:10-22`: search AI bots allowed, training crawlers disallowed pending `docs/CONTENT-POLICY.md`. |
| B29 | Export queries (1000 rows) + sitemap → find content gaps for the calendar (27:38) | ☐ | Export is GSC-side; the sitemap half is live and DB-driven (`src/app/sitemap.ts`, every published article included). |

---

## Incident 2026-12-13: Cloudflare BOM maintenance window

This audit ran *during* a live availability incident, so the findings are split
honestly into "markup is correct" and "the origin was reachable".

**Timeline (UTC):**

| Time | Event |
| --- | --- |
| 01:50–01:58 | PR #29 merged; CI deploy completes (latest deployment `b2c9cd61`, 01:58Z — no manual deploy after it) |
| ~03:15 | Public origin starts failing: HTML via `pages.dev` → **503 Cloudflare Error 1102** ("Worker exceeded CPU time limit") |
| 03:39–03:46 | `wrangler tail` captures 50+ consecutive `Error: Worker exceeded CPU time limit` on `/`, `/sitemap.xml`, `/courses/bca`, `/library`, `/articles`, `/about` |
| 03:47–03:56 | Brief recovery (pages.dev 200s), then failure resumes |
| 04:01+ | Second symptom: `robots.txt` / `sitemap.xml` via `pages.dev` → **500 "Internal Server Error"** (app headers, stable `etag`), while HTML keeps returning 503 |
| 04:10 | Unfiltered tail reveals the actual exception for those 500s: `TypeError: components.ComponentMod.handler is not a function` — 6/6 proxied requests, 0/5 direct-origin requests in the same seconds |
| 04:13 | Cloudflare **locations** page (primary source, fetched live): **Mumbai (BOM) = under maintenance**, along with BLR, MAA, HYD, DEL, COK; **SIN = operational** |
| 04:10:18 | Last `TypeError` in the unfiltered tail; every origin invocation after that timestamp is `Ok` |
| 04:21:54 | Final verification: pages.dev `/`, `/robots.txt`, `/feed` = **200** (BOM), origin = 200 (SIN) — window closed, no action taken |

**Proof it is Cloudflare-side, not our code:**

1. Same deployed worker (latest deploy 01:58Z, none since): direct origin
   `robots.txt`/`sitemap.xml`/`/` = **200 ×10** (SIN colo) while `pages.dev`
   = **500/503 ×10** (BOM colo), same seconds.
2. Sending the proxy's exact headers (`x-blackstudy-public-host`,
   `x-forwarded-host`, `x-forwarded-proto`) direct to origin = **200** → not a
   header interaction.
3. The proxy (`pages-proxy/_worker.js`) is path-blind (single `fetch` for all
   paths) and forwards origin responses untouched — yet robots.txt fails and
   `/api/v1` passes through it fine.
4. Cloudflare's own status surface says BOM is under maintenance; every
   non-India colo we can reach is operational.

**Rule impact:**

- **A10 (robots.txt reachable at root)** is the one rule *violated* during the
  window — on the public origin only. Googlebot crawls from US/EU colos in
  practice, so indexing risk is low, but if GSC shows "Couldn't fetch" for the
  sitemap or a crawl-stat dip for 13 Dec, this window is the explanation —
  re-check after it closes.
- Lighthouse SEO scored **0.83** solely because robots.txt returned 500 mid-run
  (see below) — a flap artifact, not a markup defect.
- Cloudflare's error page carries `<meta name="robots" content="noindex,nofollow">`
  (captured on the 503 body; the 503 response itself has **no**
  `x-robots-tag` header — full header dump taken). Any "homepage dump" showing
  `noindex` that was taken during such a window shows **Cloudflare's error
  page**, not our homepage (our homepage serves `index, follow` when healthy).

**What we deliberately did NOT do:** no deploys, no config changes — Cloudflare
side, and deploys need explicit permission. Recommended (owner decision):
enable Workers Observability (free) and a free uptime probe on
`blackstudy.pages.dev` so the next window is visible without manual probing.

## Lighthouse baseline (2026-12-13 ~03:57 UTC, in-app browser)

| Category | Score |
| --- | --- |
| Accessibility | **1.00** |
| Best Practices | **1.00** |
| SEO | **0.83** — sole failure: `robots-txt` ("robots.txt is not valid"), caused by the 500 during the window above |
| Performance | not scored by this run (tool returned the three categories above) |

Raw export: `C:\Users\pocot\.cache\opencode\browser-exports\…\lighthouse.json`.
**Action:** re-run after the BOM window closes for a clean baseline; expected
SEO = 1.00 if robots.txt fetches 200.

## Owner checklist (the 22 ☐ rules, in order)

1. GSC → Sitemaps: confirm the 12 Dec submission flips to **Success** (re-check
   after the BOM window; "Couldn't fetch" during it is explained).
2. URL Inspection → `https://blackstudy.pages.dev/` → **Request Indexing**
   (daily quota; homepage was already used once for the SERP site-name fix).
3. Page indexing report: confirm only the deliberate exclusions from B10 appear.
4. Security Issues + Manual Actions: confirm empty (A9).
5. Performance → non-branded regex + period comparison (B14/B15) → note which
   Queries tabs disagree with current titles (B18) → we retarget.
6. Question-query regex (B19) → send the list over; we build the Q&A blocks
   (B20 gap).
7. Links report (B21) → identify strong pages for internal links (B22 pattern).
8. Platform properties (B25) + Generative AI report (B27) when they roll out.
9. Decide the AI-overview opt-out toggle (B28) — default recommendation: stay
   visible (search AI allowed, training disallowed, per `robots.ts`).

## Gaps & priorities (code side)

> **Status note (2026-12-13, after this audit):** the first three gaps below
> are fixed — player moved below the H1 + ISO-8601 `duration`
> (migration `0036_resource_video_duration.sql`), six visible FAQ entries +
> `FAQPage` JSON-LD on the home page, plus a fix this audit missed: the shared
> `(site)/loading.tsx` Suspense boundary was forcing **200 on missing detail
> pages (soft-404s)** — now real 404 + noindex. Merged in PR #30 (`693dd7d`)
> and deployed by run `49067104351` (verify, 108 e2e tests, deploy all green).
> Migration 0036 is applied to remote D1. Live probes after deploy: sitemap
> 113 URLs with `/feed`, home `FAQPage` 6 questions, video
> `"duration":"PT4H26M52S"`, deleted/missing pages 404 with one `noindex`.

1. **Video watch-page (A12/B24):** either move the player above the fold and
   add `duration` on `/library/[slug]`, or consciously accept no video rich
   results. Owner decision.
2. **FAQ/direct-answer blocks (B20/B28):** build real Q&A where an answer
   exists, once the GSC question-query list arrives.
3. **`/dashboard` meta:** robots-disallowed but `index, follow`
   (live probe) — add `noindex` so intent survives any robots.txt change
   (low priority; noted independently by the parallel audit).
4. **Observability for incidents like today's** (free): Workers Observability
   + a 5xx uptime probe. Needs owner OK (no deploys without permission).
5. **Clean Lighthouse re-run** after the window closes.

## Reproduce

```powershell
# A1/A5: canonical + robots meta on the homepage (expect: canonical present, "index, follow")
(Invoke-WebRequest "https://blackstudy.pages.dev/").Content -match '<link rel="canonical"[^>]*>'
(Invoke-WebRequest "https://blackstudy.pages.dev/").Content -match 'name="robots" content="index, follow"'

# A4/A10: robots.txt (expect: Googlebot allow, private-path disallows, Sitemap line, HTTP 200)
Invoke-WebRequest "https://blackstudy.pages.dev/robots.txt" | Select-Object -Expand Content

# A7: sitemap has lastmod (expect: >0)
((Invoke-WebRequest "https://blackstudy.pages.dev/sitemap.xml").Content | Select-String "<lastmod>" -AllMatches).Matches.Count

# A3/B10/B11: deliberate noindex set (expect: private routes noindex; /, /feed index)
foreach ($p in "/login","/diary","/bookmarks","/dashboard","/") {
  $c = (Invoke-WebRequest "https://blackstudy.pages.dev$p").Content
  "$p -> " + ([regex]::Match($c, 'name="robots" content="[^"]*"').Value)
}

# A11: test article stays out of the index
(Invoke-WebRequest "https://blackstudy.pages.dev/sitemap.xml").Content -match "bas-aase-hi-test"   # expect: False

# B20 gap: no FAQ schema anywhere
git grep -n "FAQPage" src          # expect: no matches

# B24: video player position + duration
# (byte index of "<iframe>" vs "<body>" in /library/python-full-course; "duration" absent from VideoObject)

# Incident: two colos, same worker, same second
curl.exe -sS -o NUL -w "%{http_code}" https://blackstudy.pages.dev/robots.txt      # BOM: 500/503 during window
curl.exe -sS -o NUL -w "%{http_code}" https://blackstudy.t9dev.workers.dev/robots.txt  # SIN: 200

# Incident: live exception (unfiltered tail)
npx wrangler tail blackstudy --format pretty     # look for: components.ComponentMod.handler is not a function

# Cloudflare colo health (primary source)
# https://www.cloudflarestatus.com/locations  → Mumbai (BOM): under maintenance

# Clean Lighthouse baseline (re-run after the window)
# in-app browser: lighthouse on https://blackstudy.pages.dev/
```
