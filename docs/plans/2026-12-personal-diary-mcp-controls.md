# Personal Diary + MCP Controls — Product Plan

Date: 2026-12-09  
Status: Proposed product and implementation plan — core shipped 2026-12-10 (`/diary`, `/diary/new`, `/diary/[id]`, `/diary/export`, `/diary/print`, `/settings/ai-access`, Creator MCP diary tools). Added since: `/diary/calendar` month view, the per-page `friends` visibility tier (`migrations/0031_diary_page_visibility.sql`), and tests — `tests/unit/diary-*.test.ts` plus `tests/e2e/diary-privacy.spec.ts`, with `bun run test:unit` in CI.  
Scope: Private diary inside BlackStudy, connected carefully to the existing article editor and Creator MCP

## 1. Product decision

BlackStudy should add a **private writing space beside Articles**, not turn diary pages into public posts by default. The product promise is:

> Write privately, understand your own notes, and choose what—if anything—becomes an article.

The differentiator is the path from a private thought to a reviewed public article, with an explicit copy-and-review step. MCP is a user-controlled assistant connection to that private workspace. It is never a public diary API and never gets blanket access just because the user connected an AI client once.

This fits BlackStudy's existing study-guide and creator workflow. The supplied competitor/repository notes are useful idea sources, but their specific feature, price, and privacy claims have not been independently verified and are not product requirements.

## 2. Current app fit and constraints

- The app is a Next.js 16.4.6 project on Cloudflare Workers with D1 and Drizzle. It already has user accounts, account deletion, an article editor, article scheduling/moderation, a public read-only `/mcp`, and an authenticated Creator MCP at `/mcp/creator`.
- Existing Creator MCP setup and token controls live at `/creator-mcp`. OAuth 2.1 PKCE, account-bound hashed credentials, consent, scope checks, revocation, and a small audit table are already present for creator actions. Diary support should extend these established patterns, not create a competing authentication scheme.
- `/mcp` remains the public read-only catalog endpoint. It must never expose private diary records.
- The product budget is ₹0. Keep the first version within the existing Cloudflare and email setup. No paid AI API, SMS, push service, or analytics vendor is part of this plan.
- AI stays off unless the user deliberately connects a client and approves the requested access. The app must not claim end-to-end encryption while the server or MCP can read plaintext. Encryption claims require a separate, reviewed design.
- The existing security policy says a feature that adds AI calls or sensitive data needs threat-model and checklist updates and security review before implementation/merge.

## 3. Navigation and information architecture

Add **Diary** to the signed-in navigation next to Articles/Write. Keep it out of public navigation for signed-out visitors. On small screens it should be reachable without crowding the current five-item bottom bar; place it in the existing More/account menu or make the dock context-aware after a design review.

Proposed routes:

| Route | Purpose |
|---|---|
| `/diary` | Private timeline, search, filters, and page list |
| `/diary/new` | New private page |
| `/diary/[id]` | Read/edit one owned page |
| `/diary/calendar` | Month calendar and page counts/mood markers |
| `/settings/ai-access` | Connected MCP clients, permissions, activity, revocation |
| `/creator-mcp` | Existing Creator MCP instructions; add a clearly separated Diary MCP section |

All diary pages require a signed-in account. Unknown or non-owned page IDs should return the same not-found behavior. Diary pages and API responses must be `noindex`; no diary data enters profile pages, article feeds, public APIs, search indexing, sitemap, RSS, or the public MCP.

## 4. Diary user experience

### Diary home (`/diary`)

- Calm, low-distraction reading surface consistent with BlackStudy's existing dark ink, paper, forest, and lime palette. Use a readable serif for page titles/body, restrained metadata, and clear focus/keyboard states.
- Header: `Your diary`, `New page`, and a privacy status line such as `Private to your account`.
- Present the diary as a book: let the owner set its title and optional private cover image. Serve cover bytes only from an authenticated, owner-scoped route; validate image magic bytes and cap uploads at 900 KB. Each saved page is a numbered page with previous/next navigation.
- Main controls: search, date range, tags, mood, and timeline/calendar switch. Search only the signed-in user's pages.
- Timeline cards show date, optional title, mood, tags, short excerpt, and attachment indicators. Do not show full diary text in notification previews or third-party telemetry.
- Empty state invites a first page and offers an optional prompt. No forced streak, guilt language, or automatic reminder permission request.
- Calendar view marks days with pages and optionally mood color; selecting a day filters to that date. Keyboard users can move between days and pages.

### page editor

