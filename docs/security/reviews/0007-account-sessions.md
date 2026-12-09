# Security Review 0007 — Account sign-in visibility and device revocation

- **Change:** Every account now sees a list of its active sessions (browser label, coarse Cloudflare city/region/country, sign-in method, signed-in and last-seen times), can revoke one device or every other device after re-entering the password, and can manage the password from the same screen. Admins see the same session list per user in `/admin/users` and can revoke one or all devices. Password reset and bans already revoke every session; this change keeps that behaviour and surfaces it.
- **Author / date:** Agent session, 2026-12-09
- **PR / commit:** working tree (not committed yet)
- **Areas touched:** 2 admin session, 3 access, 4 data, 6 abuse, 10 privacy
- **New external services / scripts:** none — Cloudflare `request.cf` is already part of the platform.
- **Schema or migration:** `migrations/0023_user_session_metadata.sql` adds `auth_method`, `user_agent`, `ip_hash`, `country`, `region`, `city`, `last_seen_at` and `reauthed_at` to `user_sessions`, and backfills `last_seen_at` from `created_at`. **Local only; remote D1 untouched pending explicit permission.**

## Gate results

| Command | Result | Evidence |
| --- | --- | --- |
| `bun run lint` | PARTIAL | Our changed files pass targeted ESLint. Repo-wide lint still exits 1 on the pre-existing untracked `src/components/profile/profile-account-switcher.tsx:37` (`react-hooks/set-state-in-effect`), which this change does not touch. |
| `bun run typecheck` | PASS | `tsc --noEmit` completed with no diagnostics after `wrangler types`. |
| `bun run security:scan` | PASS | 401 files checked, passed. |
| `bun run security:audit` | PASS | `bun audit`: no vulnerabilities across 731 packages. |
| `bun run build` | PASS | `next build` finished and printed the route table including `/accounts` and `/admin/users`. |
| `bun test tests/unit/session-display.test.ts` | PASS | 7 tests, 17 assertions: desktop/mobile/tablet labels, unknown agent fallback, location dedupe, Tor/unknown country handling, auth-method labels. |
| `bun run test:e2e` | NOT RUN LOCALLY | Project policy: browser E2E runs only in GitHub Actions. |
| Remote D1 migration | NOT RUN | Explicit permission is required before touching remote schema. |

## Checklist evidence

| ID | Status | Evidence |
| --- | --- | --- |
| SEC-2.1 | PASS | `/admin/users` still calls `getAdminSession()` and redirects to `/admin/login`; `revokeAdminUserSession` and `revokeAllAdminUserSessions` repeat the check server-side (`src/lib/actions/admin-users.ts`). |
| SEC-2.4 | PASS | Admin cookie handling is unchanged. User session cookie is `HttpOnly`, `SameSite=Lax`, `Secure` off localhost, 30-day expiry. |
| SEC-3.1 | PASS | Admin schemas only accept a user UUID and a session UUID (`adminRevokeUserSessionSchema`, `adminRevokeAllUserSessionsSchema`); no role, status or password fields are exposed to public callers. |
| SEC-3.4 | PASS | Every new action calls `assertSameOrigin()` before work: `confirmAccountPassword`, `revokeUserSession`, `signOutOtherDevices`, `revokeAdminUserSession`, `revokeAllAdminUserSessions`. |
| SEC-4.1 | PASS | All new queries use Drizzle predicates (`eq`, `and`, `gt`, `inArray`); the only raw SQL is a parameterized `coalesce(last_seen_at, created_at)` ordering expression. |
| SEC-4.6 | PASS | Raw IPs are never stored. `captureSessionMetadata` hashes the address with the existing salted `hashIp` and stores only `ip_hash`; locations are Cloudflare's coarse city/region/country. |
| SEC-5.1 | PASS | Session IDs are UUID-validated by Zod before the admin delete; account actions use the same UUID regex. Password re-entry is length-capped and verified with the existing PBKDF2 comparison. |
| SEC-5.2 | PASS | No raw HTML; all new UI renders React text. |
| SEC-5.3 | PASS | No user-supplied URL is fetched or rendered as a link from session data. |
| SEC-6.1 | PASS | `confirmAccountPassword` is limited to 5 attempts per 15 minutes per account + IP hash. Revocations are POST-only server actions. |
| SEC-6.3 | PASS | No credential or token is logged. Session rows store only `sha256(secret)`; the raw cookie secret never leaves the browser. |
| SEC-6.7 | PASS | Same-origin guard on every state-changing action plus `SameSite=Lax` cookies. |
| Privacy | PASS | `/privacy` now discloses account fields, session metadata, coarse location, hashed IPs, the 30-day session lifetime and the revocation controls. |

## Findings

| ID | Severity | Finding | Status | Owner / date |
| --- | --- | --- | --- | --- |
| R0007-1 | Medium | Google-only accounts can manage devices without re-entering a password; possession of the Google session is the only proof. | Accepted | Password re-entry is impossible for these accounts; they may set a password from the same screen, after which step-up applies. Revisit if Google-only accounts get sensitive admin-like powers. |
| R0007-2 | Low | Old session rows have no `auth_method` or device label and display "unknown" until the next sign-in. | Accepted | Backfill only fills `last_seen_at`; inventing auth methods would be less honest. |

## Residual risk and follow-ups

- [ ] Apply `0023_user_session_metadata.sql` to remote D1 only after explicit user permission.
- [ ] Add a GitHub Actions E2E case: sign in on two contexts, revoke one from `/accounts`, confirm the revoked cookie cannot load `/accounts`.
- [ ] Rotate the session secret on privilege changes, not only on password change (AUTH-22 backlog).
- [ ] Fix the pre-existing lint error in `profile-account-switcher.tsx` separately.

## Verdict

- [x] Ready to merge — no open Critical/High
- [ ] Blocked — reason:
