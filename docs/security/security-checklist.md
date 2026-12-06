# Security checklist

The enforceable rulebook for BlackStudy. Every change is tested against the
applicable rows and the result is recorded in `reviews/NNNN-*.md`.

Legend: **Critical / High / Medium / Low** = severity if the rule is broken.
`N/A` must include a reason. `CAN'T VERIFY` must say what evidence is missing.

## How to run the gate

```bash
bun run verify          # lint + types + static scan + dependency audit + build
bun run test:e2e        # browser flows (when UI/forms change)
```

Then fill `change-review-template.md`. No merge with open Critical/High.

---

## 1. Secrets and keys

| ID | Sev | Rule | How to verify |
| --- | --- | --- | --- |
| SEC-1.1 | Critical | No secret in client code. Only publishable values may use `NEXT_PUBLIC_*`. | `bun run security:scan`; inspect `NEXT_PUBLIC_` usage. |
| SEC-1.2 | Critical | `.env` / `.dev.vars` are git-ignored; no real secret in the working tree or history. | `git check-ignore .dev.vars`; scan output; `git log -p` spot check. |
| SEC-1.3 | High | Secrets come from `.dev.vars`, GitHub Actions secrets, or `wrangler secret put`. No hardcoded fallback. | Read `src/lib/security.ts`; grep for `ADMIN_PASSWORD` assignments. |
| SEC-1.4 | High | No secrets, tokens, emails, or IPs in logs or error responses. | Inspect `console.*`, error boundaries, admin logs. |
| SEC-1.5 | Medium | Preview and production use different secret values. | Deployment notes; Cloudflare/GitHub secret list. |

## 2. Admin session (the only login)

| ID | Sev | Rule | How to verify |
| --- | --- | --- | --- |
| SEC-2.1 | Critical | Every admin page and Server Action verifies the signed session server-side. | Open `/admin` logged out; POST the action with curl; must redirect/reject. |
| SEC-2.2 | Critical | No default password or startup admin account. Missing env means admin is disabled. | Unset `ADMIN_PASSWORD`; `/admin` must not accept anything. |
| SEC-2.3 | High | Password comparison is constant-time over digests; password is never stored. | Inspect `verifyAdminPassword`. |
| SEC-2.4 | High | Cookie is `HttpOnly`, `SameSite=Lax`, `Path=/admin`, `Secure` in production, and expires. | DevTools → Application → Cookies. |
| SEC-2.5 | High | Login is rate-limited per IP (D1-backed). | Submit 6 bad logins; expect 429. |
| SEC-2.6 | Medium | Logout clears the cookie; expired/tampered cookies are rejected. | Tamper cookie value; reload. |
| SEC-2.7 | Medium | No visitor accounts, tokens, or auth state in `localStorage`. | Inspect storage keys (only bookmarks/recent). |

## 3. Access control and moderation

| ID | Sev | Rule | How to verify |
| --- | --- | --- | --- |
| SEC-3.1 | Critical | Public users cannot set `status`, `featured`, `contributor`, or any admin field. | Zod schemas exclude them; server action overwrites. |
| SEC-3.2 | Critical | Contributions are inserted as `pending`; only admin approval creates a published resource. | Submit a contribution; check `/admin`; check `/library`. |
| SEC-3.3 | High | Status changes accept only `approved` / `rejected` (and `published` for approval). | Invalid status in form is rejected. |
| SEC-3.4 | High | Admin Server Actions verify the session **and** the request origin. | Cross-origin POST is rejected. |
| SEC-3.5 | Medium | No debug, seed, or test route is reachable in production. | `src/app` route audit; `/api` audit. |
| SEC-3.6 | High | D1 is reachable only through the Worker binding; no public database credentials in the repo. | `wrangler.jsonc`; grep for `database_id` usage. |
| SEC-3.7 | Medium | Admin area is `noindex` and excluded from sitemap. | `robots.ts`, admin metadata. |

## 4. Database and storage

