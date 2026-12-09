# Auth logic bug list — login, signup, Google, phone

Status: **Audit complete. Fix pass applied on 2026-12-07 — see the table below.**
Date: 2026-12-07
Scope: `/login`, `/signup`, server actions in `src/lib/actions/user-auth.ts`,
`src/lib/actions/profile.ts`, `src/lib/auth.ts`, `src/lib/google-oauth.ts`,
Google OAuth routes, session/rate-limit helpers, auth UI state.
Method: five-axis review (`code-review-and-quality`) + reproduce/localize/root-cause
(`debugging-and-error-recovery`) + Hunter/Skeptic/Referee scan-only method from
[`codexstar69/bug-hunter`](https://github.com/codexstar69/bug-hunter).
No production data was queried. No local E2E run.

Severity:

- **P0** — account takeover / identity corruption / permanent lockout / open redirect.
- **P1** — auth bypass enabler, trust break, or large real-user lockout.
- **P2** — security weakness, misleading flow, or deployment-dependent failure.
- **P3** — edge case, copy, or hardening debt.

FIFO rule: this list is the queue. Fixes start only after explicit permission,
in the order below (P0 first, one change at a time, regression test first).

---

## Fix status (2026-12-07)

| ID | Status | What changed / what is left |
| --- | --- | --- |
| AUTH-01 | **Mitigated** | Profile email is frozen server-side and read-only in the UI. A verified Gmail change flow is still TODO. |
| AUTH-02 | **Mitigated** | Signup rejects dot/`+tag` Gmail duplicates; Google lookup is ordered (google id → exact email → canonical) and refuses ambiguous auto-link. Canonical DB index + duplicate backfill still TODO. |
| AUTH-03 | **Fixed** | `migrations/0020_password_reset.sql` + `src/lib/actions/password-reset.ts`: 15-minute hashed code, 5 attempts, one live challenge per Gmail (dots/+tags collapse), generic anti-enumeration response, mailbox-keyed request limits, every session revoked on success, `/forgot-password` and `/reset-password` linked from login. |
| AUTH-04 | **Fixed** | New `src/lib/next-path.ts` + `tests/unit/next-path.test.ts`; raw and percent-encoded controls/separators are rejected. |
| AUTH-05 | **Fixed** | `changeUserPassword` revokes every other session and says so. |
| AUTH-06 | **Open (decision)** | Phone ownership is still unverified; the ₹0 trade-off is now explicit in the threat model/checklist. |
| AUTH-07 | **Fixed** | Login limits key on IP + identifier (no campus-NAT lockout), a separate high per-account ceiling catches distributed guessing, platform IP fallback added, signup cap raised to 20/hour. |
| AUTH-08 | **Fixed** | HttpOnly challenge cookie resumes the OTP step after refresh; “Use a different Gmail” clears the challenge server-side. |
| AUTH-09 | **Fixed** | Google username allocator uses `usernameSchema` (reserved names, leading-underscore and all-digit rules included). |
| AUTH-10 | **Accepted** | Production keeps generic login failure copy (anti-enumeration). Development builds now say whether no local account matched or the password was wrong, so local testing is not opaque. |
| AUTH-11 | **Fixed** | Google button is hidden when unconfigured; config text replaced with a generic message. |
| AUTH-12 | **Fixed** | A configured secret + missing token now fails closed in production; service-outage fallback remains. |
| AUTH-13 | **Fixed** | `threat-model.md` and `security-checklist.md` now model accounts, OTP, OAuth, sessions and phone limits. |
| AUTH-14 | **Fixed** | `next` survives Google errors, DB/session failures return a clean redirect, ambiguous link is a clean error, and preview hosts get `google_preview` instead of a callback/cookie mismatch. |
| AUTH-15 | **Fixed** | Resend is claimed atomically before sending; wrong-code attempts increment atomically. |
| AUTH-16 | **Fixed** | Mode switch clears the stale OAuth error; login/signup links preserve the correct `next` default. |
| AUTH-17 | **Open** | Exact-string DB unique index remains; all app writes lowercase, so this is latent until an import/seed writes mixed case. |
| AUTH-18 | **Fixed** | Canonical SQL only strips Gmail dots/tags; lookup order is deterministic. |
| AUTH-19 | **Fixed** | An all-digit username falls back to username lookup when phone lookup misses. |
| AUTH-20 | **Fixed** | Suspension is checked before password correctness. |
| AUTH-21 | **Fixed** | UNIQUE errors are mapped by constraint (`users.email` vs username); email is frozen. |
| AUTH-22 | **Fixed (core)** | Expired-session prune is awaited; password change revokes other sessions, reset/ban revokes all, and both the account page and admin panel now list every active session with browser, coarse location, sign-in method and last-seen time. Users and admins can revoke one device or all of them. Session rotation on every request remains open. |
| AUTH-23 | **Mitigated** | Minimum is now 10 characters with a common-password blocklist for signup, password change and admin creation. PBKDF2 stays at 100k because Workers Web Crypto caps it; no breached-password API (paid/third-party) yet. |

Verification for this pass: `bun test tests/unit` (17 tests),
`bun run typecheck`, `bun run security:scan`, plus targeted `eslint` on every
touched file (results recorded below). Full-repo `bun run lint` currently stops
on a pre-existing `react-hooks/set-state-in-effect` error in the user's WIP
`src/components/forms/article-editor.tsx`, which this pass does not touch.
E2E stays on GitHub Actions per `AGENTS.md`.

---

## 0. The symptom you reported, decoded

> "Account bana hua hai, password daalte hoon to error aata hai — this is a Google account, but password?"

This is not one bug. It has four possible causes, and at least two are real
logic bugs in this codebase:

1. **The account really is Google-only.** Google sign-in created it with
   `password_hash = NULL` (`src/lib/google-oauth.ts:159`). Password login then
   returns "This account uses Google Sign-In" (`src/lib/actions/user-auth.ts:435-440`).
   The message is technically correct, but there is **no password-reset or
   set-password entry point on the login page**, and the message says the Google
   button is "above" while it is actually **below** the Sign in button.
2. **Two accounts exist for the same Gmail.** Signup compares emails exactly
   (`src/lib/actions/user-auth.ts:48-59`), while Google login treats
   `john.doe@gmail.com` and `johndoe@gmail.com` as the same mailbox
   (`src/lib/google-oauth.ts:102-127`). Gmail also ignores `+tag`, which neither
   path normalizes. The user can create a password account on one spelling and a
   Google-only account on another; Google login uses `limit(1)` with no
   `ORDER BY`, so it can pick the wrong row. That produces exactly "I made a
   password, but it says Google account."
3. **The profile email was changed without verification.** `updateProfile`
   writes `users.email` directly (`src/lib/actions/profile.ts:101-115, 141-154`).
   That email is also a login identifier and the key Google login links on.
4. **There is no password reset at all.** A password user who forgets the
   password has no Gmail OTP reset. Google sign-in can accidentally act as a
   recovery path if the same Gmail has a Google account, but the UI never says
   so, and it silently links Google to the account.

The full findings below explain which is which.

---

## P0 — fix before any further auth work

### AUTH-01 — Unverified profile email change can pre-hijack a Gmail / Google account

**Severity:** P0 (account linking takeover, privacy leak)
**Files:** `src/lib/actions/profile.ts:64-181`, `src/lib/validation/articles.ts:453-495`,
`src/components/forms/profile-settings-form.tsx:235-254`, `src/lib/actions/user-auth.ts:411-453`,
`src/lib/google-oauth.ts:109-127`.

**What the code does**

- The profile form exposes `email` as "Gmail for drop alerts (private)" and says
  it is "a second sign-in option" (`profile-settings-form.tsx:250-253`).
- `updateProfile` checks only whether another row already has that exact email
  (`profile.ts:101-115`), then writes it (`profile.ts:147`). It does **not** send
  an OTP to the new Gmail, does not require the current password, does not
  notify the old email, and does not record any verification timestamp.
- `loginUser` resolves email/phone/username from that column
  (`user-auth.ts:411-429`).
- `findOrCreateGoogleUser` links a Google identity to the row whose `email`
  matches (`google-oauth.ts:109-127`).

**Real trigger**

1. Attacker creates a normal BlackStudy account with their own Gmail.
2. Attacker opens profile settings and changes the email to
   `victim@gmail.com` (victim has not signed up yet).
3. No code is sent to `victim@gmail.com`; the write succeeds.
4. Victim later clicks "Continue with Google" with `victim@gmail.com`.
5. Google login finds the attacker's row by email, attaches the victim's
   `google_id`, and creates a session for the **attacker's account**.
6. The victim is now writing inside an account the attacker still controls with
   the password. The attacker can also receive the victim's article-drop emails.

**Referee:** REAL_BUG. The only guard is "signed in", which proves control of
the old account, not ownership of the new Gmail.

**Fix direction (not applied):** require a Gmail OTP before writing a new email;
store `email_verified_at`; never use an unverified email for login or Google
linking; require current password/re-auth; notify the old address. Add a
regression test where an unverified email change cannot be used to log in or
link Google.

---

### AUTH-02 — Gmail canonicalization split-brain: duplicate accounts and wrong-row login

**Severity:** P0 (identity corruption, wrong account, the reported symptom)
**Files:** `src/lib/actions/user-auth.ts:48-59, 131-161, 270-278, 411-429`,
`src/lib/google-oauth.ts:102-127`, `src/db/schema.ts:367-370`,
`src/lib/validation/articles.ts:50-84`.

**What the code does**

- Signup conflict check: `eq(users.email, email)` — exact string, after
  lowercasing (`user-auth.ts:48-59`).
- The Gmail regex accepts dots and `+` tags (`validation/articles.ts:50-64`).
- Google login: exact email OR a dot-stripped local part for any stored email
  (`google-oauth.ts:102-127`). Plus tags are **not** stripped.
- `users_email_unique` is a unique index on the exact string only
  (`schema.ts:368`).
- The Google lookup uses `.limit(1)` with no `ORDER BY`
  (`google-oauth.ts:127`).

**Real trigger (A: dot variants)**

1. Sign up with `john.doe@gmail.com` + password. Verify the OTP (it lands in the
   same inbox as `johndoe@gmail.com`).
2. Sign up with `johndoe@gmail.com` via Google (or with password). Both pass the
   exact conflict check because the strings differ.
3. Later, Google sign-in with `johndoe@gmail.com` matches the exact row **and**
   the dot-stripped row. SQLite returns whichever row the plan reaches first.
4. The user lands in the wrong account, or a password login resolves to the
   Google-only row and says "This account uses Google Sign-In."

**Real trigger (B: plus tags)**

1. Sign up with `john+notes@gmail.com` + password. Gmail delivers the OTP to
   `john@gmail.com`.
2. Google sign-in returns `john@gmail.com` (or the base spelling). The plus row
   is not matched by exact or dot-strip, so a third account can be created.
3. The plus account and the Google account are two identities for one person.

**Referee:** REAL_BUG. This is the most likely explanation for "I created a
password account but it says it is a Google account." The arbitrary `limit(1)`
makes the result non-deterministic, so the bug is not reliably reproducible on
the first try — which is why it feels random in production.

**Fix direction (not applied):** add a canonical `gmail_key` (lowercase, strip
dots, cut `+tag` for `@gmail.com` only), put a unique index on it, and use it for
signup conflicts, login lookup, profile email changes, and Google linking.
Backfill and audit existing duplicates before enabling the unique index. Until
then, order the Google lookup by `google_id` match first, exact email second,
dot-strip third, and refuse to auto-link when more than one row matches.

---

### AUTH-03 — No password reset and no set-password path from login

**Severity:** P0 (permanent lockout for password users; exact reported symptom)
**Files:** `src/lib/actions/user-auth.ts:389-454`,
`src/lib/actions/profile.ts:224-280`,
`src/components/forms/profile-settings-form.tsx:425-493`.

**What the code does**

- `loginUser` has no "forgot password" branch and no recovery token
  (`user-auth.ts:389-454`).
- The only set-password form lives inside the signed-in profile editor
  (`profile-settings-form.tsx:425-493`).
- A Google-only account can set a password **after** signing in with Google
  (`profile.ts:249-265` skips the current-password check when
  `password_hash` is null).
- A password-only account that forgot the password cannot reach that form.
- The login error says "Click 'Continue with Google' above"
  (`user-auth.ts:438`), but `GoogleSection` is rendered after the submit button
  (`auth-forms.tsx:195-203`).

**Real trigger**

1. User creates a password account, logs out, forgets the password.
2. Login page offers no reset link and no OTP recovery.
3. If the same Gmail has a Google account, clicking Google may link and sign
   them in, but nothing tells them that; if it does not, they are locked out.
4. Google-only user types a password: the message says "use Google above", the
   button is below, and there is no "set a password" link. They conclude the
   account is broken.

**Referee:** REAL_BUG (missing recovery path). The Google-only message itself is
correct; the product has no recovery contract around it.

**Fix direction (not applied):** add a Gmail OTP reset flow (reuse
`signup_challenges` / Brevo, ₹0), a "Forgot password?" link, and a
"Set a password" path for Google-only users. Keep the same email template and
rate limits. Do not redesign the auth UI; add the minimum entry points.

---

### AUTH-04 — Open redirect in `sanitizeNextPath` via tab/CR/LF

**Severity:** P0 (post-login phishing redirect)
**Files:** `src/lib/auth.ts:229-240`, `src/app/api/auth/google/callback/route.ts:141-142`,
`src/app/api/auth/google/route.ts:14-16`, `src/lib/actions/user-auth.ts:306, 451`.

**What the code does**

`sanitizeNextPath` rejects `//` and `/\`, but does not reject control characters
inside the path:

```ts
if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
  return fallback;
}
```

A tab/CR/LF survives the check. The Google callback then does:

```ts
const destination = sanitizeNextPath(saved.nextPath, "/write");
return NextResponse.redirect(new URL(destination, url.origin));
```

**Proof (read-only, Node URL parser)**

```text
new URL("/\t/evil.com", "https://blackstudy.pages.dev").href
=> "https://evil.com/"
```

The same is true for `\n` and `\r`. An attacker can send
`/api/auth/google?next=/%09/evil.com` (or `/login?next=/%09/evil.com` and use the
Google button), have the victim complete Google sign-in, and land on
`evil.com` — a credible phishing page that can say "session expired, sign in
again."

**Referee:** REAL_BUG. The `new URL()` call is the exact normalization step that
turns the tab into `//evil.com`.

