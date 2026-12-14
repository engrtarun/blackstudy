# BlackStudy Database Architectural Decision Log

**Created:** 2026-12-12
**Companions:** [`database-lld-audit.md`](./database-lld-audit.md) · [`database-lld-tracker.md`](./database-lld-tracker.md)

This log records the architectural decisions that keep resurfacing so they are decided once. The entries below were **prepared by the audit**; none has been approved by the project owner yet. A decision becomes binding only when its status changes from `Proposed` to `Accepted`, and only an `Accepted` decision should be used to reject an alternative in review.

Status values: `Proposed` · `Accepted` · `Superseded` · `Rejected`. No entry is `Accepted` today.

---

### DEC-001 — Keep D1 as the relational system of record
- **Date:** 2026-12-12
- **Problem:** Should the project migrate to another database (Postgres/Turso/Durable Objects) while auditing?
- **Alternatives:** (a) keep D1; (b) move to a SQLite-compatible hosted DB; (c) Postgres via Hyperdrive; (d) SQLite-backed Durable Objects.
- **Selected approach (proposed):** (a) keep D1, fix the storage and batching practices around it.
- **Why:** The workload is small, read-heavy relational data; D1 is already deployed, free-tier compatible, integrates with Workers, and the schema is healthy. Migration would be a large risk with no demonstrated benefit (`database-lld-audit.md` §17).
- **Trade-offs:** Single-threaded per database, 500 MB Free cap, 50 queries per invocation on Free, no interactive transactions. These are managed by R2 offload, batching and query consolidation.
- **Relevant LLD IDs:** LLD-012, LLD-015, LLD-032
- **Verification status:** Not applicable (architectural baseline). Revisit if measured load exceeds the Free limits.

### DEC-002 — Where binary media lives
- **Date:** 2026-12-12
- **Problem:** Media bytes and diary covers are stored in D1 (`media_uploads.data_base64`, `diary_book_settings.cover_data_base64`).
- **Alternatives:** (a) R2 object storage; (b) existing ImageKit/Cloudinary integration; (c) keep D1 with hard quotas; (d) GitHub/jsDelivr archive (public approved files only).
- **Selected approach (proposed):** (a) R2 for bytes with D1 metadata; if R2 cannot be enabled without a payment method (UNVERIFIED), fall back to (b) for public images plus (d) for approved PDFs, and strict quotas for everything else. Diary covers move out first.
- **Why:** Official Cloudflare guidance assigns object storage and user-generated content to R2, and the Free database cap is 500 MB. D1 is the OLTP database for the whole app; filling it stops every write.
- **Trade-offs:** New binding and credentials; DB↔object consistency (deletion/orphans) must be handled; R2 availability under the ₹0/no-card constraint must be checked first.
- **Relevant LLD IDs:** LLD-012, LLD-014, LLD-001
- **Verification status:** Open. Need to confirm R2 eligibility on the account without a card.

### DEC-003 — Migration source of truth
- **Date:** 2026-12-12
- **Problem:** `migrations/meta/_journal.json` stops at 0013, snapshots at 0012, but 35 migrations exist. `bun run db:generate` is unsafe.
- **Alternatives:** (a) re-baseline the Drizzle snapshot/journal after 0034; (b) disable `db:generate` and write reviewed SQL migrations only; (c) use `drizzle-kit pull` from a database as the source; (d) `drizzle-kit push` (rejected for production).
- **Selected approach (proposed):** (a) if the team wants ORM-generated diffs, otherwise (b). Both require a proven fresh-database replay and an empty `generate` diff before being trusted.
- **Why:** The current metadata no longer describes the schema; continuing to generate from it risks duplicate or destructive DDL.
- **Trade-offs:** Re-baselining is a delicate one-time operation and old metadata must be archived. Handwritten SQL is more explicit but slower and easier to get wrong without review.
- **Relevant LLD IDs:** LLD-032, LLD-037
- **Verification status:** Open. Needs a throwaway-DB replay test.

### DEC-004 — Atomicity strategy for multi-statement writes
- **Date:** 2026-12-12
- **Problem:** Several flows (contribution approval, collaborator sync, credential changes, shared-diary invites) span multiple statements without a transaction.
- **Alternatives:** (a) `db.batch()`; (b) compensating writes (current); (c) SQLite-backed Durable Object; (d) accept the risk.
- **Selected approach (proposed):** (a) for dependent writes, combined with guarded `UPDATE ... WHERE ... RETURNING` claims and idempotent deterministic ids.
- **Why:** D1 rejects `BEGIN`/`COMMIT` and officially documents `batch()` as one atomic SQLite transaction. It also counts as one query against the invocation limit.
- **Trade-offs:** A batch cannot branch on a read result, so statements must be idempotent; errors are reported for the whole batch.
- **Relevant LLD IDs:** LLD-008, LLD-009, LLD-010
- **Verification status:** Open. Driver support verified in `node_modules/drizzle-orm/d1/driver.d.ts`.

