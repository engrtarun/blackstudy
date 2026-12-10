# CDN sync: D1 → blackstudy-resources → jsDelivr

How approved content reaches the CDN, and how D1 stays the only place a human
ever writes.

## 1. The one rule

**D1 is the source of truth. GitHub is a generated artifact.**

- Humans write **only** through the site (submission form, admin review).
- `blackstudy-resources` is produced by an export job. Nobody edits it by hand.
- If you find yourself correcting a JSON file on github.com, the fix belongs in
  D1 — the next export would overwrite your edit anyway.

## 2. The pipeline

```
submitContribution()                     src/lib/actions/contributions.ts
        │  (Turnstile + rate limit)
        ▼
contributions        status = "pending"          ┐
        │                                        │ D1 — humans write here
        │ admin review (approve / reject)        │ only
        ▼                                        │
resources + subjects   status = "published"      ┘
        │
        │  export job (below)
        ▼
blackstudy-resources  subjects/<slug>.json  +  index/subjects.json
        │  validate → commit → push
        ▼
jsDelivr              cdn.jsdelivr.net/gh/blackstudy/blackstudy-resources@<ref>/…
        │
        ▼
browser                fetched directly — 0 Worker requests, 0 D1 reads
```

Contributions that stay `pending` or get `rejected` never leave D1.

Published articles have their **own lane and their own repo**: `bun run
sync:articles` mirrors them into `blackstudy-articles` as markdown with full
frontmatter (section 8). Nothing on the site reads that back — it exists so
that one approval in admin is durably saved to git. Only
`status = 'published'` rows are exported, the same bar the site's own reader
uses.

## 3. Export algorithm

Runs against the working clone at `blackstudy-cdn/blackstudy-resources`.

1. **Read D1** (read-only, `--remote`):

   ```sql
   SELECT * FROM subjects ORDER BY programme, semester, name;
   SELECT * FROM resources WHERE status = 'published' ORDER BY slug;
   ```

2. **Group** resources by `subject_id`, attach to their subject.
3. **Map** D1 columns to manifest keys (appendix A).
4. **Write** `subjects/<slug>.json` — stable key order, LF, trailing newline.
5. **Delete orphans**: any `subjects/*.json` whose slug no longer exists in D1
   (or whose subject is no longer exportable) is removed. **This is the only
   mechanism by which a deletion reaches the CDN** — without it, removed
   content stays live forever.
6. **Validate**: `npm run validate`. On failure, stop. Nothing is committed,
   nothing is pushed, D1 is untouched.
7. **Index**: `npm run index`.
8. **Commit and push only if** `git status --porcelain` is non-empty.

Articles and PDFs do **not** ride this export — they have their own scripts
(`archive-articles.mjs`, `archive-pdfs.mjs`) and their own repos, so a failure
in one lane never blocks another (sections 7 and 8).

### Idempotency

Running the export twice with no D1 change must produce a byte-identical tree,
otherwise every run dirties the working tree and creates empty commits.

- `updatedAt` is **computed**, never `new Date()`:
  `max(subject.updated_at, max(resources.updated_at))`
- No `generatedAt` wall-clock field anywhere.
- Deterministic key order and sorting (already enforced by `build-index.mjs`).
- The article lane follows the same rule (section 8): frontmatter timestamps
  come from the row, never the clock.

### Freshness signal

`subjects.updated_at` is bumped by **every** write to the subject *or* any of
its resources, through `touchSubject()` in `src/db/queries.ts`. All five
writers that touch `resources` call it — contribution approval, admin create,
admin edit, admin delete and the featured toggle — so the subject row alone
carries the signal even though the export computes `updatedAt` as the max of
the subject and its resources.

This is load-bearing, not decoration. The subject page compares that manifest's
`updatedAt` against the subject row it already loaded and falls back to D1
whenever D1 is ahead. That is what makes "a maintainer approved this a minute
ago" appear immediately instead of waiting out jsDelivr's 12-hour branch cache,
and it costs nothing because the subject row is already in hand. A writer that
forgets the bump would pass the comparison and serve a manifest that no longer
matches D1.

