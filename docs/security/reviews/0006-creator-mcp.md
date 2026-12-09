# Security Review 0006 — Creator MCP

- **Change:** Authenticated Creator MCP (`POST /mcp/creator`) with OAuth 2.1 PKCE, Dynamic Client Registration, persistent refresh tokens, RFC 7009 revocation, and personal access tokens.
- **Author / date:** Agent session, 2026-12-07
- **PR / commit:** working tree (not committed yet)
- **Areas touched:** 3 access, 4 data, 5 input, 6 abuse, 8 deploy, 10 privacy
- **New external services / scripts:** none
- **Schema or migration:** `migrations/0021_creator_mcp.sql` — four tables (`creator_oauth_clients`, `creator_oauth_codes`, `creator_access_tokens`, `creator_mcp_audit`). Applied to local D1 only; remote D1 untouched. Addendum (2026-12-08): `migrations/0022_study_submissions.sql` adds `submitter_user_id`, `source`, `file_media_id`, `solution_media_id`, `solution_url`, `exam_year` on `contributions`, applied to local D1 only.

## Gate results

| Command | Result | Evidence |
| --- | --- | --- |
| `bun run lint` | PASS | 0 errors, 8 warnings; all warnings are pre-existing and outside the Creator MCP files (`scripts/*`, `turnstile-field.tsx`, `discussions.ts`). |
| `bun run typecheck` | PASS | `tsc --noEmit` completed with no output. |
| `bun run security:scan` | PASS | 380 files checked, wildcard-CORS allowlist names each credential-by-header endpoint. Re-run after final files are added. |
| Manual MCP smoke | PASS | Local `next dev` on port 3100 with a temporary PAT: `get_my_profile` → `update_my_profile` (set and clear bio/location/website/github/customLinks) → `upload_my_avatar` (PNG) → clear avatar. Rows and token removed afterwards. |
| `bun run security:audit` | PASS | `bun audit`: no vulnerabilities in 731 packages. |
| `bun run build` | PASS | `next build` finished with 0 errors; the route table lists `/mcp/creator`, `/mcp/creator/token`, `/mcp/creator/authorize`, `/mcp/creator/authorize/confirm`, `/mcp/creator/register`, `/mcp/creator/revoke`, `/api/creator/tokens` and all four `.well-known` documents. |
| `bun run test:e2e` | NOT RUN LOCALLY | Project policy: browser E2E runs only in GitHub Actions. Public `/mcp` contract tests remain in `tests/e2e/api.spec.ts`; no local run was performed. |

## Checklist evidence

| ID | Status | Evidence |
| --- | --- | --- |
| SEC-3.1 | PASS | Bearer verification in `src/lib/creator/oauth.ts` (`verifyBearerToken`) rejects unknown prefixes, unknown hashes, revoked rows, expired rows and `role === "banned"`. Tokens are 32 random bytes with a `bs_at_` / `bs_pat_` prefix. |
| SEC-3.2 | PASS | Every article query is scoped by `authorId` derived from the token (`loadOwnedArticle`, `getEditableArticleById`, `list_my_articles`). No tool accepts a user id. Scope checks (`articles:write`, `articles:publish`) run before writes. |
| SEC-3.4 | PASS | The MCP and OAuth endpoints authenticate with an `Authorization` header only; no cookie is read or set. The two cookie-authenticated posts (PAT management and the consent submit) call `requestIsSameOrigin` in `src/lib/security.ts`, which compares `Origin` to `Host` and fails closed when the header is absent. Live check: cross-origin consent POST → 403, missing Origin → 403, same-origin anonymous → 303 to `/login`. |
| SEC-4.1 | PASS | Only `sha256(token)` is stored for access, refresh and personal tokens. Authorization codes are stored as `sha256(code)` and are single-use with a 10-minute TTL. Raw credentials are returned once. The audit table stores event, slug and token id, never a credential. |
| SEC-5.1 | PASS | PKCE verifier is checked against `^[A-Za-z0-9\-._~]{43,128}$` and S256 only; redirect URIs must be absolute https or loopback http and must exactly match a registered client (`validateRedirectUri`, `redirectUriMatches`, `redeemAuthorizationCode`). `resource` is validated with RFC 8707 rules. Article input still goes through `articleSubmissionSchema`. |
| SEC-5.2 | PASS | All responses are JSON or React-rendered text; no `dangerouslySetInnerHTML`, `innerHTML` or raw HTML path was added. Client names are length-limited before storage and rendered through React escaping. |
| SEC-5.3 | PASS | All new queries use Drizzle predicates; no `sql.raw` or string interpolation of user input. The only raw SQL fragment is a parameterized `count(*)` in the shared article service. |
| SEC-5.6 | PASS | OAuth redirects are browser `303` responses to a pre-registered URI; the server never fetches a user-supplied URL during this flow. Cover-image URLs continue through the existing article validation and media rules. |
| SEC-6.1 | PASS | `mcp:creator` is 120 requests/min per token; `mcp:token`, `mcp:register` and `mcp:revoke` use `apiRateLimit`; consent is 20 attempts/hour per user; PAT creation is 10/hour per user; article writes reuse the shared `article-write` hourly quota. |
| SEC-6.2 | PASS | `publish_article` runs the shared `persistArticle` path, so first-post moderation, the hourly quota, cover requirements and the editorial quality gate are identical to the web editor. `src/lib/article-quality.ts` blocks on publish and warns on draft. |
| SEC-6.3 | PASS | No credential is logged. The audit detail is limited to 300 characters and contains the slug/client name only. Responses use `cache-control: no-store` on token, registration and revocation endpoints. |
| SEC-6.4 | PASS | `*` CORS is limited to the MCP transport and OAuth discovery documents. These endpoints carry credentials in a header, never a cookie, so a hostile page cannot ride an ambient session. Cookie-authenticated PAT management and the consent POST are same-origin only via `requestIsSameOrigin`. The allowlist in `scripts/security-scan.mjs` names every file. |
| SEC-6.7 | PASS | No new dependency was added; banners, copy icons and animation use packages already in `package.json` (GSAP, Lucide). |

