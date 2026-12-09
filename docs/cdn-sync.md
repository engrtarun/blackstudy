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

### Idempotency

Running the export twice with no D1 change must produce a byte-identical tree,
otherwise every run dirties the working tree and creates empty commits.

- `updatedAt` is **computed**, never `new Date()`:
  `max(subject.updated_at, max(resources.updated_at))`
- No `generatedAt` wall-clock field anywhere.
- Deterministic key order and sorting (already enforced by `build-index.mjs`).

### Freshness signal

`subjects.updated_at` must be bumped by **every** write to the subject *or* any
of its resources. The export computes the manifest's `updatedAt` as the max, so
a resource edit alone still moves the signal — but the approval action should
bump the parent subject too, so admin listings reflect it.

## 4. When it runs

| Phase | Trigger | Why |
|---|---|---|
| **1 — now** | `bun run sync:cdn`, run by hand after approving content | No new secrets, no CI, nothing to deploy |
| **2** | Daily cron, reusing `/api/internal/cron` + `blackstudy-cron-scheduler` | Approval at 23:00 need not wait for the next hand-run |
| **3 — optional** | On admin approve, `ctx.waitUntil()` the export | Minutes-level freshness |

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
7. **`updated_at` discipline.** Every write bumps it. A row that changes
   without a bump is invisible to the export.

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

## 7. PDFs are a different lane

A PDF is a binary; D1 cannot hold one, and git is a poor host for one.

| | Links / references | PDFs |
|---|---|---|
| Written by | Site form → admin | Site upload (when built) |
| Stored in | D1 → `blackstudy-resources` | **R2** (recommended) or `blackstudy-pdfs` |
| Served by | jsDelivr | R2 public bucket URL |
| Limits | ~none at this scale | R2: 10 GB free, **zero egress**, no 20 MB cap |

Git-hosted PDFs pay for themselves badly: history bloats on every revision,
jsDelivr caps files at 20 MB, and a new upload is invisible for up to 12 hours —
the opposite of what a contributor flow needs.

`blackstudy-pdfs` stays available for curated, rarely-changing archival files.
Uploaded, frequently-revised PDFs belong in R2.

## 8. Secrets

- **Phase 1:** none. Reads use the existing `wrangler d1 execute --remote`;
  push uses the SSH key already on the machine.
- **Phase 2:** a fine-grained PAT scoped to `blackstudy-resources` only
  (`contents: write`), stored with `wrangler secret put`. Never in chat, never
  in git, never in a workflow file.

## 9. Failure modes

| Failure | Result | Recovered by |
|---|---|---|
| Validation fails | Nothing pushed; D1 unchanged | Fix D1, re-run |
| Push fails | D1 has content the CDN lacks | Page still renders from D1; re-run export |
| Row edited without `updated_at` bump | Export misses the change | Rule 7; drift check catches it |
| Hand-edit on github.com | Next export overwrites it | Drift check flags it first |
| jsDelivr slow to reflect `@main` | Up to 12 h stale | Section 6 pointer removes this entirely |

## 10. Rollout

1. Export script + `bun run sync:cdn` (manual) — **this is the next step**
2. Drift check in CI
3. Daily cron + `cdn_ref` pointer
4. R2 for uploaded PDFs (requires a deploy — ask first)

---

## Appendix A — field mapping

D1 column → manifest key. Anything not listed is deliberately not exported.

| `subjects` | manifest |
|---|---|
| `slug` | `slug` (must equal filename) |
| `name` | `name` |
| `code` | `code` |
| `programme` | `programme` |
| `university` | `university` |
| `semester` | `semester` |
| `academic_year` | `academicYear` (`"2026-27"`) |
| `description` | `description` |
| `syllabus_url` | `syllabusUrl` |
| `max(updated_at, resources…)` | `updatedAt` |

| `resources` | manifest |
|---|---|
| `slug` | `slug` (globally unique) |
| `kind` | `kind` |
| `title` | `title` |
| `description` | `description` |
| `external_url` | `url` |
| `youtube_id` | `youtubeId` |
| `channel` | `channel` |
| `chapter` | `chapter` |
| `topic` | `topic` |
| `tags` (JSON text → parse) | `tags` (array) |
| `difficulty` | `difficulty` |
| `featured` | `featured` |
| `status` | `status` (always `published` after the filter) |
| `contributor_name` | `contributor` |
| `verification_status` | `verification` |
| `last_verified_at` | `lastVerifiedAt` |
| `licence` | `licence` |
| `copyright_status` | `copyrightStatus` |
| `source_publisher` / `source_institution` / `source_author` | same names |

Not exported: `id`, `subject_id`, `semester` (redundant with the subject),
`recommendation_reason`, `exam_type`, `academic_year` (integer, exam-specific),
`max_marks`, `syllabus_unit_id`, `next_review_at`, `link_status`, `created_at`,
and every `contributions` row.

> `recommendation_reason` is editorial text shown in the UI. It is omitted from
> v1 manifests because resource `description` carries the same job; if the UI
> proves it needs both, add it to the schema, the validator and this table in
> the same change.