The link audit deliberately does not call it: it only rewrites `linkStatus` and
`lastVerifiedAt`, neither of which the subject page reads, and bumping there
would pull every page back to D1 once a week for data nobody displays.

### The second guard: the catalog index

`index/subjects.json` feeds two more readers — the `/subjects` directory and
`/courses/<programme>` — and neither has a subject row in hand to compare
against. They run one aggregate instead:

```sql
SELECT max(updated_at), count(*) FROM subjects;
```

The index is usable only when `max(updated_at) <= contentUpdatedAt` **and**
`count(*) == subjectCount`. The first half is the same argument as the subject
page: any write since the export moves the maximum past the stamp the export
recorded. The second half exists because `max` alone cannot see a deletion —
removing a subject can only lower the maximum, so a deleted row would pass the
comparison and leave a ghost on the directory until the next export.

Both conditions are computed from a single row, which is the point: the query
this replaces joins every subject to its resources and groups them. One row
instead of one row per subject, at any catalog size.

### Which reader uses which guard

| Reader | CDN file | Guard |
|---|---|---|
| `/subjects/[slug]` | `subjects/<slug>.json` | manifest `updatedAt` vs the subject row already loaded — free |
| `/subjects` | `index/subjects.json` | `max(updated_at)` + `count(*)` — one row |
| `/courses/<programme>` | `index/subjects.json` | same one row |
| `/courses`, `/`, `sitemap.xml`, `llms.txt`, `/api/v1/programmes`, `/api/v1/universities`, the MCP catalog | `index/subjects.json` | same one row |

The last row is `listProgrammeSummaries` and `listUniversitySummaries`. Both
scan every subject — the first with a correlated `count(*)` per row, which is
the most expensive query in the catalog — and both aggregate into maps whose
lists are all re-sorted before they are returned. That re-sorting is what makes
them safe to feed from the CDN: nothing about their output depends on the order
rows arrive in, so the index's grouping by programme cannot leak through.

**One value does differ, in the safe direction.** `lastUpdated` comes from a
subject's `updatedAt`, and the index carries the export's `max(updated_at,
resources…)` rather than the subject row's own stamp. So on the CDN path it can
be *newer* than the D1 path returns — never older. Measured on the current
catalog: 21 subjects identical, 9 newer, 0 older. "Last updated" that says
today when the row itself was touched last week is the more accurate answer
anyway, and the case where it would be wrong — D1 moved after the export — is
exactly what the guard catches and sends back to D1.

`listPublicSubjects` stays on D1: it takes filters and a page size, so the rows
it returns are already bounded, and turning it into an in-memory filter over
the index would trade an indexed query for a scan of a JSON body on every API
call.

`getCatalogFilterOptions` also stays on D1, for a different reason. It runs
four `SELECT DISTINCT` scans; three of them could be derived from the index,
but the fourth reads `resources.academic_year`, which the manifest deliberately
does not export because it is exam-specific. Splitting the function so three
quarters of it came from the CDN and one still needed a query would cost more
complexity than the four scans it saves — it returns a handful of distinct
values, so its cost is a scan, not a transfer. Revisit it if the catalog grows
to the point where those scans show up in the bill.

Neither guard can strand a page: a failed fetch, a rejected shape or a failing
comparison all return null and the original D1 query runs unchanged.

## 4. When it runs

| Phase | Trigger | Status |
|---|---|---|
| **1** | `bun run sync:cdn`, run by hand after approving content | shipped first — no secrets, no CI |
| **2 — now** | `.github/workflows/sync-cdn.yml`: every 6 h (`17 */6 * * *`) and on `workflow_dispatch` | one implementation — CI runs the same script the maintainer runs |
| **3 — deferred** | On admin approve, dispatch the workflow (needs a PAT in the Worker) | minutes-level freshness; only worth it if 6 h ever feels slow |

