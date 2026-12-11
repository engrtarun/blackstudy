# Security Review 0009 — Admin ops console, audited diary access

- **Change:** `/admin` gains an ops console (`/admin/ops`) that reads Cloudflare account, Pages, Workers, D1, R2, KV and 24-hour traffic data, plus live D1 row counts. A per-user detail page (`/admin/users/[id]`) adds role and badge changes, session and Creator-token revocation, admin-triggered password-reset email, profile cleanup, JSON export, and a reason-gated diary viewer. Every privileged read/write appends a row to `admin_audit_log`, surfaced at `/admin/audit` with CSV export and retention pruning.
- **Author / date:** Agent session, 2026-12-09
- **PR / commit:** working tree (not committed yet)
- **Areas touched:** 1 auth, 2 admin, 3 access, 4 data, 6 abuse, 9 configuration, 10 privacy
- **New external services / scripts:** Cloudflare control-plane API (read-only; Cache Purge/Pages retry/rollback are explicit opt-in writes). No new paid service.
- **Schema or migration:** `migrations/0029_admin_ops_audit.sql` adds `admin_audit_log` (action, target type/id/label, reason, bounded metadata, salted IP hash, created_at) and three indexes. **Local only; remote D1 untouched until an explicit deploy.**

## Why

The admin area could already moderate content and users, but it could not answer
"what is deployed, what is it serving, how much data do we hold, and who looked
at private content?". The diary is the most sensitive table in the app, so
access needed a paper trail before exposure, not after.

## Controls

- **Admin credential:** unchanged. Single `ADMIN_PASSWORD` env secret plus an
  HMAC-signed `bs_admin` cookie (8 hours, HttpOnly, SameSite=Lax, path
  `/admin`). There is no admin user row, so no password can be "revealed"; the
  ops page shows configuration status only, never the secret.
- **Member passwords:** PBKDF2-SHA256 hashes, never reversible. The only admin
  recovery path is a fresh reset code emailed to the account's Gmail, which
  replaces the hash and revokes sessions. No password is rendered anywhere.
- **Diary reads:** `/admin/users/[id]?view=diary&reason=…` requires a trimmed
  reason of 3–240 characters. The audit row is written **before** the body is
  fetched; if the insert fails, the diary is not shown (`auditBlocked`). Bodies
  are never copied into the ledger, logs or export metadata. Shared diaries
  show the co-author's pages under the same reason.
- **Exports:** profile and diary JSON exports require an admin session; diary
  exports also require a reason and fail closed if the audit write fails.
  Password hashes, Google ids and session tokens are excluded.
- **Cloudflare token:** Worker secret, read from `getEnv()` at request time and
  never sent to the browser. All calls have an 8–10 second timeout and degrade
  to typed errors, so a missing scope cannot break moderation.
- **CSRF:** every mutation keeps the existing `assertSameOrigin()` +
  `getAdminSession()` pair used by the rest of `/admin`.
- **Audit retention:** 180 days by default, minimum 30, pruned only from the
  audit page with a reason; the prune is itself audited.
- **Metadata cap:** JSON is depth-limited, string-capped and key-redacted for
  `password|token|secret|cookie|authorization|body|content`.

## Deploy notes

1. Run `wrangler d1 migrations apply DB --remote` only with explicit approval. Two
   migrations are pending: `0029_admin_ops_audit.sql` and
   `0030_integration_registry.sql`.
2. Set `CLOUDFLARE_API_TOKEN` (secret) and `CLOUDFLARE_ACCOUNT_ID`; optionally
   `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_PAGES_PROJECT` and
   `CLOUDFLARE_WEB_ANALYTICS_TAG`.
3. Recommended token scopes: Account Settings Read, Pages Read, Workers Scripts
   Read, D1 Read, R2 Read, KV Read, Analytics Read, Zone Read. Add Cache Purge
   and Pages Edit only if the write buttons are wanted.
4. `ADMIN_PASSWORD` rotation invalidates nothing by itself; rotate
   `ADMIN_SESSION_SECRET` too so existing cookies fail verification.
5. `wrangler deploy` attaches the `ANALYTICS_ENGINE` binding to the `BlackStudy`
   dataset, created once in the dashboard when Analytics Engine was enabled on
   the account. The dataset stays empty until the Worker writes to it, and the
   console reads a 24-hour window through the token above.

## Residual risk

- A compromised admin session can read any diary page (with a reason) and
  export it. The ledger detects this after the fact; it cannot prevent it. This
  is inherent to a single-operator admin model.
- Cloudflare traffic is zone-wide, not per-hostname. If another project shares
  the zone, its traffic is included.
- The audit table grows with admin activity. The 180-day prune keeps it small,
  but an export should be taken before a long retention cut.

## Addendum — integration registry, access page, traffic sources

- **Scope:** `/admin/integrations` (CRUD over the endpoints the project calls),
  `/admin/access` (operator switches, AI deliberately disabled),
  `/admin/ops?source` traffic toggle, and first-party page-view capture.
- **New migration:** `migrations/0030_integration_registry.sql` adds
  `integrations` and seeds the known endpoints. **Local only**, like 0029.
- **Secrets stay secrets:** the registry stores an env var *name*
  (`CLOUDFLARE_API_TOKEN`) and a boolean "set / missing" read from the Worker
  env. It never accepts, stores, renders or exports a credential value. A
  reachability check sends one unauthenticated `GET` with an 8-second timeout,
  no auth header, no cookies; a 401/403/405 counts as reachable.
- **Audit:** create, update, delete, enable, disable and check all append to
  `admin_audit_log` with `target_type = integration`. Endpoint and kind are
  recorded; no credential is.
- **AI operator:** the switch is rendered disabled and `aria-checked=false`.
  There is no AI login, no AI session and no action path, so the "off" state is
  enforced by absence of code, not by a UI flag. The password field is
  reserved and cannot submit.
- **First-party analytics:** `src/proxy.ts` (Next 16 renamed `middleware` to
  `proxy`) writes one Analytics Engine datapoint for HTML navigations only. Stored: path+query, country code,
  device class, referrer host, UTM campaign string, derived channel. Not
  stored: IP, user id, cookies, headers, admin pages, API routes, RSC payload
  payloads. Bots, prefetches and non-GET requests are skipped. Writes are
  fire-and-forget; a missing binding or an exception cannot fail a request.
- **Campaign attribution:** `utm_medium=outdoor|ooh|print|poster|qr|offline`
  maps to the "outdoor" channel; any other UTM maps to "campaign". Competitor
  referrals appear as plain referrer hosts — no scraping and no third-party
  data.
- **Web Analytics beacon:** rendered only on `(site)` public pages, only when
  `CLOUDFLARE_WEB_ANALYTICS_TAG` is set, via `next/script`
  (`afterInteractive`). CSP report-only policy now lists
  `static.cloudflareinsights.com` (script) and `cloudflareinsights.com`
  (connect).
- **Token scopes for the read path:** the Analytics Engine SQL API needs
  **Account Analytics Read** on the same `CLOUDFLARE_API_TOKEN`; Web Analytics
  reads need the RUM/GraphQL analytics scope.
- **Data retention:** Analytics Engine datapoints expire after 90 days. The
  console reads a 24-hour window only.