### DEC-005 — Admin identity model
- **Date:** 2026-12-12
- **Problem:** The admin panel uses one shared password and the audit ledger cannot say who acted.
- **Alternatives:** (a) keep the shared password and add a typed operator label; (b) per-admin accounts with roles and sessions; (c) Cloudflare Access in front of `/admin`.
- **Selected approach (proposed):** (a) now, (b) when more than one operator needs access. (c) is a future option if the panel is exposed beyond its current single operator.
- **Why:** Attribution is the actual gap; per-admin accounts are a bigger change than the current team needs.
- **Trade-offs:** A label is self-declared and not authenticated. Per-admin accounts add a table and a session lifecycle.
- **Relevant LLD IDs:** LLD-002, LLD-003
- **Verification status:** Open.

### DEC-006 — Search strategy
- **Date:** 2026-12-12
- **Problem:** Search uses leading-wildcard LIKE across many columns.
- **Alternatives:** (a) keep LIKE and escape wildcards; (b) FTS5 trigram; (c) FTS5 unicode61; (d) external search service (not ₹0-friendly).
- **Selected approach (proposed):** (a) now; evaluate (b) when the measured search cost or catalog size justifies it. (c) does not support substring matching, so it is not equivalent.
- **Why:** Official D1 guidance suggests trigram FTS5 for arbitrary substring search, but FTS adds write cost and virtual tables block `wrangler d1 export` (an official export limitation), which conflicts with the backup plan. The current catalog is small.
- **Trade-offs:** LIKE stays O(n) per search; FTS adds storage, maintenance triggers and a backup workaround.
- **Relevant LLD IDs:** LLD-019, LLD-034
- **Verification status:** Open. Needs a measured search cost and an FTS prototype.

### DEC-007 — Handling duplicated/denormalized state
- **Date:** 2026-12-12
- **Problem:** `subjects.indexable` vs `indexing_status`; `resources.semester` vs `subjects.semester`; `paper_solutions.subject_id` vs the resource's subject; `calendar_item_checks.user_id` vs the item owner.
- **Alternatives:** (a) keep both and synchronize in code; (b) add triggers; (c) generated column/derive by join; (d) drop the copy.
- **Selected approach (proposed):** per case: (d) for `indexable` (make `indexing_status` authoritative, optionally generated) and `resources.semester`; (a) plus a reconciliation job for `paper_solutions.subject_id` until it can be derived; composite FK for `calendar_item_checks`.
- **Why:** Duplicated state without an enforcement mechanism drifts silently. Generated columns and FKs are enforced by the database; triggers are the fallback where a rebuild is not affordable.
- **Trade-offs:** Removing a column requires a table rebuild and code changes; joins cost a little read time; triggers add hidden write behaviour.
- **Relevant LLD IDs:** LLD-023, LLD-024, LLD-028, LLD-029
- **Verification status:** Open.

### DEC-008 — Private media serving contract
- **Date:** 2026-12-12
- **Problem:** Submission files are served unauthenticated from `/api/media/[id]`.
- **Alternatives:** (a) authenticate in the existing route; (b) signed R2 URLs; (c) separate private route; (d) keep UUID secrecy.
- **Selected approach (proposed):** (a) immediately, (b) if/when R2 lands. (d) rejected.
- **Why:** Access control must be explicit, and caching must be private for private content.
- **Trade-offs:** (a) adds an auth query per private read; (b) requires R2 credentials and signing.
- **Relevant LLD IDs:** LLD-001, LLD-012
- **Verification status:** Open.

### DEC-009 — Backup strategy
- **Date:** 2026-12-12
- **Problem:** Only 7-day Time Travel exists on the Free plan.
- **Alternatives:** (a) rely on Time Travel; (b) weekly `wrangler d1 export` to R2/GitHub artifact; (c) REST export on a schedule; (d) paid plan for 30 days.
- **Selected approach (proposed):** (a) + (b), with a quarterly restore test. (d) violates the current budget.
- **Why:** Official docs document export via Wrangler/REST; Time Travel is short and in-place.
- **Trade-offs:** Export artifacts must be stored, rotated and protected (they contain user data); a running export blocks other database requests (official limitation).
- **Relevant LLD IDs:** LLD-034
- **Verification status:** Open.