Phase 2 is GitHub Actions rather than the site's own cron because the export
needs two things the Worker does not have: push credentials for the archive
repositories, and a long-running `git` client. The runner has both — the SSH
key lives in `CDN_PUSH_KEY`, the Cloudflare token in the existing
`CLOUDFLARE_API_TOKEN` — and nothing in the Worker changes, so no deploy is
involved in running or fixing the sync.

A run with nothing to do exits at the script's own "no changes" check: one
runner spin-up, no empty commits, no push. The schedule is therefore cheap
enough to keep even when content is idle.

**Not** the 5-minute publish tick. 2000 files churn per run is git noise for
content that jsDelivr caches for 12 hours anyway.

## 5. How D1 stays clean

1. **Single write path.** Form → `contributions` → admin review → `resources`.
   No direct SQL edits, no GitHub edits. Two write paths is how D1 and the CDN
   drift apart.
2. **Only `published` exports.** Unpublishing a resource in admin removes it
   from the CDN on the next export (subject to cache). No separate "hide from
   CDN" switch to forget about.
3. **Orphan deletion** (step 5 above). Deletions must propagate, or D1 says
   "gone" while the CDN says "here".
4. **Validation gate.** Invalid data cannot be pushed; CI re-runs
   `npm run check` so a hand-edited manifest fails the build.
5. **Drift check.** `sync --check` regenerates into a temp dir and diffs. Any
   difference means someone edited the repo by hand — fail loudly.
6. **No mirrored fields.** D1 never stores a CDN URL per resource. The URL is
   derived from `slug`; a stored copy is a second thing to keep in sync.
7. **`updated_at` discipline.** Every write bumps it, via `touchSubject()` for
   anything under a subject. A row that changes without a bump is invisible to
   the export *and* to the freshness guard, which is how stale CDN content
   would reach a reader.

## 6. Freshness: pointer in D1, content on the CDN

jsDelivr caches branch URLs (`@main`) for up to 12 hours. That is too slow for
"admin approved this just now", and re-rendering from D1 would defeat the
purpose.

**Solution — D1 holds a pointer, not the content:**

```
D1 site_meta.cdn_ref = "content-2026-12-09T1430Z"     ← small, always fresh
                              │  read during SSR (already a Worker request)
                              ▼
cdn.jsdelivr.net/…/blackstudy-resources@content-2026-12-09T1430Z/subjects/dbms.json
                              ▲
                              │  immutable, cached ~forever — best hit rate
```

Export order matters: **push the repo first, create the tag, then update
`cdn_ref` in D1.** The pointer must never reference a ref that does not exist.

Old tags are never deleted — jsDelivr keeps serving them, so pruning the git
refs would not break anything, and keeping them is free.

### Purge on push — shipped, pointer deferred

The pointer above removes the 12 h lag without touching the CDN's cache
policy; purge does the opposite — same content, cache invalidated on demand.
Both are live-verified facts about this CDN (2026-12-09):

- `GET https://purge.jsdelivr.net/gh/<owner>/<repo>@main/<path>` returns
  `{"status":"finished"}` and clears both providers (Cloudflare + Fastly).
- Branch URLs (`@main`) are the purgeable kind; commit-hash URLs are not.
- A path the CDN never cached returns 404 from GitHub's absence as soon as
  the repo drops it — deletions propagate the same way updates do.

Every sync script calls `purgeChanged()` (`scripts/lib/purge.mjs`) **after a
successful push, for the paths that actually changed** — an idle run purges
nothing. Purge is freshness, never correctness: the bytes are already on
GitHub (and verified, where verification applies) when it runs, so a failed
or throttled call logs a warning and the run still ends green. Measured
effect: repository and reader agree in seconds instead of 12 hours, which is
the whole point of section 1's one-rule — one truth, seen the same way
everywhere.

## 7. PDFs are a different lane

A PDF is a binary; D1 holds one today only because nothing else was built yet.

