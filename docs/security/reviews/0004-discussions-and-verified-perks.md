# Security change review — 0004

- **Change:** Verified account priority & perks, Reddit-style threaded discussions (`comments`) and moderation reports (`content_reports`), article action pills (`article_reposts` + local `Save`), authenticated review attribution (`reviews.user_id`), static student portrait avatars (`public/avatars/`), and error-page robot scene + Home CTA.
- **Author / date:** maintainer / 2026-12-06
- **PR / commit:** local working tree
- **Areas touched:** 3 access, 4 data, 5 input, 6 abuse, 9 cost
- **New external services / scripts:** None. Zero new packages; starter review DPs live locally under `public/avatars/student-*.jpg` (`'self'`).
- **Schema or migration:** `migrations/0009_discussions_and_verified_perks.sql` (`reviews.user_id`, `reviews.avatar_url`, `comments`, `content_reports`) and `migrations/0010_article_reposts.sql` (`article_reposts`).

## Gate results

| Command | Result | Evidence |
| --- | --- | --- |
| `bun run lint` | PASS | 5 warnings, 0 errors. |
| `bun run typecheck` | PASS | `tsc --noEmit` completed successfully. |
| `bun run security:verify` | PASS | Security scan passed; `bun audit` found no vulnerabilities in 726 packages. |
| `bun run build` | PASS | Next.js production build completed and generated all routes. |
| `bun run test:e2e` | PARTIAL | 61/66 passed in the last full run; repeated local runs hit the D1 signup rate limit and parallel dev-server timeouts. `bunx playwright test tests/e2e/smoke.spec.ts --project=mobile-chromium --workers=1` passed 7/7; mobile creator flow passed 1/1 in its isolated run. |
| `npx --no-install wrangler d1 migrations apply blackstudy --local -y` | PASS | Applied `0009` (11 commands) and `0010` (5 commands); `migrations list --local` confirms 0 pending |

## Checklist evidence

| ID | Status | Evidence |
| --- | --- | --- |
| SEC-3.1 | PASS | `submitReview` (`src/lib/actions/reviews.ts`), `postCommentOrReply` and `toggleArticleRepost` (`src/lib/actions/discussions.ts`) derive `userId`, `name`, and `avatarUrl` from `getCurrentUser()`; banned users rejected at session lookup. |
| SEC-3.4 | PASS | `deleteOwnComment` checks `existing.userId === user.id || isAdmin`; `decideContentReport` requires `assertSameOrigin()` + `getAdminSession()`. |
| SEC-4.1 | PASS | All queries in `src/db/discussion-queries.ts` and `src/db/queries.ts` use parameterized Drizzle builders. |
| SEC-5.1 | PASS | `src/lib/validation/discussions.ts` validates UUIDs, strips control chars, bounds `body` (`2..1200`), caps report reasons to an enum, and validates relative `pathname` values (`/^\/[^/]/`). |
| SEC-5.2 | PASS | Comment and report text render as React text nodes without raw HTML sinks. |
| SEC-6.1 | PASS | D1 rate limits on `comment-post` (25/hr, 60/hr verified), `article-repost` (40/hr), `review-submit`, and `content-report` (15/hr with duplicate open-report guard per `ipHash`). |
| SEC-6.3 | PASS | `verifyTurnstile` enforced on `submitReview` and top-level/nested `postCommentOrReply` when `TURNSTILE_SITE_KEY` is configured. |
| SEC-6.4 | PASS | Honeypot and `startedAt` timing floor enforced on `submitReview`, `postCommentOrReply`, and `reportDiscussionItem`. |
| SEC-6.5 | PASS | Reply nesting capped at depth `6` in `postCommentOrReply` to prevent unbounded recursive trees. |
| SEC-6.7 | PASS | `assertSameOrigin()` enforced on all new/updated Server Actions. |