**Fix direction (not applied):** reject any `\u0000-\u001f\u007f` and any
whitespace; parse with `new URL(value, origin)` and require
`parsed.origin === origin`; only then allow `pathname + search + hash`. Add
tests for tab, CR, LF, `//`, `/\`, and encoded `%09`.

---

## P1 — fix immediately after P0

### AUTH-05 — Password change does not revoke other sessions; Google-only set-password needs no fresh proof

**Severity:** P1 (session theft becomes persistent account access)
**Files:** `src/lib/actions/profile.ts:224-280`, `src/lib/auth.ts:120-159`.

`changeUserPassword` updates `password_hash` but never deletes other
`user_sessions` rows, never rotates the current session, and for a Google-only
account does not require a fresh Google sign-in. If a session is stolen (shared
device, XSS, copied cookie), the attacker can set a password and keep logging in
even after the victim changes it. Fix: delete all other sessions on password
change; require fresh auth for Google-only accounts; notify the account email;
add "log out all devices".

### AUTH-06 — Phone number is never verified, but it is a login identity

**Severity:** P1 (trust/abuse; documented ₹0 trade-off, not an accident)
**Files:** `src/lib/validation/articles.ts:50-84`,
`src/lib/actions/user-auth.ts:119-129`, `docs/security/phone-verification.md`.

`parseGmailOrPhone` only checks the format. Phone signup stores the phone and
sends the OTP to a Gmail (`user-auth.ts:119-128`). The phone is then accepted by
`loginUser` (`user-auth.ts:413-418`). Anyone can claim a random or someone
else's number, blocking the real owner from registering it; the number is never
proven. This is not a hidden code bug — the decision record says so — but the UI
presents "Gmail or phone" as two equal signup methods without saying the phone
is unverified.

Options (no code now):

1. **Zero-cost, recommended:** Gmail OTP is the only verified identity; phone is
   a profile/contact field, not a login identifier, until SMS is funded.
2. Keep phone login, label it "unverified", and require Gmail for recovery.
3. Add SMS OTP only if the ₹0 budget changes (DLT + per-SMS costs).

### AUTH-07 — Login/signup rate limits are IP-only: shared campus NAT lockout + distributed brute force

**Severity:** P1 (real users locked out; attackers bypass)
**Files:** `src/lib/actions/user-auth.ts:107, 229, 325, 403`,
`src/lib/security.ts:161-166, 191-227`.

Login allows 10 attempts per IP per 15 minutes. Signup allows 8 per IP per hour.
On a college Wi-Fi / hostel NAT, 10 login attempts across all students in 15
minutes locks the entire network out. On the other side, there is no per-account
counter, so an attacker with rotating IPs can keep guessing. Fix: rate limit by
both IP and account identifier; make the IP cap much higher for login; add
per-account exponential backoff; do not let one NAT block everyone.

Also: `getClientIp` returns `"unknown"` when `cf-connecting-ip` is absent. On
Render/Docker (both supported by this repo) every user shares `"unknown"`, so the
first 10 logins in 15 minutes block the whole site. Fix: trust a configured
proxy header or derive the IP from the platform.

### AUTH-08 — Signup OTP step lives only in client state; refresh orphans the challenge

**Severity:** P1/P2 (real-user lockout, wasted OTP emails)
**Files:** `src/components/forms/auth-forms.tsx:245-271, 492-577`,
`src/lib/actions/user-auth.ts:79-209`.

`pendingChallenge` comes from `useActionState`; the `challengeId` is not in the
URL or a cookie. Reloading the OTP screen, or the mobile browser killing the tab,
loses the challenge id. The server row remains until expiry; the user must
re-submit the whole form, which creates a second challenge and sends a second
code. A few retries can hit the 8/hour IP signup limit. Fix: store the challenge
id in a short-lived HttpOnly cookie (or a route param) and resume the OTP step;
do not require a new account submission.

### AUTH-09 — Google username allocation bypasses reserved and invalid username rules

**Severity:** P1/P2 (impersonation, inconsistent accounts)
**Files:** `src/lib/google-oauth.ts:62-85`, `src/lib/validation/articles.ts:86-124`.

`allocateUniqueUsername` checks only whether the candidate exists. It does not
use `RESERVED_USERNAMES`, and it does not enforce the `usernameSchema` regex. A
Google user named "Admin" can get `admin` if it is free; a name beginning with
`_` can produce a username that normal signup rejects. The final fallback
`user-${random}` is also not re-checked. Fix: reuse `usernameSchema` and the
reserved set inside the allocator; retry on collision; never bypass the same
rules the public form uses.

### AUTH-10 — Account enumeration through distinct auth errors

**Severity:** P1/P2 (phishing and credential-stuffing aid)
**Files:** `src/lib/actions/user-auth.ts:131-161, 431-448`.

Signup says "An account with this Gmail already exists"; login says "This
account uses Google Sign-In" or "Incorrect password". An attacker can learn
whether a Gmail/username exists and which auth method it uses. The UX benefit is
real, but the cost is enumeration. Fix: use a generic "If an account exists, we
sent a code" pattern for reset/signup; keep the specific message only when the
user has already proven control of the inbox.

---

## P2 — security/flow weaknesses

### AUTH-11 — Google button is shown even when Google is not configured, and leaks setup instructions

**Files:** `src/components/forms/auth-forms.tsx:75-118`,
`user-auth.ts` OAuth messages in `auth-forms.tsx:18-27`,
`src/app/api/auth/google/route.ts:19-24`.

`GoogleSection` always renders the link; `googleEnabled` only controls an
`sr-only` note. Clicking it when keys are missing redirects to
`/login?error=google_unconfigured`, which shows end users:
"Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .dev.vars (callback:
/api/auth/google/callback)." That is a broken button plus internal config
disclosure. Fix: hide/disable the button when `enabled` is false; log the config
error server-side; show a generic "Google sign-in is unavailable" message.

### AUTH-12 — Turnstile fails open when the token is missing or the service is unavailable

**Files:** `src/lib/security.ts:241-286`, `src/lib/actions/user-auth.ts:115-117`.

`verifyTurnstile` returns `"unavailable"` when no token is present, even when a
secret is configured; `turnstileRejected` only rejects `"failed"`. A bot can omit
the field or block the widget and still sign up. The comment says this is a
deliberate fallback for adblockers/VPNs, and the honeypot + IP rate limit remain
— but the IP limit is the weak part (AUTH-07). Decide explicitly: either accept
this risk and document it, or make a missing token `"failed"` in production and
provide a supporting fallback for real users.

### AUTH-13 — Security docs still say there are no visitor accounts, no OAuth, no password reset

**Files:** `docs/security/security-checklist.md:136`,
`docs/security/threat-model.md:69-79`.

Both files are false for the current app. The threat model explicitly says "No
accounts, no email, no password reset, no OAuth." That means the live auth
surface has never been threat-modeled: credential stuffing, OTP abuse, account
linking, email change, session theft, and enumeration are not covered. Fix:
update both documents and add auth-specific release blockers before the next
deploy.

### AUTH-14 — Google OAuth edge cases: lost `next`, preview callback mismatch, uncaught DB insert

**Files:** `src/app/api/auth/google/callback/route.ts:17-21, 129-142`,
`src/lib/google-oauth.ts:39-48`.

- `loginErrorRedirect` drops the `next` path, so a failed Google login loses the
  destination.
- `resolveGoogleCallbackUrl` uses `NEXT_PUBLIC_SITE_URL` on any non-local host.
  On a Cloudflare preview URL, Google is sent to the production callback while
  the state cookie lives on the preview host; the callback fails with
  `google_state`.
- `findOrCreateGoogleUser` and `createUserSession` are not wrapped in
  `try/catch`; a unique-constraint race returns a 500.

**Proxy note:** the public site is served by `pages-proxy`, so the Worker's
`host` header is its `workers.dev` hostname. The proxy forwards the visitor's
hostname in `x-blackstudy-public-host` (OpenNext strips `x-forwarded-host`),
and the canonical-host check prefers it. Without that, the live Pages site was
treated as a preview host and Google sign-in failed with `google_preview`.

### AUTH-15 — OTP resend race and non-atomic attempt counter

**Files:** `src/lib/actions/user-auth.ts:262-267, 361-378`.

`resendSignupOtp` sends the email before updating `code_hash`; two parallel
resends can both pass the 60-second check, send two codes, and only the last
hash works. `verifySignupOtp` reads `attempts`, then writes `attempts + 1`; two
parallel wrong codes can undercount. Fix: claim the resend with a conditional
update/`WHERE createdAt < ...`, write the hash before sending, and increment
attempts atomically with a `WHERE attempts < max` guard.

### AUTH-16 — Stale OAuth error shown on both forms; switch link loses `/write`

**Files:** `src/components/auth/auth-stage.tsx:521-527, 566-574`,
`src/components/forms/auth-forms.tsx:217, 476`.

`oauthError` is passed to both the login and signup forms, so a Google error
from one pane reappears after switching. The signup form omits `next` when
`nextPath === "/write"` (the signup default), but the login page's default is
`/articles`, so switching from `/signup` to `/login` loses the `/write`
destination. Fix: clear `oauthError` on mode switch; always carry `next` unless
it equals the target page's default.

### AUTH-17 — Email uniqueness is case-sensitive at the database level

**Files:** `src/db/schema.ts:368`, `src/lib/actions/profile.ts:101-107`.

Every app write lowercases, so this is currently latent. A seed, admin import,
or future code path that writes `Name@Gmail.com` can create a second row that
login (lowercased) can never reach, and `updateProfile`'s exact check will not
see it. Fix: make the unique index canonical (`lower(email)` or the new
`gmail_key`), not exact-string.

### AUTH-18 — Google login auto-link is under-specified

**Files:** `src/lib/google-oauth.ts:102-149`.

The dot-strip SQL strips dots from the local part of **any** stored email, not
only `@gmail.com`. Today every write path enforces Gmail, so it is latent; a
future non-Gmail email (legacy row, import, admin change) would let
`jdoe@gmail.com` match `j.doe@example.com`. Also, the OR query has no ordering,
so exact match is not preferred. Fix: restrict the dot-strip to Gmail rows and
order matches by `google_id`, then exact email, then canonical key; refuse
auto-link on multiple matches.

---

## P3 — edge cases and copy

### AUTH-19 — All-digit username is shadowed by phone parsing

**Files:** `src/lib/validation/articles.ts:57-84, 115-124`,
`src/lib/actions/user-auth.ts:411-418`.

A username like `9876543210` is valid under `usernameSchema`, but login parses
that identifier as a phone first. If the account has no phone, username login
fails. Fix: disallow all-digit usernames, or fall back to username lookup when
the phone lookup finds nothing.

### AUTH-20 — Banned-account password check leaks correctness

**Files:** `src/lib/actions/user-auth.ts:435-448`.

The password is verified before `role === "banned"` is checked. A correct
password on a banned account returns "suspended"; a wrong one returns
"incorrect". That tells an attacker the password is right. Google-only banned
accounts get the Google message before the suspension check. Fix: check the role
before revealing password correctness, with a neutral suspension message.

### AUTH-21 — `updateProfile` maps every UNIQUE error to "username taken"

**Files:** `src/lib/actions/profile.ts:141-165`.

If the email unique index fires (race or case variant), the user is told the
username is taken. Also, changing the email does not notify the old address.
Fix: inspect the constraint name or pre-check again; send a security notice to
the old email.

### AUTH-22 - Session hardening backlog

**Files:** `src/lib/auth.ts`, `src/lib/session-queries.ts`,
`src/lib/session-metadata.ts`, `src/lib/actions/account-switching.ts`,
`src/lib/actions/admin-users.ts`.

Shipped: sessions record the sign-in method, a browser/device label, a salted
IP hash and the coarse Cloudflare city/region/country, never a raw IP. The
account page (`/accounts`) and the admin user directory list active sessions
with signed-in and last-seen times; the account owner can revoke one device or
every other device, and an admin can revoke one or all devices for any user.
Password change keeps the current browser and drops the rest; password reset
and bans drop every session. Expired rows are pruned with an awaited delete.

Still open: rotate the session secret on privilege changes rather than only on
password change, and add a regression test that a revoked session token cannot
read `/accounts`.

### AUTH-23 — Password policy/hash debt

**Files:** `src/lib/auth.ts:10-11, 72-90`, `src/lib/validation/articles.ts:144-147`.

PBKDF2-SHA256 at 100,000 iterations and an 8-character minimum with no
breached-password check. This is a Cloudflare Workers constraint, not a logic
bug, but it belongs in the hardening backlog. Do not change it in the same
change as the identity fixes.

---

## What is not a bug (so we do not "fix" working code)

- `assertSameOrigin()` is a real CSRF guard; keep it.
- PBKDF2 hashes, HttpOnly session cookies, SHA-256 session-token hashes, and
  timing-safe comparisons are correct.
- Google `email_verified === true` and `@gmail.com` checks are correct.
- The OTP is hashed, expires in 10 minutes, has 5 attempts, and is re-checked
  for conflicts at insert time. That part is solid.
- Google-only accounts cannot password-login. That is correct; the missing
  piece is the recovery/set-password path, not accepting a random password.
- Gmail-only signup is a product decision. Do not "fix" it by accepting any
  email provider without a new abuse model.
- Turnstile's fail-open behavior is documented. Treat it as a risk decision,
  not an accidental bug.

---

## Read-only proof queries (run only after permission, local D1 first)

### 1. Exact duplicate emails (case variants)

```sql
SELECT lower(email) AS email, count(*) AS n
FROM users
WHERE email IS NOT NULL
GROUP BY lower(email)
HAVING count(*) > 1;
```

### 2. Gmail dot/plus duplicates (the AUTH-02 audit)

```sql
WITH keyed AS (
  SELECT
    id, username, email, google_id, password_hash,
    CASE
      WHEN lower(email) LIKE '%@gmail.com' THEN
        CASE
          WHEN instr(substr(lower(email), 1, instr(lower(email), '@') - 1), '+') > 0
            THEN replace(substr(
              substr(lower(email), 1, instr(lower(email), '@') - 1),
              1,
              instr(substr(lower(email), 1, instr(lower(email), '@') - 1), '+') - 1
            ), '.', '')
          ELSE replace(substr(lower(email), 1, instr(lower(email), '@') - 1), '.', '')
        END
      ELSE lower(email)
    END AS gmail_key
  FROM users
  WHERE email IS NOT NULL
)
SELECT
  gmail_key,
  count(*) AS n,
  group_concat(
    username || ' | google=' || coalesce(google_id, '-') ||
    ' | ' || case when password_hash is null then 'no-password' else 'password' end,
    ' || '
  ) AS rows