**Decided 2026-12-09 — all approved files go public.** Papers *and* answer
keys archive to the public `blackstudy-pdfs` repo and serve from jsDelivr.
The exposure change is honest and small: today a file is reachable only by an
unguessable `/api/media/<uuid>` URL (the route already sends
`Cache-Control: public, immutable`), afterwards the repo tree is browsable.
For study material meant to spread, that is the right trade — and it is what
lets D1 lose the blobs entirely.

| Stage | Where the bytes live | Lifetime |
|---|---|---|
| Staged (upload → admin review) | D1 `media_uploads.data_base64` (≤ 1 MiB) | until approved or rejected |
| Archived (approved) | `blackstudy-pdfs` → jsDelivr, permanent | forever — GitHub is the storage; jsDelivr serves `@main` while the repo has the path (verified: a path the repo drops 404s once the cache re-reads GitHub) |
| Rejected | deleted with the contribution row | never stored twice |

**The archive step, in order — verification before deletion.** Implemented by
`scripts/archive-pdfs.mjs` (`bun run sync:pdfs`), which runs in the same
scheduled workflow as the manifest export:

1. Select approved contributions' PDFs whose blob is still in D1 (the same
   approval bar the site uses; nothing pending or rejected ever appears).
   Today that set is **empty** — the pipeline is idle until the first
   approved contribution with a file — and an empty set exits 0 for free.
2. Write `subjects/<subject-slug>/<kebab-name>.pdf` into `blackstudy-pdfs`,
   committing and pushing. Naming follows that repo's README: kebab-case
   ASCII, one folder per subject, no history rewrites. A collision with
   different content gets a deterministic `-<sha8>` suffix rather than an
   overwrite; a subjectless or non-PDF row is skipped with a warning and its
   blob stays put.
3. Fetch the file back from `raw.githubusercontent.com` and compare SHA-256
   with the blob. Only a match counts as archived. A push that "succeeded"
   but does not round-trip is exactly the failure that must not delete an
   original.
4. Clear `data_base64` to `''` **and set `url` to the jsDelivr path**, in one
   UPDATE guarded by the exact byte length that was verified — if anything
   rewrote the row between read and clear, the condition fails and the blob
   survives. **The row stays** (id, mime, filename, size). Rows are records;
   only the bytes were staged.
5. If verification fails the blob stays, the run exits non-zero (CI shows it),
   and the next run retries.

**Serving needed no new code.** The media route already implements the rule
"blob empty → 302 to `url`" for externally-hosted files (it has, since the
provider column existed) — the archive just points `url` at
`cdn.jsdelivr.net/gh/blackstudy/blackstudy-pdfs@main/subjects/<slug>/<file>.pdf`.
So `/api/media/<id>` stays the permanent link, every existing reference keeps
working, and this lane shipped with **no route change, no migration and no
deploy**. One honest consequence of a stored URL: if a file is later replaced
by a renamed one (README rule 2), the old `url` resolves until the CDN
re-reads GitHub and then 404s — replacement must update the row's `url` in
the same run (no such file exists yet; the pipeline is idle).

### Site-owned exam PDFs share the repo, not the pipeline

The four pinned exam documents (two date sheets, the DBMS question paper and
its answer key) also live in `blackstudy-pdfs` — `exams/<file>.pdf` for
programme-wide sheets, `subjects/<slug>/<file>.pdf` for subject-scoped ones —
and **nothing** keeps a copy in `public/` any more. The site is a gateway, not
a second storage:

- `data/exams.ts` pins `archivePath` + `sha256` for each document; those pins
  are the contract.
- `GET /exams/<file>.pdf` (the URL every link, test and bookmark already
  uses) and `/api/download/<file>` both resolve through
  `readArchivedExamPdf()` in `lib/exam-documents.ts`: fetch from jsDelivr,
  **compare SHA-256 with the pin, refuse on mismatch** (502, never a wrong
  PDF), cache the verified bytes at the edge.
- `ETag` is the pin itself, so a browser holding the exact bytes gets a 304
  with zero CDN traffic.