- Fields: optional title, rich text/Markdown-compatible body, mood (optional), tags, and optional date/time. Default timestamp is now in the account's local display timezone, stored consistently in UTC.
- Autosave to a **private draft** with a visible `Saving… / Saved / Couldn't save` state. Do not silently publish or discard unsaved text on navigation.
- Support text first. Attachments, audio capture/transcription, location/weather, and recurring reminders are later work; each adds privacy, storage, or paid-infrastructure questions.
- page actions: save, delete with confirmation, export this page, and `Make an article draft`.
- `Make an article draft` creates a separate copy in the existing article editor. It opens a preview showing exactly which content will move, lets the user edit title/body/cover/tags, and leaves the original diary page unchanged and private. The article still uses existing editorial validation, review, quota, and publishing rules.
- `On this day` can be a later opt-in panel. Never surface old page text unexpectedly on a shared-device landing screen.

### Search, export, and deletion

- MVP search: bounded, owner-scoped text search and tag/date/mood filters. No vector embeddings or semantic index in MVP.
- Export all or selected pages as Markdown and JSON, with a visible progress/result state. Export is always available without subscription or paywall. Make an export include attachment references only when attachment support exists.
- Delete one page with clear confirmation. Account deletion continues to remove diary data via foreign-key cascade. Provide a diary-specific `Export my diary` and `Delete all diary pages` control under Settings.

## 5. MCP connection and controls UI

The core controls belong in `/settings/ai-access`, linked from the Diary privacy notice and `/creator-mcp`. Do not bury them inside developer docs.

### Connection overview

Show a privacy summary before setup:

- Which client is connected (client name), when access was approved, last use, and which permissions it has.
- Explain plainly that approved tools can send requested page text to that AI provider; provider handling follows its own settings/policy.
- Explain that diary access is separate from article-writing access. A client with article scopes cannot read diary pages.
- Actions: `Review permissions`, `Pause access`, and `Revoke`.

### Per-client permission editor

Use a consent screen that names the client and separates permissions into clear toggles. Default all diary permissions off unless the user is actively approving a request. Avoid one broad `Allow AI` switch.

| Permission | Meaning shown to user | Default |
|---|---|---|
| Read selected pages | Client can read pages the user selects for this request; no library-wide read | Off |
| Search diary | Client can search the user's diary when asked, within the selected date/tag limits | Off |
| Create diary drafts | Client can save a proposed page as a draft; user reviews it in Diary | Off |
| Edit AI-created drafts | Client may revise drafts it created; human-written pages are not editable through MCP | Off |
| Create article drafts from selected pages | Copies only pages the user selects into the existing article editor as a private article draft | Off |

No MCP permission grants publish, delete, account/profile edits, or access to all pages by default. Publishing remains an explicit human action in the existing article flow. If a future product decision adds a broader permission, it needs a new threat-model review and clear consent copy.

### Request-time confirmation and activity

- When a client asks to read or use diary content, show an in-app approval card naming the client, action, selected pages/date range, and whether text will leave BlackStudy. Provide `Allow once`, `Always allow within this permission`, and `Deny`; do not turn `Always allow` into a broader scope than the screen describes.
- For writes, show the proposed title/body and save as a draft only after approval. Provide undo/delete from the confirmation result.
- Activity log rows include time, client, tool/action, page IDs or counts, result, and permission used. Never store diary body text, prompts, tokens, or raw search queries in the audit detail. Keep retention limited and document the retention period before launch.
- Revocation takes effect on the next request and invalidates the relevant access/refresh credentials. Show `Last used` and a clear confirmation/result.
- Token values are shown once only, never recoverable from settings. Prefer OAuth consent over personal tokens; if personal tokens stay available for compatibility, label them advanced and support per-token scope, expiry, and revoke.

## 6. MCP contract

Keep `/mcp` public and read-only. Add diary capability behind the existing authenticated Creator MCP transport or a clearly separated authenticated `/mcp/diary` surface. **Preferred MVP:** extend `/mcp/creator` with diary tools guarded by independent diary scopes and a separately presented consent section. This reuses OAuth/PKCE and avoids another credential system. If the current consent protocol cannot enforce distinct diary scopes and selected-page confirmation, add a separate endpoint before exposing diary tools.

Suggested tools:

| Tool | Purpose | Guard |
|---|---|---|
| `list_diary_entries` | List small metadata/excerpts for a bounded date range | `diary:search`; no unbounded dump |
| `search_diary_entries` | Search pages by query/date/tags | `diary:search`; owner filter and strict result cap |
| `read_diary_entry` | Read one page | `diary:read_selected` plus request-time user selection/approval |
| `create_diary_draft` | Save a proposed page | `diary:draft:create`; draft status only |
| `update_ai_diary_draft` | Revise a draft created by that client | `diary:draft:edit`; enforce creator/client ownership |
| `create_article_draft_from_diary` | Copy selected content into existing article draft workflow | `diary:article_draft`; explicit selected-page confirmation; no publish |