FROM keyed
GROUP BY gmail_key
HAVING n > 1;
```

### 3. Google-only accounts with a password login attempt

```sql
SELECT id, username, email, google_id
FROM users
WHERE email IS NOT NULL AND password_hash IS NULL;
```

### 4. Accounts with no verified email marker

There is no `email_verified_at` column today. That is the schema gap behind
AUTH-01. After the fix, this query should be:

```sql
SELECT id, username, email
FROM users
WHERE email IS NOT NULL AND email_verified_at IS NULL;
```

---

## Manual reproduction plan (local only, no production writes)

1. **AUTH-01 pre-hijack:** Create test account A with `tester.a@gmail.com`; in
   profile, change email to `tester.b@gmail.com` (a test inbox you own). Confirm
   no OTP is sent. Sign in with Google as `tester.b@gmail.com`; confirm you land
   in account A. Do not use a real third-party address.
2. **AUTH-02 dot split:** Create A with `tester.one@gmail.com` + password; create
   B with `testerone@gmail.com` via Google. Sign in both ways; confirm which
   profile loads. Repeat with `tester+tag@gmail.com`.
3. **AUTH-03 lockout:** Create a password account; log out; try a wrong password;
   confirm there is no reset link. For a Google-only account, confirm the
   "use Google above" message and that the button is below.
4. **AUTH-04 redirect:** Visit `/login?next=/%09/evil.com`, sign in, inspect the
   `Location` header. Expected: stays on the site; current: `https://evil.com/`.