| ID | Sev | Rule | How to verify |
| --- | --- | --- | --- |
| SEC-4.1 | Critical | Every query is parameterized; no string-built SQL from input. | Grep `sql.raw`, template literals in queries; DAL review. |
| SEC-4.2 | Medium | Public URLs use random/UUID-backed slugs, not sequential IDs. | Inspect `resources.slug` and route params. |
| SEC-4.3 | High | No file uploads in v1. If added: server-side type/size checks, private storage, signed URLs, renamed files. | Feature audit; threat model. |
| SEC-4.4 | Medium | Least-privilege Cloudflare token; separate preview/prod D1 databases. | Deployment guide; token permissions. |
| SEC-4.5 | Medium | Backups/exports exist and restore steps are documented. | `wrangler d1 export` runbook; test restore date. |
| SEC-4.6 | Medium | Rate-limit and IP-hash rows are pruned; raw IPs are never stored. | Inspect `rate_limits`; retention note. |

## 5. Input and output

| ID | Sev | Rule | How to verify |
| --- | --- | --- | --- |
| SEC-5.1 | Critical | Every write validates with Zod on the server: type, length, enum, URL. | Bypass the client form; POST junk; expect field errors. |
| SEC-5.2 | Critical | No raw HTML rendering. No `dangerouslySetInnerHTML`, `innerHTML`, or `eval`. | `bun run security:scan`. |
| SEC-5.3 | High | User links allow only `http:`/`https:`; YouTube IDs are validated. | Submit `javascript:` and `data:` URLs; rejected. |
| SEC-5.4 | High | No user-supplied server-side fetch. The only outbound call is Turnstile's fixed endpoint. | Grep `fetch(` in server code. |
| SEC-5.5 | Medium | No open redirects. No `redirect`/`next` parameter is trusted. | Grep `redirect(`. |
| SEC-5.6 | High | Errors are generic to users; stack traces/paths never rendered. | Force an action error; inspect UI. |
| SEC-5.7 | Medium | Request body limits: review ≤ 600 chars, contribution ≤ 2 KB, name ≤ 40. | Zod limits; D1 row sizes. |
| SEC-5.8 | High | PDF rendering is hardened: scripting/XFA off, same-origin worker, CSP `worker-src 'self' blob:`. The date-sheet PDF is a pinned first-party asset (sha256 in `src/data/exams.ts`). | Open `/exams`, confirm no network calls beyond `public/exams/`, check CSP header. |
| SEC-5.9 | Medium | PDF and `.ics` downloads are same-origin static files with `Content-Disposition` and `nosniff`; no user-controlled file path anywhere. | `GET /exams/calendar` returns `text/calendar`; download link points at `/exams/*`. |

## 6. Abuse protection

| ID | Sev | Rule | How to verify |
| --- | --- | --- | --- |
| SEC-6.1 | High | Public writes are rate-limited in D1 (survives restarts, shared across isolates). | 4th review within an hour → 429. |
| SEC-6.2 | High | Client IP comes from `cf-connecting-ip` only; stored as salted SHA-256. | Inspect `getClientIp`/`hashIp`; DB has no raw IP. |
| SEC-6.3 | Critical (prod) | Public forms use Cloudflare Turnstile and verify the token server-side. | Invalid/forged token → rejected; a missing token (widget blocked or unsupported) falls back to honeypot + per-IP rate limit. Site key + secret set. |
| SEC-6.4 | Medium | Honeypot + minimum fill time block naive bots. | Fill honeypot; rejected. |
| SEC-6.5 | Medium | No CORS wildcard; API is same-origin only. | No `Access-Control-Allow-Origin: *`; route review. |
| SEC-6.6 | Medium | Search/page size capped; no unbounded lists. | `limit`/`pageSize` constants. |
| SEC-6.7 | High | CSRF: SameSite cookie, POST-only actions, explicit Origin/Host check. | Cross-origin form POST is rejected. |

