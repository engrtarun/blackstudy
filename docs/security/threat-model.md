# Threat model — BlackStudy v1

Last updated: 2026-12-02. Owner: maintainer. Review when the feature surface
changes.

## 1. What we are protecting

| Asset | Why it matters | Where it lives |
| --- | --- | --- |
| Published catalog | The product. Tampering misleads students. | D1 `resources`, `subjects` |
| Pending contributions | Unreviewed links from the public | D1 `contributions` |
| Reviews | Public user-generated text and display names | D1 `reviews` |
| Admin session | Full moderation power | Signed HttpOnly cookie |
| Admin password + session secret | Keys to the panel | Cloudflare secret store |
| Reviewer IP hashes | Abuse signal, pseudonymous | D1 `rate_limits`, short retention |
| Cloudflare/GitHub tokens | Deploy and repo control | GitHub/Cloudflare secret stores |

We do **not** store: passwords for visitors, email addresses (email is optional
on contributions and is not displayed), payment data, uploads, or analytics
profiles.

## 2. Actors

| Actor | Capability | Goal |
| --- | --- | --- |
| Student visitor | Read, review, bookmark locally, suggest links | Find material |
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
- `cf-connecting-ip` is set by Cloudflare and is the only accepted client IP
  source. `X-Forwarded-For` is ignored for rate limiting.
- Turnstile is the only outbound request made with user-supplied context, and
  its destination is a constant.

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

## 5. Explicit non-goals for v1

- No file uploads. Suggestions are links. This removes malware scanning,
  storage ACLs, and signed-URL work from the launch surface.
- No accounts, no email, no password reset, no OAuth.
- No payments and no AI calls.
- No third-party analytics or ad scripts. Cloudflare's own request logs are
  the availability signal.

Adding any of the above requires a new threat-model section, new checklist
items, and a security review before merge.

## 6. Review triggers

Revisit this model when: accounts or uploads are added, a new external script
is introduced, the admin model changes, a new subdomain is added, or a
security review finds a High issue.