All tools derive `userId` from the authenticated token, never from arguments. Reject unknown scopes, clamp date ranges/result counts/body sizes, rate-limit reads and writes, validate with Zod, and use the existing article service for the article-copy operation. No tool fetches arbitrary URLs, calls external AI, or reads another user's records.

## 7. Data model and system boundaries

Create diary tables separately from `articles` and public content. Initial model:

- `diary_entries`: id, user_id, title nullable, body, entry_date, mood nullable, tags JSON/text, status (`draft`/`saved`), created_at, updated_at, deleted_at nullable if soft-delete is chosen.
- `diary_entry_revisions` (optional for first release): entry_id, revision number, encrypted/body snapshot only if a reviewed design supports it, created_at. Do not add revision retention without a deletion/retention policy.
- Extend Creator MCP scopes and audit records to support diary actions without putting page text into audit details. Scope grants should be tied to client/token and user.

Every database query and mutation filters by authenticated `user_id`; cascade account deletion. Add indexes for `(user_id, entry_date)` and only the search approach selected for MVP. Do not reuse the public articles table with a `private` status: separate tables and APIs make public/private boundaries easier to verify.

### Privacy/security decision

MVP storage is server-side D1, so the plan does **not** claim zero-knowledge or end-to-end encryption. Require HTTPS, access control, secure session/token handling, no diary text in logs/analytics, conservative retention, and tested export/deletion. Before launch, decide whether browser-side encryption is feasible for editing, search, recovery, sync, and MCP. E2EE and server-readable MCP cannot both be promised without a carefully designed user-controlled decryption/approval flow.

## 8. Delivery phases

### Phase 0 — Design and safety review

- Update the threat model, security checklist, privacy copy, and data retention decisions.
- Specify diary permission scopes, consent and request-time confirmation behavior, data deletion, export format, rate limits, and account recovery implications.
- Confirm D1 storage and no paid services. Resolve encryption claims before UI copy says anything stronger than private/account-scoped.

### Phase 1 — Private diary MVP (no AI/MCP access)

- Add private routes, schema/migration, owner-only server actions/API, text editor, drafts/autosave, timeline, basic search/tags/mood, export, per-page delete, and account-deletion cascade.
- Add `Make an article draft` as an explicit copy into existing `/write`; preserve the private source and article publication safeguards.
- No page attachments, semantic AI, automatic reminders, third-party analytics, or public diary pages. The owner-only book cover is the sole image exception and stays in private D1 storage.

### Phase 2 — MCP read controls

- Add separate diary scopes to authenticated Creator MCP and the `/settings/ai-access` screen.
- Launch read-selected and bounded search only after request-time approvals, consent/readback, audit redaction, revocation, and security review are verified.
- Start with per-request page selection; do not enable standing broad access in the first release.

### Phase 3 — MCP draft controls

- Add AI-created diary drafts and article-draft conversion, with preview, explicit save, client ownership, undo, and activity history.
- Keep diary edits/deletion and article publishing human-only.

### Later, separate review required

Audio/transcription, reminders, semantic/vector search, mood insights, calendar/weather imports, mobile app sync, public sharing, E2EE, and any paid provider each require new scope, cost/privacy decisions, and security review. Do not put them into MVP estimates as if already supported.

## 9. Acceptance criteria

1. A signed-out visitor and a different signed-in user cannot retrieve an page, including through guessed IDs, API routes, MCP calls, exports, cached responses, or public metadata.
2. Diary content never appears in public article APIs, public MCP, profiles, sitemap, RSS, search indexing, analytics, or logs.
3. Every page is private on creation. The only diary-to-article path creates a separate draft, shows the copied content for review, and leaves the diary unchanged.
4. `/mcp` remains read-only and contains no private-user tools. Creator article scopes do not grant diary scopes.
5. MCP consent and settings show client identity, individual scopes, data-sharing explanation, last use, activity, and effective revocation. Writes stay drafts and can be undone.
6. Exports work without payment, and page/account deletion removes associated records under the documented policy.
7. No AI/provider call happens unless the user explicitly requested the action and approved the content/scope being sent.
8. Threat model, security checklist, migration and deletion behavior, and UX are reviewed before enabling the feature for production.

## 10. Decisions to preserve

- Private diary is a separate product area and storage boundary from published articles.
- Privacy and portability are baseline features, not paid tiers.
- MCP access is granular, client-specific, revocable, and independent from article-writing access.
- AI output is a draft. No diary-to-publication automation.
- No E2EE, therapist, mental-health treatment, or zero-knowledge claim until those capabilities are independently designed and verified.
- The lock closes the book the moment the reader leaves the diary by default. A reader may choose a quiet window (1, 5 or 15 minutes) from diary-lock settings; changing the window closes every open session.
- Build a useful text-first diary before adding media, analytics, AI insights, or growth mechanics.
