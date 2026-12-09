# Threat model — BlackStudy v1

Last updated: 2026-12-07. Owner: maintainer. Review when the feature surface
changes.

## 1. What we are protecting

| Asset | Why it matters | Where it lives |
| --- | --- | --- |
| Published catalog | The product. Tampering misleads students. | D1 `resources`, `subjects` |
| Pending contributions | Unreviewed links from the public | D1 `contributions` |
| Uploaded images and study files | Covers, inline images, question papers, notes, answer keys | D1 `media_uploads` (PDF/base64) or ImageKit CDN (large images) |
| Reviews | Public user-generated text and display names | D1 `reviews` |
| Admin session | Full moderation power | Signed HttpOnly cookie |
| Admin password + session secret | Keys to the panel | Cloudflare secret store |
| User accounts and password hashes | Identity, publishing rights | D1 `users`, `user_sessions` |
| Creator MCP tokens | Act as an author without a password | D1 `creator_access_tokens` (sha256 only) |
| Private diary entries | Personal writing that must not become public by accident | D1 `diary_entries`, owner-scoped server actions |
| Account email/phone identifiers | Sign-in and article-drop delivery | D1 `users`, `signup_challenges` |
| Pending signup OTP challenges | Proof of inbox control | D1 `signup_challenges`, short retention |
| Reviewer IP hashes | Abuse signal, pseudonymous | D1 `rate_limits`, short retention |
| Cloudflare/GitHub tokens | Deploy and repo control | GitHub/Cloudflare secret stores |

We store account emails and optional phone numbers. Passwords are PBKDF2
hashes, never plain text. Phone numbers are **not** SMS-verified in v1 because
DLT registration and per-SMS gateways are paid; a Gmail OTP is the verified
channel. We do not store payment data or analytics profiles. Uploaded images
and study files are magic-byte checked, size-capped and served from unguessable
UUID URLs; PDFs stay in D1 and large images use the CDN.

## 2. Actors

| Actor | Capability | Goal |
| --- | --- | --- |
| Student visitor | Read, review, bookmark locally, suggest links | Find material |
| Registered author | Sign up, sign in, publish, comment, change profile | Publish and participate |
| Connected AI client | Holds a scoped bearer token for one account | Draft and publish as that user |
| Credential attacker | Stuff passwords, replay cookies, abuse OTP/linking | Take over an account |
| Spammer / bot | Automated form posts, scraping | Links, ads, reputation |
| Malicious visitor | Crafted requests, XSS/CSRF attempts | Deface, phish, pivot |
| Compromised dependency | Code execution at build/runtime | Exfiltrate secrets |
| Maintainer | Admin panel, deploy | Operate the library |
| Cloudflare / GitHub | Platform trust boundary | Availability, CI |

## 3. Trust boundaries

```
Browser  --HTTPS-->  Cloudflare edge/WAF  -->  Worker (Next.js)
                                                    |
                                                    +--> D1 binding (private)
                                                    +--> Turnstile siteverify (fixed URL)
                                                    +--> i.ytimg.com (images, read-only)
```

- The browser is untrusted. Every field can be forged; every hidden field can
  be edited.
- The Worker is the only component allowed to touch D1. There is no public
  database endpoint and no service-role key in the client.
- `cf-connecting-ip` is set by Cloudflare and is the primary client IP source.
  On non-Cloudflare deployments the first `x-forwarded-for` hop is used; that
  header must be overwritten by the platform proxy, never trusted on a
  directly-exposed origin.
- Turnstile is the only outbound request made with user-supplied context, and
  its destination is a constant.
- The Creator MCP is an inbound boundary: Gemini, ChatGPT, Claude Code or Grok
  calls the Worker with a bearer token, and the Worker never calls the client
  back. Tokens are hashed in D1, scoped to three article permissions, and can
  only act as the user who approved them.
- Diary entries are account-private and stored separately from articles. The
  Creator MCP diary tools check the owner's `diary_ai_sharing` switch before
  every read or write. It defaults off; `/mcp` never exposes diary records.
  When enabled, connected Creator MCP clients can read matching entries and
  create entries on explicit user request. Audit events omit entry text.

## 4. Abuse cases and controls