## Local end-to-end smoke test (2026-12-07)

Run against `next dev` on `http://localhost:3000` with `curl`; nothing was deployed. A temporary `kind = "pat"` row was inserted into local D1 so the transport could be exercised as a signed-in author, then deleted along with every row it created (verified `article_left = 0`, `token_left = 0`, `client_left = 0`, `audit_left = 0`).

| Step | Result |
| --- | --- |
| `GET /.well-known/oauth-authorization-server` | 200; issuer, authorization, token, registration and revocation endpoints; `response_types_supported: ["code"]`; `code_challenge_methods_supported: ["S256"]`. |
| `GET /.well-known/oauth-protected-resource` | 200; `resource` matches the MCP URL; authorization server listed. |
| `POST /mcp/creator` without a token | 401 with `WWW-Authenticate: Bearer resource_metadata="…/.well-known/oauth-protected-resource/mcp/creator"`. |
| `POST /mcp/creator/register` | 201; `client_id`, `token_endpoint_auth_method: "none"`, default scope. |
| `GET /mcp/creator/authorize` | 200 consent page naming the client; anonymous visitors get the sign-in path. Unknown `client_id` renders “Unknown app” instead of a broken flow. |
| Token endpoint errors | `invalid_target` for a foreign `resource`, `invalid_grant` for a bad code, `invalid_client` (401) for an unknown client, `unsupported_grant_type` for `password`. |
| `OPTIONS /mcp/creator` | 204; `access-control-allow-origin: *`, headers limited to content-type, authorization and the MCP protocol headers. |
| Consent POST guard | Cross-origin → 403, missing Origin → 403, same-origin anonymous → 303 to `/login?next=%2Fmcp%2Fcreator%2Fauthorize`. |
| `initialize` / `tools/list` | 200; `serverInfo.name = blackstudy-creator`, protocol `2025-06-18`, six tools returned. |
| `whoami` | Correct username, `role: member`, three scopes, `credential: "pat"`, hourly quota 20. |
| `save_article_draft` | Created a draft owned by the token's user; `status: "draft"`, no quality warnings; audit row `draft_saved`. |
| `publish_article` with a 49-word body | Blocked (`isError: true`) with the exact fix: “The body is 49 words… at least 300”. Article stayed `draft`. |
| `publish_article` with a 307-word body and cover | `status: "pending"`, `needsReview: true`, first-post moderation message, one non-blocking length warning. |

## Post-review hardening (2026-12-07, before deploy)

| Change | Why | Control |
| --- | --- | --- |
| OAuth `state` cap raised from 512 to 8192 bytes in `src/lib/creator/consent.ts`. | Gemini's custom-app flow sends an encrypted `state` blob larger than 512 bytes. The confirm POST rejected a legitimate Google redirect with `state is too long.` after the user had approved. | `state` is still echoed verbatim and never stored. The cap only rejects absurd payloads; 8 KB stays inside browser and Cloudflare URL limits. |
| `logo_uri` added to RFC 9728 / RFC 8414 metadata, DCR responses and MCP `serverInfo.icons`. | Clients had no square brand asset for the account-linking and connector screens. | Static SVG (`/creator-mcp/blackstudy-logo.svg`) and PNG fallback are served from `public/`; no remote fetch, no user input. Google's Connected Apps Platform additionally requires a 500x500+ SVG logo uploaded in its console — the same asset is ready for that step. |

Evidence: [`state is too long`](evidence/creator-mcp-state-too-long.png) — live Pages error on 7 Dec 2026 before the cap change.

