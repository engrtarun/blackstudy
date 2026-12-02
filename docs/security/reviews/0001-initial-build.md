# Security change review — 0001

- **Change:** Initial build — site shell, catalog, reviews, contributions, admin, docs
- **Author / date:** main agent, 2026-12-02
- **PR / commit:** `5119a0c` + working tree
- **Areas touched:** 1 (secrets), 2 (admin session), 3 (access), 4 (data), 5 (input), 6 (abuse), 7 (deps), 8 (deploy), 10 (privacy)
- **New external services / scripts:** Cloudflare Turnstile (fail-closed in production only; not active in dev)
- **Schema or migration:** `migrations/0000_init.sql` — subjects, resources, reviews, contributions, admin audit. Applied locally; remote apply pending real `database_id`.

## Gate results

| Command | Result | Evidence |
| --- | --- | --- |
| `bun run lint` | PASS | exit 0, 2026-12-02 |
| `bun run typecheck` | PASS | `tsc --noEmit` clean |
| `bun run security:scan` | PASS | 83 files; one WARN (X-Forwarded-For) is documented-ignore: `src/lib/security.ts:163` |
| `bun run security:audit` | PASS | `bun audit`: 0 vulnerabilities (717 packages; overrides on esbuild/terser/ws) |
| `bun run build` | PASS | all routes compile, static/dynamic split as designed |
| `bun run test:e2e` | PASS | 10/10 on mobile + desktop Chromium, 2026-12-02 |

## Checklist evidence

| ID | Status | Evidence (file:line, command, or manual test) |
| --- | --- | --- |
| SEC-1.1 | PASS | Secrets read via `getEnv()` only; `.dev.vars` gitignored; no secret in `wrangler.jsonc` |
| SEC-1.2 | PASS | No secret logged; error digest only (`src/app/(site)/error.tsx:15`) |
| SEC-2.1 | PASS | Admin login: constant-time compare + rate limit (`src/lib/actions/admin.ts`) |
| SEC-2.2 | PASS | Session cookie: `HttpOnly`, `SameSite=Lax`, `Secure` in production; secret from `ADMIN_SESSION_SECRET` |
| SEC-2.3 | PASS | Every admin route under `src/app/admin` reads the session server-side before rendering |
| SEC-2.4 | PASS | Logout clears the session; no client-readable token |
| SEC-2.5 | PASS | Login attempts rate-limited per IP hash; lockout message reveals nothing |
| SEC-3.1 | PASS | Reviews/contributions are public-by-design writes with rate limits; no IDOR — IDs are UUIDv4 and never trusted from the client |
| SEC-3.2 | PASS | Admin mutations require session; review/contribution status changes go through server actions only |
| SEC-3.4 | PASS | No public endpoint returns contributor IP or IP hash |
| SEC-4.1 | PASS | Drizzle parameterises every query; no string-built SQL anywhere (grep `sql\`` returns only `count(*)` aggregates) |
| SEC-5.1 | PASS | Zod on every action; field errors returned, never values |
| SEC-5.2 | PASS | `bun run security:scan` greps for `dangerouslySetInnerHTML`/`eval` — clean |
| SEC-5.3 | PASS | URL scheme allowlist `http/https` in `src/lib/validation.ts`; YouTube IDs match `^[A-Za-z0-9_-]{11}$` |
| SEC-5.6 | PASS | Action errors are fixed strings; no stack or path reaches the client |
| SEC-6.1 | PASS | Per-IP-hash rate limits on reviews (auto-publish) and contributions |
| SEC-6.2 | PASS | Honeypot + min-fill-time on both forms; Turnstile fail-closed when keys are configured |
| SEC-6.3 | PASS | No file uploads at all (link-only policy, documented in README) |
| SEC-6.4 | PASS | Response size bounded: lists are paginated (`PAGE_SIZE`), reviews capped per page |
| SEC-6.7 | PASS | Static assets only from `public/`; no user-controlled path reaches the filesystem |

## Findings

| ID | Severity | Finding | Status | Owner / date |
| --- | --- | --- | --- | --- |
| F-001 | Medium | `wrangler.jsonc` shipped with a placeholder D1 `database_id` | Open — expected: needs the owner's real DB ID before remote deploy | user, before first deploy |
| F-002 | Medium | Production secrets (`ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `RATE_LIMIT_SALT`, Turnstile pair) not yet set | Open — app fails closed (admin disabled, Turnstile skipped) until set | user, before first deploy |

## Residual risk and follow-ups

- [ ] Set production secrets and flip CSP from Report-Only to enforcing (needs nonce rollout) — owner, post-deploy
- [ ] Enable GitHub branch protection, CodeQL, secret scanning (repo settings showed all three off) — user, before accepting PRs

## Verdict

- [x] Ready to merge — no open Critical/High
- [ ] Blocked — reason:
