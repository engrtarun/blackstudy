---
name: security-audit
description: Use before merging or deploying any BlackStudy change that touches auth, forms, the database, dependencies, headers, or deployment. Produces an evidence-backed review file against the project checklist.
---

# Security audit

The rules are in `docs/security/security-checklist.md`. This skill is the
procedure for applying them to a change and recording evidence.

Do not claim a check passed without evidence. Do not claim the product is
"100% secure". Allowed statuses: `PASS`, `FAIL`, `N/A` with a reason, and
`CAN'T VERIFY` with an owner and date.

## 1. Scope the change

List the areas it touches:

1. Secrets and keys
2. Admin session
3. Access control and moderation
4. Database and storage
5. Input and output
6. Abuse protection
7. Dependencies and supply chain
8. Deployment and configuration
9. Cost and code health
10. Privacy and legal

Anything not touched is `N/A` with one line of reasoning. Do not delete rows to
avoid a failure.

## 2. Run the automated gate

```bash
bun run lint
bun run typecheck
bun run security:scan
bun run security:audit
bun run build
bun run test:e2e      # when a browser flow changed
```

`security:scan` is a tripwire for raw HTML, `eval`, `sql.raw`, wildcard CORS,
private keys, and hardcoded credentials. Passing it does not prove the absence
of vulnerabilities.

## 3. Manual checks that matter here

- **Admin**: log out, open `/admin`, confirm redirect. POST a Server Action with
  a foreign `Origin`; confirm rejection. Unset `ADMIN_PASSWORD`; confirm admin
  fails closed.
- **Writes**: bypass the client with a junk POST. Zod must reject it. Confirm
  `status`, `featured`, and `contributor` cannot be set by a public form.
- **SQL**: every query is built by Drizzle with bound parameters. Search for
  `sql.raw` and template-literal SQL.
- **Links**: submit `javascript:`, `data:`, and `http://user:pass@host`; all
  rejected. The only outbound `fetch` is Turnstile's fixed endpoint.
- **Rate limits**: submit one over the limit; expect the friendly 429 message.
  Inspect D1: `rate_limits` stores a hash key and a window, never a raw IP.
- **Headers**: `curl -I` a dynamic page. Check nosniff, frame-ancestors/XFO,
  referrer policy, permissions policy, and the report-only CSP.
- **Privacy**: reviews store a name, course, rating, body, timestamp, IP hash.
  No email, no account, no raw IP. Hidden content has a purge path.

## 4. Write the review

Copy `docs/security/reviews/README.md` guidance and
`docs/security/change-review-template.md` into
`docs/security/reviews/NNNN-short-name.md`. For every applicable row include a
file and line, a command, or a manual test result. Mask secrets as `sk-••••`.

Findings table: severity, finding, status, owner, date. An open Critical or High
blocks merge. A `CAN'T VERIFY` needs a follow-up owner and date, not a shrug.

## 5. Before you say it is done

- No secret in the diff, logs, screenshots, or error message.
- No new dependency without a lockfile update and a reason.
- No new external script or outbound request.
- The PR template security section is complete.
- The review file is committed in the same pull request.