5. **AUTH-06 phone:** Sign up with a test phone number you control (or a
   reserved test range, never a real stranger's number) and your Gmail. Confirm
   the account is created without any SMS/phone proof.
6. **AUTH-07 NAT:** From one IP, make 11 failed logins in 15 minutes; confirm the
   11th is blocked for every account on that IP.
7. **AUTH-08 refresh:** Start signup, reach the OTP screen, refresh; confirm the
   OTP screen is gone and a new submission sends a new code.

---

## Fix order after permission (FIFO)

| Order | ID | Why first |
| --- | --- | --- |
| 1 | AUTH-04 | Small, isolated, security-only, easy regression test. |
| 2 | AUTH-01 | Stops pre-hijack; needs schema + OTP + profile copy. |
| 3 | AUTH-02 | Needs data audit + canonical key + migration; do before UI changes. |
| 4 | AUTH-03 | Reuses OTP infrastructure; fixes the reported lockout. |
| 5 | AUTH-05 | Session revocation after password change. |
| 6 | AUTH-06 | Product decision on phone; no code until decided. |
| 7 | AUTH-07 | Rate-limit split by IP + account; deployment IP fix. |
| 8 | AUTH-08 | OTP refresh persistence. |
| 9 | AUTH-09/10 | Username allocator + enumeration copy. |
| 10 | P2/P3 | Docs, OAuth edges, hardening. |

Each fix: failing regression test first, then the smallest change, then
`bun run lint`, `bun run typecheck`, `bun run security:scan`, and the relevant
local checks. E2E stays on GitHub Actions per `AGENTS.md`.

---

## Skill/tooling note

- `code-review-and-quality` — five-axis review (correctness, readability,
  architecture, security, performance).
- `debugging-and-error-recovery` — reproduce → localize → reduce → root cause →
  guard → verify. Used to separate the reported symptom from its causes.
- `todo-tracker` — the fix queue is mirrored in `TODO.md`.
- `timeboxed-work` — 45-minute soft timebox for this read-only audit.
- `bug-hunter` (GitHub) — best matching public skill for logic/runtime bug
  hunting; scan-only by default, Hunter/Skeptic/Referee, OpenCode support. Not
  installed: it needs explicit approval, a `SKILL.md` review, and Node 22+.
  This audit applies its scan-only method manually; no auto-fix was run.
- `test-driven-development` — to be loaded when fixes begin, not now.