### DEC-010 — Mandatory audit events
- **Date:** 2026-12-12
- **Problem:** Only some privileged actions are audited.
- **Alternatives:** (a) audit everything privileged; (b) audit only destructive actions; (c) audit nothing and rely on logs.
- **Selected approach (proposed):** (a): every create/update/delete/badge/role/session/credential/media/diary view on admin or moderation paths, with before/after metadata where useful.
- **Why:** The audit is cheap (one row), and partial coverage creates false confidence.
- **Trade-offs:** One extra write per admin action; metadata must never include secrets or diary bodies.
- **Relevant LLD IDs:** LLD-003, LLD-002
- **Verification status:** Open.

### DEC-011 — Resource identifier formats
- **Date:** 2026-12-12
- **Problem:** Approved contributions get `contribution-<uuid>` ids, but admin forms require UUIDs.
- **Alternatives:** (a) accept both formats; (b) migrate existing ids to UUIDs; (c) make all ids prefixed.
- **Selected approach (proposed):** (a) now, (b) for new rows (generate a plain UUID and store it in `published_resource_id`). Existing URLs keep working.
- **Why:** Changing existing primary keys would break every stored link and FK; accepting both is a small validation change.
- **Trade-offs:** Two id shapes coexist; validators must stay consistent.
- **Relevant LLD IDs:** LLD-038
- **Verification status:** Open.

### DEC-012 — Retention windows
- **Date:** 2026-12-12
- **Problem:** Several tables grow without pruning.
- **Alternatives:** (a) explicit windows per table in the weekly cron; (b) keep everything; (c) archive to R2 before deleting.
- **Selected approach (proposed):** (a) with these defaults: notifications 180 days (read) / 365 (unread), OAuth codes 1 day after use/expiry, IndexNow sent/failed 90 days, revoked tokens 30 days, search telemetry 90 days, admin audit 180 days, rate limits 2 days. Media follows DEC-002.
- **Why:** Keeps the database bounded and the admin views fast while preserving what is needed for moderation and recovery.
- **Trade-offs:** Deleted rows are gone; legal/moderation needs must be checked before enabling.
- **Relevant LLD IDs:** LLD-039, LLD-014
- **Verification status:** Open.

### DEC-013 — Index policy
- **Date:** 2026-12-12
- **Problem:** Indexes have been added per column in the past, including one on the wrong column (`rate_limits.updated_at`).
- **Alternatives:** (a) add indexes only with an `EXPLAIN QUERY PLAN` before/after; (b) add for every filter column; (c) no indexes beyond keys.
- **Selected approach (proposed):** (a).
- **Why:** Official D1 guidance; indexes cost writes and storage, and only help when the plan uses them.
- **Trade-offs:** Slower to adopt; requires measuring.
- **Relevant LLD IDs:** LLD-018, LLD-020
- **Verification status:** Open.

### DEC-014 — Keep the Worker + Pages proxy topology
- **Date:** 2026-12-12
- **Problem:** Should the deployment topology change as part of the database work?
- **Alternatives:** (a) keep; (b) move to Pages Functions; (c) custom domain directly on the Worker.
- **Selected approach (proposed):** (a) keep. The proxy exists to give a clean `pages.dev` origin and already forwards the public host.
- **Why:** Out of scope for a database audit and working.
- **Trade-offs:** One extra hop and a host-rewriting layer.
- **Relevant LLD IDs:** None
- **Verification status:** Verified as the current deployment shape; no change proposed.

### DEC-015 — Foreign-key dependence and offline scripts
- **Date:** 2026-12-12
- **Problem:** The app relies on D1's default FK enforcement, but plain SQLite connections default to off.
- **Alternatives:** (a) keep relying on D1 and require `PRAGMA foreign_keys=ON` in every offline script; (b) stop relying on cascades and delete children explicitly.
- **Selected approach (proposed):** (a), with the pragma documented for maintenance scripts and tests.
- **Why:** D1 officially enforces FKs by default; explicit child deletes would multiply queries and failure modes.
- **Trade-offs:** Any script using raw `sqlite3` must set the pragma or it can create orphans.
- **Relevant LLD IDs:** LLD-025
- **Verification status:** Verified fact about D1; documentation action pending.
