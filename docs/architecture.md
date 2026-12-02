# Architecture

## Shape

```
Browser ──► Next.js 16 App Router (Cloudflare Workers, OpenNext)
                │
                ├─ Server Components ──► Drizzle ──► D1 (SQLite)
                ├─ Server Actions  ───► Zod ──► rate limit ──► D1
                └─ Static assets   ───► public/ (PDFs, icons)
```

One deployable unit. No API layer, no queue, no cache service: every page
that needs data queries D1 directly at request time.

## Why these choices

| Choice | Reason |
| --- | --- |
| Server Components by default | Data fetching stays on the server; the client bundle holds only what a user can interact with. |
| Server Actions for writes | One validation path (Zod) on the server, no hand-rolled REST endpoints to secure. |
| D1 + Drizzle | SQLite semantics locally and in production — `db:migrate:local` runs the same SQL as remote. No mock layer. |
| `force-dynamic` on DB pages | Stale catalog pages are worse than a fast query; D1 reads are cheap. Static pages (`/exams`, legal) are pre-rendered. |
| Constants for the exam schedule (`src/data/exams.ts`) | The date sheet must render even if the database is empty, and it changes once a semester — a migration would be overkill. |
| localStorage for bookmarks | No account system means no server-side shelf; the browser is the store. See `src/lib/shelf.ts`. |

## Request flow

1. **Reads** — a Server Component calls `getDb()` (`src/db/index.ts`), which
   pulls the D1 binding from the Cloudflare context. A missing binding throws;
   there is no fallback connection string.
2. **Writes** — a form calls a Server Action (`src/lib/actions/*`). Order is
   fixed: Turnstile (production only, fail-closed) → rate limit → honeypot +
   min-fill-time → Zod → Drizzle. Reviews auto-publish; contributions stop at
   `pending` until an admin approves.
3. **Admin** — `/admin/*` reads an HMAC session cookie server-side before
   rendering anything. Passwords are compared constant-time.

## Module map

| Path | Owns |
| --- | --- |
| `src/app/(site)/` | Public pages |
| `src/app/admin/` | Session-guarded moderation UI |
| `src/components/` | Presentational + client components |
| `src/db/` | Schema, migrations-generated types, queries |
| `src/lib/` | Validation, security helpers, server actions, nav |
| `src/data/` | Typed constants that must not need the database |
| `docs/security/` | Threat model, checklist, per-change reviews |

## Invariants

- No `any`, no silent `catch`, no client-trusted authorization.
- No new colour outside the three in `docs/design.md`.
- No new dependency without a note in the PR of why an existing one fails.
- Every write path gets a checklist row before it ships.
