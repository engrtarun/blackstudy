# Architecture

## Shape

```
Browser ──► Next.js 16 App Router (Cloudflare Workers, OpenNext)
                │
                ├─ Server Components ──► Drizzle ──► D1 (SQLite)
                ├─ Server Actions  ───► Zod ──► rate limit ──► D1
                ├─ Public API / MCP ──► read-only serializers ──► D1
                └─ Static assets   ───► public/ (PDFs, icons)
```

One deployable unit. Catalog and community writes use validated Server
Actions; auth and media operations also have dedicated API routes. `/api/v1`
and `/mcp` expose a read-only, allowlisted slice of public data. There is no
external queue or cache service: requests query D1, and IndexNow uses a D1
outbox that an admin flush drains.

## Why these choices

| Choice | Reason |
| --- | --- |
| Server Components by default | Data fetching stays on the server; the client bundle holds only what a user can interact with. |
| Server Actions for catalog and community writes | Zod validation and authorization stay at the server boundary; auth and media APIs have dedicated route handlers. |
| D1 + Drizzle | SQLite semantics locally and in production — `db:migrate:local` runs the same SQL as remote. No mock layer. |
| `force-dynamic` on DB pages | Stale catalog pages are worse than a fast query; D1 reads are cheap. Static pages (`/exams`, legal) are pre-rendered. |
| Constants for the exam schedule (`src/data/exams.ts`) | The date sheet must render even if the database is empty, and it changes once a semester — a migration would be overkill. |
| localStorage for bookmarks | Bookmarks and recently viewed stay browser-local rather than syncing to member accounts. See `src/lib/shelf.ts`. |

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
| `src/app/api/v1/` | Read-only public JSON API |
| `src/app/api/` | Auth, media, and other application API routes |
| `src/app/mcp/` | Stateless read-only MCP tool server |
| `src/app/(site)/developer/`, `src/app/(site)/docs/`, `src/app/(site)/api-docs/` | Developer workbench and public API/reference documentation |
| `src/app/llms.txt/`, `feed.xml/`, `openapi.json/` | Machine-readable indexes |
| `src/components/` | Presentational + client components |
| `src/db/` | Schema, migrations-generated types, queries |
| `src/lib/` | Validation, security helpers, server actions, nav |
| `src/lib/seo/` | Origin, metadata, crawler policy, JSON-LD builders |
| `src/lib/link-audit.ts` | SSRF-safe external link checker |
| `src/data/` | Typed constants that must not need the database |
| `docs/security/` | Threat model, checklist, per-change reviews |

## Invariants

- No `any`, no silent `catch`, no client-trusted authorization.
- No new colour outside the three in `docs/design.md`.
- No new dependency without a note in the PR of why an existing one fails.
- Every write path gets a checklist row before it ships.
- Public API/MCP shapes are allowlists (`src/lib/api/serialize.ts`); never return
  a raw user row. Account email, phone, password and sessions are not public.
- Model-training crawlers stay disallowed until `docs/CONTENT-POLICY.md` records
  a licensing decision; search crawlers stay allowed.
