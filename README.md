<p align="center">
  <img src="docs/assets/blackstudy-logo.svg" alt="BlackStudy" width="96" height="96" />
</p>

# BlackStudy

[![CI](https://github.com/engrtarun/blackstudy/actions/workflows/deploy.yml/badge.svg)](https://github.com/engrtarun/blackstudy/actions/workflows/deploy.yml)
[![Security](https://github.com/engrtarun/blackstudy/actions/workflows/security.yml/badge.svg)](https://github.com/engrtarun/blackstudy/actions/workflows/security.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-C8F169.svg)](LICENSE)
[![Contributions welcome](https://img.shields.io/badge/contributions-welcome-F1F0E8.svg)](CONTRIBUTING.md)

A shared study library for notes, previous-year papers, videos, and reference
material. Built for a small group of students, not for a college ERP.

**Live:** <https://blackstudy.pages.dev>

The design is a dark editorial reading room: deep ink surfaces, Instrument
Serif headlines, Geist body text, and a single acid-lime accent used only for
action and state. No dashboards full of widgets, no infinite card grids.

## Screens

Live views from <https://blackstudy.pages.dev>:

| Home | Library |
| --- | --- |
| ![BlackStudy home page](docs/assets/screenshots/home-desktop.png) | ![Library with course and subject filters](docs/assets/screenshots/library-desktop.png) |

| Articles | Exams |
| --- | --- |
| ![Community articles](docs/assets/screenshots/articles-desktop.png) | ![BCA semester 3 exam schedule](docs/assets/screenshots/exams-desktop.png) |

**Developer portal**

![Public API and MCP developer portal](docs/assets/screenshots/developer-desktop.png)

<p align="center">
  <img src="docs/assets/screenshots/home-mobile.png" alt="BlackStudy home page on a phone" width="320" />
</p>

## What works

- Subject-wise catalog across notes, papers, videos, and resources
- Search, semester/subject filters, and shareable URLs
- Resource detail pages with related material
- CBSE Class 10 and 12 subject pages, alongside university courses
- Exam schedule with an auto-updating countdown and the official date-sheet
  PDF in a first-party viewer (`/exams`)
- Member accounts, public creator profiles, and authenticated reviews
- Community articles, threaded discussions, reposts, and verified creator badges
- Moderated link contributions (pending until an admin approves)
- Private diary with a day streak, a `/diary/calendar` month view, print and
  export, and a per-page `private | friends` visibility tier
- Published articles and approved PDFs mirrored to public GitHub archives on
  a six-hour schedule (see [Archives](#archives))
- Local bookmarks and recently viewed (stored in the browser)
- Admin moderation panel protected by a password session
- Read-only REST API (`/api/v1`), OpenAPI reference (`/api-docs`), and a
  read-only Streamable HTTP MCP endpoint (`/mcp`)
- Developer workbench, reference docs, and downloadable agent skills

Study material suggestions are links to material hosted elsewhere. See
`docs/CONTENT-POLICY.md` for source and licensing requirements.

## Archives

Nothing a human writes lives in only one place. Six sibling repositories
under the [`blackstudy`](https://github.com/blackstudy) account hold the
catalog's content as git history, refreshed every six hours by the scheduled
**Sync CDN** workflow. They are mounted here as submodules under
[`related/`](related/README.md), so one clone shows the whole project.

| Submodule | Holds | Synced by |
| --- | --- | --- |
| `related/blackstudy-resources` | CDN manifests served through jsDelivr | `bun run sync:cdn` |
| `related/blackstudy-pdfs` | Approved contribution and exam PDFs | `bun run sync:pdfs` |
| `related/blackstudy-articles` | Published articles as markdown | `bun run sync:articles` |
| `related/blackstudy-ebooksHUB` | Published ebooks (lane ready, feature pending) | `bun run sync:ebooks` |
| `related/blackstudy-diary` | Exported diary entries and their format rules | manual export |
| `related/blackstudy-ebooks` | The standalone ebook app | its own repository |

Each pointer is a pinned snapshot and CI never fetches it, so an archive
cannot break this repository's build. The site reads none of them back - D1
is the only place a human writes, and these repos are where that gets saved
to git. Lane-by-lane rules: [`docs/cdn-sync.md`](docs/cdn-sync.md).

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16.4 (App Router, Server Components, Server Actions) |
| UI | React 19, Tailwind CSS 4, Lucide, Sonner |
| Data | Cloudflare D1 (SQLite) + Drizzle ORM |
| Runtime | Cloudflare Workers via `@opennextjs/cloudflare` |
| Validation | Zod 4 (server + client) |
| Forms | React Hook Form for the contribution form |
| Tests | Playwright (e2e) + Bun test (unit) |
| Package manager | Bun 1.4 |

Local development runs the same D1 binding through OpenNext's dev integration;
there is no mock database layer.

## Run locally

```bash
bun install
cp .dev.vars.example .dev.vars     # fill in local values
bun run db:migrate:local
bun run db:seed:local
bun run dev
```

On Windows PowerShell, replace the copy command with
`Copy-Item .dev.vars.example .dev.vars`.

Open <http://localhost:3000>. The local D1 database lives in
`.wrangler/state/` and is git-ignored.

Admin is at `/admin`; the local password comes from `ADMIN_PASSWORD` in
`.dev.vars`. Admin is disabled when the variable is missing.

## Run with Docker

```bash
docker compose up --build          # app on http://localhost:3000
docker compose --profile test run test   # verify + Playwright inside the container
```

The `dev` target runs migrations, seed, and the dev server; D1 state persists
in the `d1-state` volume. Production is still Cloudflare Workers — the image
is for contributors and CI, not for serving traffic.

## Scripts

| Command | What it does |
| --- | --- |
| `bun run dev` | Next.js dev server with Cloudflare bindings |
| `bun run build` | Production Next.js build |
| `bun run preview` | Build + run in the Workers runtime |
| `bun run deploy` | Build + deploy to Cloudflare |
| `bun run verify` | Lint, types, security scan, audit, build |
| `bun run test:e2e` | Playwright suite (mobile + desktop Chromium) |
| `bun run test:unit` | Unit tests: streaks, calendar math, visibility rules |
| `bun run db:migrate:local` | Apply D1 migrations locally |
| `bun run db:seed:local` | Load demonstration catalog data |

## Layout

```
src/app/              public pages, admin, REST API, MCP, machine-readable feeds
src/components/       site UI, portals, forms, and shared primitives
src/db/               Drizzle schema and data-access layer
src/lib/              API, validation, security, SEO, and server actions
migrations/           D1 migrations
seed/                 demonstration data (safe to replace)
docs/                 architecture, design, deployment, security
skills/               vendored working skills for future contributors
related/              sibling archive repos as git submodules (never built)
```

Developer entry points: [`/developer`](https://blackstudy.pages.dev/developer),
[`/docs`](https://blackstudy.pages.dev/docs), and
[`/api-docs`](https://blackstudy.pages.dev/api-docs). The API and MCP surfaces
are read-only; see the API reference for endpoint details and rate limits.

## Contribute

This is an open catalog. You do not need to write code to help: use the
**Add a resource** or **Course suggestion** issue form for any programme,
university, or semester. A maintainer reviews the link and the copyright
position before it appears.

- [Contributing guide](CONTRIBUTING.md)
- [Content policy](docs/CONTENT-POLICY.md)
- [Roadmap](docs/ROADMAP.md)
- [Milestones](https://github.com/engrtarun/blackstudy/milestones) - what is
  shipping next and by when
- [Code of conduct](CODE_OF_CONDUCT.md)

## Security

The repository uses a mandatory change gate: `docs/security/security-checklist.md`
plus a per-change review in `docs/security/reviews/`. Read `SECURITY.md` before
opening a pull request. No secrets belong in the repo; production values live
in Cloudflare and GitHub Actions secrets.

## Deployment

Cloudflare Workers + D1. Production is live at
<https://blackstudy.pages.dev> — a Pages proxy in front of the `blackstudy`
Worker, so the public URL does not expose the account subdomain. The full
runbook is in `docs/deployment.md`. The short version:

```bash
wrangler login
wrangler d1 create blackstudy       # put the id in wrangler.jsonc
bun run db:migrate:remote
bun run deploy
```

Then add `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `RATE_LIMIT_SALT`, and
`TURNSTILE_SECRET_KEY` with `wrangler secret put`. Set the public
`TURNSTILE_SITE_KEY` as a normal Worker variable in `wrangler.jsonc` `vars`
(never as a secret), and set `NEXT_PUBLIC_SITE_URL` to the production origin
for the build.

## License

MIT — see [LICENSE](LICENSE).

The `skills/` directory is a mix: skills written for this repository are
covered by that license, and vendored third-party skills keep their own
upstream license file inside their directory. Every entry — source repository,
commit, and license — is listed in [`skills/registry.json`](skills/registry.json).