The reader's view is byte-identical to the old static files (same-origin,
inline, nosniff), while the repository holds exactly one copy of every PDF —
the duplication this section exists to prevent.

`resources.external_url` keeps pointing at `/api/media/<id>` — approvals,
the manifest, the library and every existing link keep working without a
migration.

| | Links / references | PDFs |
|---|---|---|
| Written by | Site form → admin | Site upload → admin |
| Stored in | D1 → `blackstudy-resources` | D1 (staged) → `blackstudy-pdfs` |
| Served by | jsDelivr | `/api/media/<id>` → jsDelivr redirect |
| Limits | ~none at this scale | staged ≤ 1 MiB in D1; archived ≤ 20 MB per jsDelivr's GitHub cap |

R2 remains the answer for anything that outgrows the 1 MiB stage or must
never be public (10 GB free, zero egress) — deferred until a file actually
needs it, per section 12.

## 8. Articles have their own lane and repo

`blackstudy-articles` is the archive; `blackstudy-articles` is a name a
visitor understands without reading anything first. When the archive outgrew
a folder inside the CDN repo (independent history — articles accumulate per
edit, manifests are regenerated), the lane moved to its own repo with its own
script: `bun run sync:articles` (`scripts/archive-articles.mjs`), run in the
same scheduled workflow.

**What one file looks like:** `<slug>.md` — YAML frontmatter (id, title,
slug, url back to the live page, author + username, collaborators with their
roles, summary, subject, tags, SEO fields, cover + gallery as absolute URLs,
series position, `createdAt` / `publishedAt` / `updatedAt`) plus the markdown
body exactly as published.

**Rules (enforced, not aspirational):**

1. **Published only** — `WHERE a.status = 'published'`, the same bar
   `getArticleBySlug` applies. Drafts, pending, scheduled and rejected rows
   never leave D1.
2. **Filename-safe slugs** — anything that fails `^[a-z0-9][a-z0-9-]*$`
   aborts the run rather than writing a path separator into a repo.
3. **Orphan deletion** — an unpublished or deleted article loses its file on
   the next run, so removed content cannot stay archived.
4. **Idempotent** — timestamps come from the row, never the clock;
   engagement counters (viewCount) are deliberately not exported because they
   change without the content changing. Unchanged article → byte-identical
   file → idle run exits 0 for free.
5. **The README index is generated** between `BEGIN:INDEX` / `END:INDEX`
   markers — table newest-first, regenerated every sync, prose around it left
   to the maintainer.
6. **Purely additive** — unlike the PDF lane there is no D1 write-back: a
   failed push costs archive freshness only, never content.

`--check` regenerates and fails on drift without pushing (the same gate the
manifest lane has). URLs: `github.com/blackstudy/blackstudy-articles` for
browsing, `cdn.jsdelivr.net/gh/blackstudy/blackstudy-articles@main/<slug>.md`
if a raw copy is ever needed.

## 9. Ebooks are built ahead of the feature

The ebooks feature has not shipped — there is no `ebooks` table in D1 — but
the lane exists today so the first published ebook needs no new script, no
new workflow step and no new repo. This is the articles experience applied
in advance: every lesson from section 8 (published-only, filename-safe
slugs, orphan deletion, row-derived timestamps, generated README index,
purely additive) is already encoded in `bun run sync:ebooks`
(`scripts/archive-ebooks.mjs`), mirroring to `blackstudy-ebooksHUB`.

**What one file will look like:** `<slug>.md` — YAML frontmatter (id, title,
slug, url back to the live page, author + username, summary, tags,
`createdAt` / `publishedAt` / `updatedAt`) plus the markdown body exactly as
published.

**Rules (same six as section 8, plus one budget rule):**

1. **Published and free only** — `WHERE status = 'published' AND access =
   'free'`. Drafts and scheduled rows never leave D1, and the paid filter is
   a budget rule, not a style rule: BlackStudy ships on a ₹0 budget, so no
   paid content may ever land in a public repository. The export selects it
   out rather than trusting a later filter.
