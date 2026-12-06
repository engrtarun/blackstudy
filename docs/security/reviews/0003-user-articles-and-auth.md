# Security change review — 0003

- **Change:** Community user accounts (Gmail-only / phone number + Google OAuth PKCE), Three.js auth UI, and Markdown article publishing with image/GIF uploads and admin moderation.
- **Author / date:** maintainer / 2026-12-05
- **PR / commit:** local working tree
- **Areas touched:** 1 secrets, 3 access, 4 data, 5 input, 6 abuse, 8 deploy, 9 cost, 10 privacy
- **New external services / scripts:** Optional Google OAuth (`accounts.google.com`, `oauth2.googleapis.com`, `openidconnect.googleapis.com`) and optional media CDN (`api.cloudinary.com`, `upload.imagekit.io`) when configured via env vars. Zero new npm dependencies added.
- **Schema or migration:** `migrations/0002_heavy_ser_duncan.sql`, `migrations/0003_wise_zemo.sql`, `migrations/0004_shiny_gorgon.sql` (`users`, `user_sessions`, `articles`, `media_uploads`).

## Gate results

| Command | Result | Evidence |
| --- | --- | --- |
| `bun run lint` | PASS | `0` errors (5 pre-existing warnings in `scripts/` and `skills/`) |
| `bun run typecheck` | PASS | `tsc --noEmit` exited `0` |
| `node scripts/security-scan.mjs` | WARN / pre-existing | `0` issues in `src/`, `migrations/`, `next.config.ts`; 1 pre-existing hit in vendored `skills/web-ui-extractor/scripts/extract-ui.mjs` |
| `bun run build` | PASS | `next build` compiled and built all routes cleanly |
| `bunx playwright test tests/e2e/articles-auth.spec.ts` | Earlier run PASS | Earlier article/auth flow passed 2/2; not re-run after final upgrades per user preference |

## Checklist evidence

| ID | Status | Evidence (file:line, command, or manual test) |
| --- | --- | --- |
| SEC-1.1 | PASS | No secrets in `NEXT_PUBLIC_*`; OAuth & media keys remain server-only in `src/types/env.d.ts`. |
| SEC-1.2 | PASS | `.dev.vars` git-ignored; examples only in `.env.example` and `.dev.vars.example`. |
| SEC-3.1 | PASS | `src/lib/validation/articles.ts` excludes `role`, `status` set strictly by `intent` (`draft`/`published`) server-side in `src/lib/actions/articles.ts`. |
| SEC-3.4 | PASS | `src/lib/actions/admin-articles.ts` enforces `assertSameOrigin()` + `getAdminSession()`. |
| SEC-4.1 | PASS | Parameterized Drizzle queries in `src/db/article-queries.ts`, `src/lib/auth.ts`, `src/lib/google-oauth.ts`. |
| SEC-4.2 | PASS | Article slugs carry UUID suffix (`${baseSlug}-${id.slice(0, 8)}`) in `src/lib/actions/articles.ts`. |
| SEC-4.3 | PASS | `src/lib/media-storage.ts` verifies magic bytes (`JPEG`, `PNG`, `WebP`, `GIF`; SVG blocked), caps D1 uploads at 1 MB, and serves via `/api/media/[id]` with `nosniff`. |
| SEC-5.1 | PASS | Zod schemas in `src/lib/validation/articles.ts` enforce `@gmail.com` or valid phone numbers and field lengths. |
| SEC-5.2 | PASS | `src/lib/article-markdown.ts` + `src/components/article-content.tsx` parse Markdown to React elements without raw HTML sinks. |
| SEC-5.3 | PASS | `sanitizeLinkHref` and `sanitizeImageSrc` reject `javascript:` and `data:` URLs. |
| SEC-5.5 | PASS | `sanitizeNextPath` in `src/lib/auth.ts` accepts only single-leading-slash relative paths. |
| SEC-6.1 | PASS | D1 rate limits on `user-signup`, `user-login`, `article-write`, and `media-upload`. |
| SEC-6.3 | PASS | `verifyTurnstile` enforced on signup and article publish (fails closed in production). |
| SEC-6.4 | PASS | Honeypot and `startedAt` floor enforced on signup and article submission. |
| SEC-6.7 | PASS | `assertSameOrigin()` on Server Actions, `sameOriginRequest` on `/api/media/upload`, and `state` + PKCE cookie on Google OAuth callback. |

## Findings

| ID | Severity | Finding | Status | Owner / date |
| --- | --- | --- | --- | --- |
| — | — | None open Critical/High in `src/` | Closed | maintainer / 2026-12-05 |

## Residual risk and follow-ups

- [ ] Configure `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` and `IMAGEKIT_PRIVATE_KEY` in Cloudflare Secrets before production deploy (owner: maintainer, 2026-12-05).
- [ ] Run `wrangler d1 migrations apply blackstudy --remote` before deploying to Cloudflare Workers (owner: maintainer, 2026-12-05).

## Verdict

- [x] Ready for local verification — no open Critical/High in added code.
