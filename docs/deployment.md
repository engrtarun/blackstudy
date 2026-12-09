# Deployment

BlackStudy runs on Cloudflare Workers. The site itself has no server to keep
alive and no container: `bun run deploy` builds the OpenNext bundle and pushes
it to Workers, with D1 as the database and static assets served from the same
route. The optional video downloader is the one external service; it is
documented below and stays off until `VIDEO_DOWNLOAD_URL` is set.

## Current production deployment

| | |
| --- | --- |
| Public URL | <https://blackstudy.pages.dev> |
| Worker backend | <https://blackstudy.poco-tarundilwal.workers.dev> |
| Worker | `blackstudy` |
| Pages project | `blackstudy` (`pages-proxy/`) |
| D1 database | `blackstudy` (`b6ce57d3-1568-401b-a657-4c32259601ec`) |
| Deployed commit | `ebb9608` |
| Last verified | 2026-12-02 |

The production database is migrated but intentionally not seeded. The catalog
starts empty; content arrives through approved contributions or an explicit
seed run.

## Pages proxy

The Worker's native hostname includes the Cloudflare account subdomain
(`blackstudy.poco-tarundilwal.workers.dev`). A small Pages project named
`blackstudy` gives the site a clean public origin at
`https://blackstudy.pages.dev` without changing the account subdomain or any
other Worker.

`pages-proxy/_worker.js` forwards requests to the Worker, rewrites a matching
`Origin`/`Referer` so the Worker's same-origin guard accepts form posts, and
forwards the visitor's hostname in a private `x-blackstudy-public-host` header
(the Worker would otherwise only see its own `workers.dev` host). It passes
cookies, redirects, and streaming bodies through. The Worker remains the
backend that owns D1, secrets, and the OpenNext bundle.

Deploy the proxy after the Worker:

```bash
bun run pages:deploy
```

Keep the Worker's `workers.dev` route enabled; the proxy needs it. If the
Worker hostname ever changes, update `TARGET_ORIGIN` in
`pages-proxy/_worker.js` and redeploy the Pages project.

## One-time setup

1. **Cloudflare account + API token.** Token needs `Account:Workers Scripts
   Edit`, `Account:D1 Edit`, and `Account:Read` scopes.
2. **Create the D1 database:**
   ```bash
   bunx wrangler d1 create blackstudy
   ```
   `wrangler.jsonc` already binds `blackstudy` with its production
   `database_id`; only change it if you create a different database.
3. **Apply schema (and only then, optionally, seed):**
   ```bash
   bun run db:migrate:remote
   bun run db:seed:remote     # demonstration data; skip for a fresh catalog
   ```
   Never run the demo seed against a database that already holds real
   contributions or reviews. Check `wrangler d1 execute blackstudy --remote
   --command "SELECT ..."` before migrating if the database is not empty.
4. **Set secrets** (never commit these; `wrangler secret put` prompts for the
   value):
   ```bash
   bunx wrangler secret put ADMIN_PASSWORD
   bunx wrangler secret put ADMIN_SESSION_SECRET   # long random string
   bunx wrangler secret put RATE_LIMIT_SALT        # long random string
   bunx wrangler secret put TURNSTILE_SECRET_KEY
   # Optional: enables /indexnow-key.txt and the admin flush. 8-128 hex chars.
   bunx wrangler secret put INDEXNOW_KEY
   ```
   Without `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` the admin panel is
   disabled rather than exposed. Without `TURNSTILE_SECRET_KEY` public writing
   fails closed in production.
5. **Set public Worker variables** in `wrangler.jsonc` (`vars`) or the
   dashboard:
   - `TURNSTILE_SITE_KEY` — the public site key from the Turnstile widget. It
     is embedded in the form HTML, so it belongs in `vars`, **not** in
     `wrangler secret put`. The matching `TURNSTILE_SECRET_KEY` stays a secret.
   - `NEXT_PUBLIC_SITE_URL` — the canonical origin, used by the sitemap,
     canonical tags, and Open Graph metadata. It is read at build time, so set
     it in the build environment as well as in the Worker vars when using the
     CLI.
   - `AI_TRAINING_CRAWLERS` — leave unset (default deny). Set exactly `allow`
     only after the licensing decision is recorded in `docs/CONTENT-POLICY.md`.
6. **GitHub Actions (optional, recommended).** The deploy workflow reads:
   - secret `CLOUDFLARE_API_TOKEN`
   - secret `CLOUDFLARE_ACCOUNT_ID`
   - variable `DEPLOY_ENABLED=true`
   - variable `SITE_URL=https://blackstudy.pages.dev`

   The public Turnstile site key lives in `wrangler.jsonc`; do not duplicate it
   as a GitHub secret. `TURNSTILE_SECRET_KEY` is a Worker secret and is not
   passed through the workflow.