2. **Filename-safe slugs** — `^[a-z0-9][a-z0-9-]*$` or abort.
3. **Orphan deletion** — unpublishing removes the file on the next run.
4. **Idempotent** — timestamps from the row, never the clock; no engagement
   counters in the SELECT.
5. **Generated README index** between `BEGIN:INDEX` / `END:INDEX` markers.
6. **Purely additive** — a failed push costs archive freshness only.
7. **Size ceilings** — GitHub blocks files over 100 MiB (warns at 50 MiB);
   jsDelivr serves GitHub files only up to 20 MB. Keep markdown far below
   that; a rendered binary (EPUB/PDF) belongs in `blackstudy-pdfs` or a
   GitHub Release, never here.

**The missing-table guard:** before anything else the script reads
`sqlite_master` for `ebooks`. Absent → print
`ebooks table not in this database yet` and exit 0. A scheduled workflow
that fails every six hours for a feature nobody built would train everyone
to ignore red runs; green-with-a-note is the honest state.

`--check` behaves like the other lanes. URLs:
`github.com/blackstudy/blackstudy-ebooksHUB` for browsing; no jsDelivr URL
yet — nothing serves this repo, and when something does, purge it the way
`purgeChanged` does for articles.

## 10. Secrets

- **Local runs:** none new. Reads use the existing `wrangler d1 execute
  --remote` (OAuth); push uses the SSH key already on the machine.
- **CI (phase 2), GitHub Actions secrets on this repo:**
  - `CDN_PUSH_KEY` — the same SSH private key, for pushing to
    `blackstudy-resources`. Set once with `gh secret set CDN_PUSH_KEY` reading
    the file from disk; the value never appears in a command, a log or a
    commit.
  - `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` — already present (they
    are what `deploy.yml` uses); the export only reads D1 with them.
- **Deferred (phase 3):** a fine-grained PAT scoped to this repo's Actions
  (`actions: write`), stored with `wrangler secret put`, so an approval can
  dispatch the workflow. Never in chat, never in git, never in a workflow
  file.

## 11. Failure modes

| Failure | Result | Recovered by |
|---|---|---|
| Validation fails | Nothing pushed; D1 unchanged | Fix D1, re-run |
| Push fails | D1 has content the CDN lacks | Page still renders from D1; re-run export |
| Row edited without `updated_at` bump | Export misses the change | Rule 7; drift check catches it |
| Hand-edit on github.com | Next export overwrites it | Drift check flags it first |
| jsDelivr slow to reflect `@main` | Up to 12 h stale | Section 6 pointer removes this entirely |

## 12. Rollout

1. ✅ Export script + `bun run sync:cdn` (manual)
2. ✅ Scheduled sync in GitHub Actions (`.github/workflows/sync-cdn.yml`)
3. ✅ Article archive lane (`blackstudy-articles`, `bun run sync:articles` —
   section 8)
4. ✅ PDF archive lane (`bun run sync:pdfs`, same workflow — section 7;
   idle until the first approved contribution carries a file)
5. Drift check in CI (`sync:cdn -- --check` on PRs that touch the script)
6. `cdn_ref` pointer (section 6) — kills the 12 h `@main` cache lag
7. On-approve dispatch (phase 3 above) — needs a PAT
8. R2 for uploaded PDFs (requires a deploy — ask first)

---

## Appendix A — field mapping

D1 column → manifest key. Anything not listed is deliberately not exported.

| `subjects` | manifest |
|---|---|
| `id` | `id` (React key on the directory and course pages) |
| `slug` | `slug` (must equal filename) |
| `name` | `name` |
| `code` | `code` |
| `programme` | `programme` |
| `university` | `university` |
| `semester` | `semester` |
| `academic_year` | `academicYear` (`"2026-27"`) |
| `description` | `description` |
| `syllabus_url` | `syllabusUrl` |
| `indexable` | `indexable` (course pages filter on it, the directory does not) |
| `indexing_status` | `indexingStatus` |
| `created_at` | `createdAt` |
| `max(updated_at, resources…)` | `updatedAt` |

