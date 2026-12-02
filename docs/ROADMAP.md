# Roadmap

The order is deliberate: a small library that is genuinely usable beats a large
one that is half-connected. Dates are targets, not promises.

## v0.1 — Foundation (shipped)

Live: <https://blackstudy.poco-tarundilwal.workers.dev>

- [x] Next.js 16 + Tailwind 4 + TypeScript
- [x] Cloudflare Workers + D1 + Drizzle wiring
- [x] Security gate, threat model, CI, contribution templates
- [x] Design tokens, shell, and responsive navigation
- [x] D1 schema, migrations, and demonstration seed
- [x] Catalog: home, library, filters, detail pages
- [x] Reviews with display name (no accounts)
- [x] Moderated link contributions
- [x] Admin moderation panel
- [x] Exam schedule with first-party PDF viewer
- [x] Playwright smoke tests
- [x] Cloudflare deployment runbook

## v0.2 — Library quality

- [ ] Course/programme model, not only semester integers
- [ ] Subject pages with chapter outlines
- [ ] Better search ranking and keyboard command palette
- [ ] Duplicate-link detection
- [ ] Sitemap, structured data, and share cards
- [ ] Accessibility audit at 390px and keyboard-only

## v0.3 — Community

- [ ] Public review queue with a moderation SLA
- [ ] Contributor credit pages
- [ ] "Request this subject" workflow
- [ ] Weekly catalog health check (broken links)
- [x] Turnstile enforced in production

## v1.0 — Launch

- [ ] Custom domain and HSTS
- [ ] Backups and a tested restore
- [ ] Uptime/error alerting
- [ ] Privacy policy reviewed for India's DPDP Act
- [ ] Load test of the search path
- [ ] First 100 reviewed resources

## Explicitly deferred

Accounts, file uploads, payments, AI features, and a mobile app. Each needs a
new threat-model section and checklist items before work starts. See
`docs/security/threat-model.md`.

## How to pick up work

Issues labelled `good first issue` are scoped for a first contribution. Comment
on the issue before starting; a maintainer will confirm the approach. Security
work is never labelled `good first issue`.
