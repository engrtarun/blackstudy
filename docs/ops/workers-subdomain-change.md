# Workers Subdomain Change (`poco-tarundilwal` → `t9dev`)

**Date:** 2026-12-12
**Incident:** production `blackstudy.pages.dev` returned **530** (origin DNS
failure) for ~10 minutes after the Cloudflare account's `workers.dev`
subdomain was renamed.

## What happened

Renaming the account subdomain changes every Worker's native hostname:

| | Old | New |
|---|---|---|
| Base subdomain | `poco-tarundilwal.workers.dev` | `t9dev.workers.dev` |
| Worker backend | `blackstudy.poco-tarundilwal.workers.dev` | `blackstudy.t9dev.workers.dev` |

The old DNS name stops resolving immediately. The Pages proxy
(`pages-proxy/_worker.js`) forwards every request to the Worker's native
hostname, so a stale `TARGET_ORIGIN` breaks the **entire public site** with a
530 — even though the Worker itself is healthy on its new name.

`*.pages.dev` URLs are unaffected by the rename. `NEXT_PUBLIC_SITE_URL`
(`https://blackstudy.pages.dev`) is unaffected.

## Fix applied (2026-12-12)

1. `pages-proxy/_worker.js` — `TARGET_ORIGIN` → `https://blackstudy.t9dev.workers.dev`
   (+ header comment). Redeployed with `bun run pages:deploy`; live-verified
   `/`, `/feed`, `/sw.js`, `/google7483525a1f1b2476.html` all 200.
2. `tests/unit/oauth-host.test.ts` — hostname fixtures updated (same
   expectations; they only exercise header precedence and rejection of
   non-canonical hosts).
3. `docs/deployment.md` — backend URL references updated.

`src/` needed no change: OAuth host checks compare against
`NEXT_PUBLIC_SITE_URL` (`src/lib/oauth-host.ts`), never a hardcoded
`workers.dev` name.

## Checklist for the next subdomain change

- [ ] `pages-proxy/_worker.js` `TARGET_ORIGIN` — **critical, site down without it**
- [ ] `grep -r "old-subdomain" .` — tests, docs, scripts
- [ ] External: OAuth redirect URIs / webhook targets registered with third
      parties that point at the Worker's native hostname
- [ ] Redeploy the Pages proxy: `bun run pages:deploy` (needs user permission)
- [ ] Live-verify `https://blackstudy.pages.dev/` plus one API route
- [ ] Workers' own URLs (`<worker>.t9dev.workers.dev`) — any dashboard
      bookmarks or cron/manual-worker links you use

## Related rules

- `AGENTS.md` → **Main Is the Only Live Branch**: only `main` deploys
  (`.github/workflows/deploy.yml` auto-deploys every push; feature branches
  are never live).
- `AGENTS.md` → **Cloudflare Deploys Need Permission**.