The subject object is a complete mirror of the `subjects` row — all fourteen
columns — plus `resources`. It has to be: `getProgrammeOverview` returns whole
subject rows, so a partial mirror would either fail to type-check or quietly
drop a field the page renders.

| `resources` | manifest |
|---|---|
| `id` | `id` (paper solutions join onto it) |
| `slug` | `slug` (globally unique) |
| `kind` | `kind` |
| `title` | `title` |
| `description` | `description` |
| `external_url` | `url` |
| `youtube_id` | `youtubeId` |
| `channel` | `channel` |
| `chapter` | `chapter` |
| `topic` | `topic` |
| `syllabus_unit_id` | `syllabusUnitId` |
| `tags` (JSON text → parse) | `tags` (array) |
| `difficulty` | `difficulty` |
| `featured` | `featured` |
| `status` | `status` (always `published` after the filter) |
| `contributor_name` | `contributor` |
| `verification_status` | `verification` |
| `last_verified_at` | `lastVerifiedAt` |
| `licence` | `licence` |
| `copyright_status` | `copyrightStatus` |
| `link_status` | `linkStatus` |
| `link_checked_at` | `linkCheckedAt` (date or timestamp — D1 holds both) |
| `source_publisher` / `source_institution` / `source_author` | same names |
| `created_at` | `createdAt` (the page sorts newest-first with it) |
| `updated_at` | `updatedAt` |

Not exported: `subject_id`, `semester`, `university` — all three come from the
subject row the page already loaded, so copying them into every manifest would
only create a second thing to keep in sync — plus `recommendation_reason`,
`exam_type`, `academic_year` (integer, exam-specific), `max_marks`,
`next_review_at`, and every `contributions` row.

### What the subject page reads, and what it does not

`src/lib/cdn-manifest.ts` turns a manifest back into the `CatalogResource` the
page has always rendered. Only `resources` moves to the CDN: the subject row,
syllabus units, solved questions, paper solutions, articles and adjacent
subjects all still come from D1, because none of them is a bulk read.

The columns left out come back `null` in that mapping, with a comment saying
why. They are exam metadata and the review schedule — the subject page never
reads them, and `/library/[slug]` still queries D1 where they hold real values.
`linkStatus` and `linkCheckedAt` are exported even though this page ignores
them, because `link_status` is `NOT NULL` and a null would have to be invented.

Two guards keep the subject page's read honest:

- **Freshness.** The manifest is used only when its `updatedAt` is at least the
  subject row's `updatedAt`. `updatedAt` is the max of the subject and its
  resources at export time, so a subject edited after the last export trips the
  guard and the page reads D1. It costs nothing — the subject row is already
  loaded.
- **Shape.** A manifest whose `schemaVersion`, `slug` or resource fields do not
  match is rejected whole, not partially rendered.

Neither guard can strand the page: anything unexpected returns null and the
original D1 query runs.

### The catalog index reader

`/subjects` and `/courses/<programme>` do not load a subject row first — they
ask for every subject at once. They read `index/subjects.json` through
`fetchSubjectIndex()`, which reuses the same timeout, isolate cache, cooldown
and shape check as the manifest reader, and is guarded by the aggregate in
§3 rather than a per-subject comparison.

From there the two paths are deliberately indistinguishable:
`loadIndexableSubjects()` and `getSubjectsWithCounts()` return the same shapes
in the same order — the index entries are sorted back into SQLite's
`ORDER BY semester, name`, because the file is grouped by programme instead and
the two orders disagree on which subjects land in the first twelve of the
JSON-LD. Course pages additionally filter `indexable`, exactly as their D1
query always has.

> `recommendation_reason` is editorial text shown in the UI. It is omitted from
> v1 manifests because resource `description` carries the same job; if the UI
> proves it needs both, add it to the schema, the validator and this table in
> the same change.