## File-submission addendum (2026-12-08)

`upload_study_file` → `submit_study_material` adds the first user-supplied binary surface, backed by `migrations/0022_study_submissions.sql` (local only).

| Control | Evidence |
| --- | --- |
| Type is decided by magic bytes, not the filename or client MIME: JPEG/PNG/WebP/GIF/PDF only. | `detectImageMime`, `detectPdfMime`, `detectSubmissionMime` in `src/lib/media-storage.ts`. |
| Size caps: PDF 1 MiB in D1; images 1 MiB in D1 or 5 MiB on the CDN. Larger files are rejected with a specific message. | `storeSubmissionFile`, `storeArticleMedia`, `D1_MAX_UPLOAD_BYTES`, `CDN_MAX_UPLOAD_BYTES`. |
| A `fileId` is bound to the uploader and `purpose = "submission"`; another account cannot attach it. | `loadOwnedSubmissionFile`. |
| Quotas: 15 uploads/hour and 6 submissions/hour per account, on top of the 120/min transport limit. | `callCreatorTool` cases `upload_study_file` and `submit_study_material`. |
| Nothing is public until moderation. A row starts `pending` with `source = "mcp"`; approval publishes the resource and creates the answer-key row. | `src/lib/actions/admin.ts`, `/admin/contributions`. |
| Serving is `application/pdf` (or image), `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`, immutable cache. | `src/app/api/media/[id]/route.ts`. |
| No server-side URL fetch, so the SSRF surface Gemini suggested does not exist. | `readHttpUrl` validates scheme/host only; the URL is stored as text and opened by the reviewer. |
| Profile edits are scoped to the token's user, use the same Zod profile schema as the web editor, re-check username uniqueness, and cannot change the login email or phone. | `get_my_profile`, `update_my_profile`, `upload_my_avatar` in `src/lib/mcp/creator-tools.ts`; audit events `profile_updated` / `avatar_uploaded`. |

Residual risk: a PDF can still carry a reader exploit, and copyright is a human check. The admin opens files in the browser's PDF viewer and must reject paid textbook scans. Pending files are reachable by unguessable UUID before approval; do not treat the URL as a secret. A stolen MCP token can edit the public profile within the same quota; email/phone remain frozen, and every edit is audit logged so the owner can see what changed.

## Deployment record (2026-12-07)

- Remote D1 migrations `0019_article_cover_gallery.sql`, `0020_password_reset.sql` and `0021_creator_mcp.sql` applied with explicit user authorization.
- Worker version `c8140088-23d6-4dd9-a669-a9e2e96a46f0`; Pages proxy deployment `e654a18a.blackstudy.pages.dev`.
- Live checks: AS, PRM and OIDC metadata return 200 with `logo_uri`; `/mcp/creator` still returns 401 with the `WWW-Authenticate` challenge; `/creator-mcp` returns 200 with the four-shot Gemini gallery; the SVG logo, PNG icons and WebP screenshots return 200; DCR returns 201 with `logo_uri`; the consent page renders with a 2,000-byte `state`. The temporary DCR client was deleted (`changes: 1`).

## Findings

| ID | Severity | Finding | Status | Owner / date |
| --- | --- | --- | --- | --- |
| F-01 | Low | Open Dynamic Client Registration lets anyone create client rows. A client id alone grants nothing, the consent screen still requires a signed-in user, and registration is rate-limited to 10/min/IP. Unused rows accumulate. | Accepted | Cleanup job if volume becomes real |
| F-02 | Low | Refresh tokens are long-lived and, per Google's Persistent Linking requirement, are not rotated. A stolen refresh token stays valid until revoked or 30 days of disuse. Tokens are hashed, scoped, audited and revocable from `/creator-mcp` or the client. | Accepted | Monitor audit volume |
| F-03 | Info | Google currently limits Gemini custom apps to personal accounts, 18+, in the US, with History on. This is a Google product constraint, not a server control. | Accepted | Documented on `/creator-mcp` |

## Residual risk and follow-ups

- [x] Apply `0021_creator_mcp.sql` to remote D1 only with explicit user permission at deploy time. Applied 2026-12-07 with the user's authorization, together with `0019` and `0020`.
- [ ] Consider a periodic prune for expired authorization codes and unused OAuth clients if registration volume grows.
- [ ] CI E2E should include the OAuth happy path against a local server (DCR → consent → token → `whoami`), not just the public `/mcp` contract.

## Verdict

- [x] Ready to merge. Lint, typecheck, security scan, audit and build all pass; local protocol smoke test covered discovery, DCR, the 401 challenge, error codes (`invalid_target`, `invalid_grant`, `invalid_client`, `unsupported_grant_type`), CORS preflight and the consent origin guard.
- [ ] Blocked.
