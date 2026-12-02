# Deployment

BlackStudy runs on Cloudflare Workers. There is no server to keep alive and
no container in production: `bun run deploy` builds the OpenNext bundle and
pushes it to Workers, with D1 as the database and static assets served from
the same route.

## One-time setup

1. **Cloudflare account + API token.** Token needs `Account:Workers Scripts
   Edit`, `Account:D1 Edit`, and `Account:Read` scopes.
2. **Create the D1 database:**
   ```bash
   bunx wrangler d1 create blackstudy
   ```
   `wrangler.jsonc` already binds `blackstudy` with its production
   `database_id`; only change it if you create a different database.
3. **Apply schema and seed:**
   ```bash
   bun run db:migrate:remote
   bun run db:seed:remote     # demonstration data; skip for a fresh catalog
   ```
4. **Set secrets** (never commit these; `wrangler secret put` prompts for the
   value):
   ```bash
   bunx wrangler secret put ADMIN_PASSWORD
   bunx wrangler secret put ADMIN_SESSION_SECRET   # long random string
   bunx wrangler secret put RATE_LIMIT_SALT        # long random string
   bunx wrangler secret put TURNSTILE_SITE_KEY     # optional, see below
   bunx wrangler secret put TURNSTILE_SECRET_KEY
   ```
   Without `ADMIN_PASSWORD` the admin panel is disabled rather than exposed.
5. **Environment variables** in `wrangler.jsonc` or the dashboard:
   `NEXT_PUBLIC_SITE_URL` (canonical origin, used by sitemap/canonical tags).
   The Turnstile site key is read at runtime as `TURNSTILE_SITE_KEY` (step 4).

## Deploy order (matters)

Config first, push second. Every setting the first workflow run needs —
secrets, env vars, Pages/Workers enablement — must exist before the first
`main` push, or that run fails. If it does: fix the config, re-run the
workflow, do not re-push.

```bash
bun run verify && bun run test:e2e   # local gate
git push origin main                 # CI re-runs the same gates
```

CI (`.github/workflows/deploy.yml`) deploys only after lint, typecheck,
security scan, audit, and build pass. Turnstile keys are absent in CI, and
the check fails closed in production — see `docs/security/threat-model.md`.

## After the first deploy

- [ ] Turn the CSP from `Content-Security-Policy-Report-Only` to enforcing
      once the report console shows no violations for a week
      (`next.config.ts`, area 10 of `docs/security/security-checklist.md`).
- [ ] Enable Cloudflare HSTS on the custom domain.
- [ ] Set up D1 backups (dashboard → database → Backups).
- [ ] Verify `/exams/calendar` returns `text/calendar` on the real origin.

## Rollback

Workers deployments are versioned. Roll back from the dashboard
(Workers → blackstudy → Deployments → previous version → Rollback), or:

```bash
bunx wrangler versions list
bunx wrangler versions deploy   # pin an earlier uploaded version
```

D1 has no automatic rollback; restore from a backup if a migration goes
wrong, and treat migrations as append-only (`migrations/` never edited in
place — write a new one).

## Local parity

`bun run preview` runs the same OpenNext build inside the Workers runtime
(workerd) on your machine, using local D1. Use it when a bug only reproduces
with production bindings. Docker (`docker compose up`) is for contributors
who do not want the toolchain on the host; it is not the production path.