## 7. Dependencies and supply chain

| ID | Sev | Rule | How to verify |
| --- | --- | --- | --- |
| SEC-7.1 | High | Lockfile committed; direct versions pinned or caret within tested range. | `bun.lock` present; `package.json` review. |
| SEC-7.2 | High | `bun audit` has no open High/Critical. | `bun run security:audit`. |
| SEC-7.3 | Medium | Dependabot + CodeQL enabled; CI runs the gate on every PR. | `.github/` workflows. |
| SEC-7.4 | High | Every dependency with a lifecycle script is trusted explicitly and reviewed. | `bun pm untrusted` empty; `trustedDependencies`. |
| SEC-7.5 | Medium | Third-party browser scripts are minimal and fixed-origin. | CSP `script-src`; only Turnstile allowed. |
| SEC-7.6 | Medium | No borrowed code/instruction file tells agents to exfiltrate data. | Review vendored `skills/`; source registry. |

## 8. Deployment and configuration

| ID | Sev | Rule | How to verify |
| --- | --- | --- | --- |
| SEC-8.1 | High | Security headers on dynamic responses: nosniff, frame-ancestors/XFO, referrer, permissions, CSP (report-only first). | `curl -I`; `next.config.ts`. |
| SEC-8.2 | High | Production is not debug; `X-Powered-By` off; no verbose errors. | Header check; error page. |
| SEC-8.3 | Medium | HSTS enabled at Cloudflare; HTTPS only. | Cloudflare dashboard; `curl`. |
| SEC-8.4 | Medium | `.env`, `.git`, backups, and D1 files are not served. | Probe `/.env`, `/.git/config`, `/data/`. |
| SEC-8.5 | Medium | Admin/security events logged without PII; Cloudflare observability on. | `wrangler.jsonc`; log review. |
| SEC-8.6 | Medium | Source-map policy deliberate; no server source exposed publicly. | Build config; `.open-next` not committed. |
| SEC-8.7 | Medium | Deploy uses GitHub OIDC/secrets, never a token in the repo. | `.github/workflows/deploy.yml`. |

## 9. Cost and code health

| ID | Sev | Rule | How to verify |
| --- | --- | --- | --- |
| SEC-9.1 | Medium | No polling loops or unbounded retries. | Grep `setInterval`, `setTimeout` in loops. |
| SEC-9.2 | Medium | Aggregate/count queries and indexes on hot filters. | `EXPLAIN QUERY PLAN`; schema indexes. |
| SEC-9.3 | Low | No duplicate/fallback implementations of the same feature. | Review for v1/v2 copies. |
| SEC-9.4 | Medium | D1 reads/writes per request are bounded; no N+1. | Query count review per page. |

## 10. Privacy and legal

| ID | Sev | Rule | How to verify |
| --- | --- | --- | --- |
| SEC-10.1 | Medium | Privacy and terms pages linked in the footer; explain what is collected and why. | `/privacy`, footer. |
| SEC-10.2 | Medium | Data minimisation: no email required, no raw IP, no analytics by default. | Schema + forms. |
| SEC-10.3 | Medium | Retention/deletion: hidden reviews/contributions can be purged; IP hash rows pruned. | Admin purge action + cron/runbook. |
| SEC-10.4 | Low | Under-18 note in privacy; no targeted ads or tracking. | `/privacy`. |

## 11. Not applicable in v1 (re-check before adding)

| Area | Why N/A |
| --- | --- |
| Login, OTP, password reset, OAuth | No visitor accounts. Only the admin password. |
| Payments | No paid features, no checkout. |
| AI features | No model calls, no user prompts sent anywhere. |
| File uploads | Links only; no R2 bucket, no malware surface. |
| Mobile app | Web only. |

---

## Release blockers

- Any open **Critical** or **High**.
- Missing Turnstile keys in production.
- Missing `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, or `RATE_LIMIT_SALT`.
- `bun run verify` failing.
- A PR without the security section or review file.