| # | Abuse case | Control | Residual risk |
| --- | --- | --- | --- |
| T1 | Bot floods reviews/contributions | D1 rate limit per IP hash, honeypot, submit-time trap, Turnstile in production | Distributed IP pools; review queue |
| T2 | Stored XSS in review or title | React escaping, Zod length limits, no raw HTML, CSP report-only | CSP not enforcing yet |
| T3 | CSRF on admin action | SameSite=Lax cookie, Origin/Host check in every action, POST-only Server Actions | Same-site subdomain attacker (none today) |
| T4 | Admin password guessing | Rate limit, constant-time digest compare, long password requirement, no default | Credential reuse by maintainer |
| T5 | IDOR on moderation | No public IDs for admin actions; session checked server-side; status whitelist | Compromised admin cookie |
| T6 | Malicious suggestion link | `http(s)` only, URL parse, display destination, moderation before publish | Reviewer clicks a bad link |
| T7 | SQL injection | Drizzle parameterized queries, no raw SQL from input | Dependency bug |
| T8 | Secret leakage | `.env*` ignored, scan script, no `NEXT_PUBLIC_` secrets, masked logs | Screenshot/chat leak |
| T9 | Dependency compromise | Lockfile, `bun audit`, Dependabot, CodeQL, minimal deps | Zero-day |
| T10 | Cost exhaustion | Page size caps, search result cap, D1-backed rate limits, no polling | Large legitimate traffic |
| T11 | Scraping the catalog | Public by design; no auth | Acceptable |
| T12 | Spam review with a real-looking name | Manual hide, rate limit, Turnstile | Reputation nuisance |
| T13 | Password guessing / credential stuffing | PBKDF2 hashes, per IP+identifier rate limit, generic failure copy | Distributed IP pools; no breached-password list yet |
| T14 | OTP brute force or resend spam | 6-digit code hashed, 10-minute TTL, 5 attempts, 60-second resend cooldown, atomic counters | Email deliverability; shared-inbox access |
| T15 | Account pre-hijack by changing email to a victim Gmail | Profile email is frozen until a verified change flow exists; Google links only on an exact/canonical match | Legacy unverified rows need an audit |
| T16 | Stolen session cookie | HttpOnly/SameSite/Secure cookie, only `sha256(token)` stored, password change revokes other sessions | XSS before CSP enforcement; copied cookie |
| T17 | Open redirect after login/Google | `sanitizeNextPath` rejects external, protocol-relative, control-character and encoded-separator paths | Future callers must use the helper |
| T18 | Account enumeration | Specific Google-vs-password hint is a deliberate UX trade-off; password reset returns the same response for unknown addresses | Attacker can learn an account exists from the login hint |
| T19 | Password-reset abuse (spam, code guessing, wrong-account link) | One live challenge per Gmail (dots/+tags collapse), mailbox-keyed request limits, 15-minute TTL, 5 attempts, hashed code, generic response, all sessions revoked on success | Shared inbox access; email deliverability |
| T20 | Malicious account deletion (stolen session or shared device) | Delete requires the exact username, current password for password accounts, explicit acknowledgement, and same-origin check; sessions and content are removed immediately | Google-only accounts rely on session possession + acknowledgement |
| T21 | Stolen Creator MCP token replayed | `sha256` at rest, `bs_at_`/`bs_pat_` prefixes, expiry, per-token rate limit, instant revocation from `/creator-mcp` or the client, banned accounts rejected | Token copied from a client's local config before revocation |
| T22 | Consent phishing or cross-site consent | Consent page names the client and scopes; the POST is same-origin only (`requestIsSameOrigin`, fails closed); cookies are never accepted by the MCP transport; DCR clients grant nothing until a signed-in user approves | User approves a look-alike client they registered themselves |
| T23 | Audience confusion (token minted for another server) | RFC 8707 `resource` is checked at authorize and token time; mismatch returns `invalid_target`; missing `resource` is tolerated for clients that do not send it | Absent `resource` relies on https transport and token secrecy |
| T24 | Automated spam through a connected AI | The same hourly write quota, editorial gate (publish blocks, draft warns), cover rules and first-post moderation as the web editor; every save is scoped to the token's owner | A verified account can still publish poor-quality-but-passing content; admin can unpublish |
| T25 | Malicious or misleading upload through the MCP | Magic-byte detection (JPEG/PNG/WebP/GIF/PDF only), per-type size caps (PDF 1 MiB; image 1 MiB in D1 or 5 MiB on the CDN), 15 uploads/hour, pending moderation, `nosniff` + `Content-Disposition` on serving, and no server-side URL fetch | A PDF can still carry a reader exploit; the admin opens it in the browser's PDF viewer and must check copyright manually |
| T26 | Profile defacement or username squat through a stolen MCP token | Profile tools act only as the token's owner, reuse the web editor's Zod schema, reserved-word list and uniqueness check, rate-limit edits (12/hour), audit every change, and keep login email/phone read-only | A stolen token can still rewrite the public bio/avatar until revoked; revoke from `/creator-mcp` |
| T27 | Diary entry exposed through ID guessing, a public content route, or MCP | Separate `diary_entries` table; each page/action/export/tool filters by the authenticated `user_id`; diary pages are noindex; Creator MCP checks the sharing flag on every call; public MCP has no diary tools | When the user enables sharing, connected Creator MCP providers can receive matching diary text; server-side storage is readable by the platform |
| T28 | Diary text sent to an AI provider without the owner's sharing choice | Sharing defaults off; owner-only same-origin switch controls all Creator MCP diary tools; off-state returns instructions without reading or writing entries; every call rechecks D1 | Sharing is account-wide across existing Creator MCP connections; provider privacy settings apply while enabled |

## 5. Explicit non-goals for v1

- No arbitrary URL fetching or remote media import. Study files are uploaded as
  bytes and magic-byte checked; the server never fetches a user-supplied URL.
  Link-only contributions remain text, not a server-side download.
- No SMS OTP. DLT registration and a per-SMS gateway are paid; phone numbers are
  identifiers only, and Gmail OTP is the verified channel.
- No payments and no AI calls.
- No third-party analytics or ad scripts. Cloudflare's own request logs are
  the availability signal.

Adding any of the above requires a new threat-model section, new checklist
items, and a security review before merge.

## 6. Review triggers

Revisit this model when: a new upload type, storage provider or MCP write tool
is added, a new external script is introduced, the admin model changes, a new
subdomain is added, or a security review finds a High issue.