## Optional: video downloader

The **Download video** button needs `yt-dlp` + `ffmpeg`, which Workers cannot
run. The account is on the Cloudflare Free plan, so Containers are unavailable;
use the root [`render.yaml`](../render.yaml) Blueprint instead. Render builds
the Dockerfile remotely, so Docker is not needed locally.

1. Render Dashboard → **New** → **Blueprint** → connect this repo → **Apply**.
2. Wait for `https://<service>.onrender.com/health` to return `200`.
3. Copy the service URL and its generated `DOWNLOAD_SIGNING_SECRET`.
4. Set `VIDEO_DOWNLOAD_URL` in `wrangler.jsonc` to the service URL.
5. Put the **same** secret on the main Worker:
   `bunx wrangler secret put DOWNLOAD_SIGNING_SECRET`.
6. Redeploy (`bun run deploy`). The button appears on pages with videos.
7. Test a short video first. A sleeping free service wakes on the first click;
   the button shows **Still preparing…** while it does.
8. To disable, clear `VIDEO_DOWNLOAD_URL` and redeploy; the UI falls back to
   **Watch on YouTube**.

Render Free is 0.1 CPU / 512 MB. Short videos work; long one-shots need
`1c-2g` or a VPS. The full contract, error codes and reuse notes are in
[`docs/downloads/README.md`](downloads/README.md) and
[`services/video-downloader/README.md`](../services/video-downloader/README.md).

## Deploy order (matters)

Config first, push second. Every setting the first workflow run needs —
secrets, env vars, Workers enablement — must exist before the first `main`
push, or that run fails. If it does: fix the config, re-run the workflow, do
not re-push.

```bash
bun run verify && bun run test:e2e   # local gate
git push origin main                 # CI re-runs the same gates
```

CI (`.github/workflows/deploy.yml`) deploys only after lint, typecheck,
security scan, audit, build, and E2E pass. When it deploys, it publishes the
Worker first and then the Pages proxy. If `DEPLOY_ENABLED` is not `true`, the
workflow verifies the commit but skips the deploy job.

For a manual production deploy from an authenticated machine:

```bash
export NEXT_PUBLIC_SITE_URL="https://blackstudy.pages.dev"
# PowerShell: $env:NEXT_PUBLIC_SITE_URL="https://blackstudy.pages.dev"
bun run db:migrate:remote
bun run deploy
bun run pages:deploy
```

`bun run deploy` runs the OpenNext build and `wrangler deploy`. It does not
apply migrations; run `db:migrate:remote` first.

## Turnstile

The production widget already exists for both `blackstudy.pages.dev` and
`blackstudy.poco-tarundilwal.workers.dev`, and its public site key is in
`wrangler.jsonc` `vars.TURNSTILE_SITE_KEY`.

1. Create a widget in the Cloudflare dashboard (Turnstile → Add widget) for
   the production hostname.
2. Put the **site key** in `wrangler.jsonc` `vars.TURNSTILE_SITE_KEY` and
   redeploy. The form renders the widget only when this value is non-empty.
3. Put the **secret key** in `wrangler secret put TURNSTILE_SECRET_KEY`.
4. Confirm the deployed `/contribute` page loads the Turnstile script and
   injects `input[name="cf-turnstile-response"]`. The script is added
   client-side, so verify in a browser, not with a plain `curl` of the HTML.

The site key is public by design. Never store it with `wrangler secret put`,
and never put `TURNSTILE_SECRET_KEY` in `wrangler.jsonc`, `.env.example`, or a
GitHub Actions variable.

## After the first deploy

- [ ] Turn the CSP from `Content-Security-Policy-Report-Only` to enforcing
      once the report console shows no violations for a week
      (`next.config.ts`, area 10 of `docs/security/security-checklist.md`).
- [ ] Enable Cloudflare HSTS on the custom domain.
- [ ] Set up D1 backups (dashboard → database → Backups).
- [x] Verify `/exams/calendar` returns `text/calendar` with
      `TZID=Asia/Kolkata` on the real origin.
- [x] Confirm the Worker name is `blackstudy` and the D1 binding points at
      database `blackstudy` (`b6ce57d3-1568-401b-a657-4c32259601ec`).
- [x] Publish the public Pages proxy at <https://blackstudy.pages.dev>.
- [x] Confirm the Turnstile widget covers both the Pages and Worker hostnames.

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
