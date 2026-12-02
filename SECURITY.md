# Security Policy — BlackStudy

BlackStudy is a public study library with **no user accounts**. The written
surface is:

- anonymous reviews (display name, optional course, rating, text),
- anonymous resource suggestions (moderated before publishing),
- a password-protected admin panel for moderation.

That small surface is deliberate. Every feature that adds identity, uploads,
payments, or AI must go through the security gate below before it ships.

## Reporting a vulnerability

Do **not** open a public issue for a suspected vulnerability. Send a private
report to the maintainer (GitHub security advisory on this repository is the
preferred channel). Include reproduction steps and impact. Do not include real
secrets, other people's data, or destructive proof-of-concepts.

## Security gate (mandatory for every change)

1. Read `docs/security/security-checklist.md` and mark which areas the change
   touches.
2. Run `bun run verify` locally. It runs lint, type-checking, the static
   security scan, dependency audit, and the production build.
3. Fill in `docs/security/reviews/NNNN-short-name.md` from the template.
   Every applicable check needs `PASS`, `FAIL`, or `CAN'T VERIFY` **and
   evidence** (file/line, command output, or a manual test note).
4. No merge with an open Critical or High finding. Medium findings need an
   owner and a date in the review file.
5. Pull requests must include the security section from
   `.github/pull_request_template.md`.

Agents must follow the same gate. See `AGENTS.md`.

## Non-negotiables

- Never commit `.env`, `.dev.vars`, tokens, passwords, or production data.
- Never put a secret behind `NEXT_PUBLIC_*`; that value ships to browsers.
- Validate every write on the server with Zod; client validation is UX only.
- Use Drizzle's parameterized query builder. No string-built SQL.
- Never render user content as HTML. No `dangerouslySetInnerHTML`,
  `innerHTML`, or `eval`.
- Public forms are rate-limited in D1, honeypot-checked, and protected by
  Cloudflare Turnstile in production.
- Admin pages and admin Server Actions verify the signed session cookie on the
  server. A hidden link is not access control.
- Contributions stay `pending` until an admin approves them. Reviews are
  visible immediately but can be hidden by an admin.
- Log security events without names, emails, IP addresses, or tokens.

## Secret storage

| Environment | Location |
| --- | --- |
| Local | `.dev.vars` (git-ignored), copied from `.dev.vars.example` |
| CI/CD | GitHub Actions repository secrets |
| Production | `wrangler secret put <NAME>` / Cloudflare dashboard |

Production and preview must use different values. Rotate any secret that has
ever appeared in a commit, log, screenshot, or chat.

## Supported surface

This policy covers the Next.js app in `src/`, the D1 schema in `src/db/`, the
migrations in `migrations/`, and the Cloudflare configuration in
`wrangler.jsonc`, `open-next.config.ts`, and `.github/workflows/`.

See [docs/security/README.md](docs/security/README.md) for the full document
map and [docs/security/threat-model.md](docs/security/threat-model.md) for the
asset and abuse model.
