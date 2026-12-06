# Search Engine, AI Crawler & Cloudflare Monitoring Runbook

*Covers features #1, #2, #33, and #34 from the BlackStudy Search & AI Discovery specification.*

---

## 1. Monthly Google Search Console (GSC) Checklist

1. **Verification**: Set `GOOGLE_SITE_VERIFICATION` in Cloudflare Worker vars or verify via DNS TXT record.
2. **Sitemaps**: Submit `https://blackstudy.pages.dev/sitemap.xml` and inspect processed URL counts against live counts:
   - Static core pages
   - All courses (`/courses`, `/courses/bca`, `/courses/class-12-cbse`, `/courses/class-10-cbse`, plus DB programmes)
   - All 7 CBSE Class 12 pages (`/cbse/class-12/*`) & 3 CBSE Class 10 pages (`/cbse/class-10/*`)
   - Indexable D1 subjects (`/subjects/*`) and published non-broken/non-archived resources (`/library/*`)
   - Published articles & public creator profiles
3. **Indexing & Coverage Triage**:
   - Confirm filtered URLs (`/library?q=...`, `/articles?sort=...`, `/reviews?page=...`? — plain `?page=` stays indexable, query filters return `noindex, follow`) report *Excluded by `noindex` tag* instead of *Duplicate without user-selected canonical*.
   - Confirm thin subjects set to `noindex` / `temporarily_unavailable` / `not_eligible` stay out of sitemap until upgraded on `/admin/subjects/[id]`.
4. **Rich Results & Structured Data**:
   - Spot-check `LearningResource`, `Course`, `VideoObject`, `Article`, `ProfilePage`, and `BreadcrumbList` in Google Rich Results Test after schema updates.

---

## 2. Bing Webmaster Tools & IndexNow Verification

1. **Verification**: Set `BING_SITE_VERIFICATION` (`msvalidate.01`) or import directly from GSC.
2. **Sitemaps & IndexNow**:
   - Submit `/sitemap.xml` and `/feed.xml` / `/atom.xml`.
   - Set `INDEXNOW_KEY` (8–128 chars `[a-zA-Z0-9-]`), check `GET /indexnow-key.txt` returns HTTP `200` plain key text.
   - Monitor `/admin/seo` -> **IndexNow** table for `queued`, `sent`, or `failed` batches (`429` stays queued; `403` means key mismatch).

---

## 3. Cloudflare WAF & AI Crawl Control Verification (#2)

Robots directives (`src/app/robots.ts`) alone do NOT control Cloudflare Bot Fight Mode or Super Bot Fight Mode challenges.

1. **Verified Bot Allow-list**:
   - In Cloudflare Dashboard -> **Security -> WAF / Bots -> Bot Traffic / AI Crawl Control**:
     - Ensure **Verified Bots** (`cf.bot_management.verified_bot`) are **Allow / Bypass** for:
       - `Search Engine Optimization`: `Googlebot`, `Bingbot`, `DuckDuckBot`
       - `AI Search`: `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot`
       - `AI Assistant / User Fetch`: `ChatGPT-User`, `Claude-User`, `Perplexity-User`
     - Keep **AI Training crawlers** (`GPTBot`, `ClaudeBot`, `Google-Extended`, `CCBot`, `Bytespider`, `Applebot-Extended`, `meta-externalagent`) aligned with `AI_TRAINING_CRAWLERS` (`Disallow` by default unless explicitly opted in).
2. **Never Trust User-Agent Alone on Security Decisions**:
   - Use Cloudflare's ASN/rDNS-backed `cf.bot_management.verified_bot` OR validate client IPs against the official published CIDR JSON feeds tracked in `src/lib/crawler-verification.ts` (`OFFICIAL_CRAWLER_FEEDS`).
3. **Self-Audit & Daily Stats**:
   - Click **Run self-audit** on `/admin/seo` (or let weekly cron `/api/internal/cron` run `runCrawlerAccessSelfAudit`) to verify `/`, `/robots.txt`, `/sitemap.xml`, `/courses`, `/courses/class-12-cbse`, `/courses/class-10-cbse`, `/llms.txt`, `/api/v1`, `/feed.xml`, and `/atom.xml` all return HTTP `200` with clean MIME types and zero challenge pages or `X-Robots-Tag: noindex`.

---

## 4. Weekly Operations Cadence

1. **Automated (`/api/internal/cron` every Sunday 03:00 UTC)**:
   - Checks up to 8 due external links (one per host, SSRF-guarded, `404`/`410` -> `unavailable`).
   - Retries queued IndexNow batches.
   - Runs discovery self-audit into `crawler_daily_stats`.
   - Prunes `search_queries` telemetry older than 90 days.
2. **Manual Review (`/admin/seo` & `/admin/contributions`)**:
   - Inspect **Zero-result search gaps** to prioritize missing subjects, notes, or solved questions.
   - Inspect **Freshness & expiry alerts** when academic sessions pass `effectiveUntil` or exam sessions conclude.
   - Inspect **Content Quality Gate (`< 4/7`)** and **Duplicate Check** banners before approving contributions.
