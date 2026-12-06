# Plan — 3-Tier MCP & Agentic Workflow Architecture

Date: 2026-12-06
Status: Phase 0 live (`/mcp` read-only + `/docs` + `/developer`); Creator/Admin MCPs planned

## 1. Existing Live Foundation (Preserved Untouched)

Another agent already built and shipped the live public read-only Streamable HTTP MCP endpoint at [`src/app/mcp/route.ts`](../../src/app/mcp/route.ts).
- **Do not break or alter `/mcp`** when building the 3-tier extensions.
- Today `/mcp` serves 12 read-only tools (`search_catalog`, `list_programmes`, `list_universities`, `list_subjects`, `get_subject`, `get_syllabus`, `get_question_papers`, `get_resource`, `list_articles`, `get_article`, `get_exam_schedule`, `get_site_index`) over JSON-RPC 2.0 (`2026-07-28` + `2025-11-25` + `2025-06-18`).
- Supporting machine surfaces already live: `/llms.txt`, `/openapi.json`, `/api-docs`, `/api/v1/*`, `/feed.xml`, `/sitemap.xml`, `/robots.txt`, `/articles/<slug>/index.md`.

## 2. Planned 3-MCP Security & Capability Separation

| Tier | Endpoint | Audience | Auth Model | Primary Tools |
| --- | --- | --- | --- | --- |
| **Developer MCP** | `/mcp` (live baseline) + `/mcp/developer` (future) | Coding agents, external builders, researchers | Public read-only (`no key`), optional client key later | 12 live catalog tools + schema inspection (`inspect_openapi`, `list_workspace_skills`) |
| **Creator MCP** | `/mcp/creator` (planned) | Student writers & verified authors | OAuth 2.1 PKCE / scoped user token mapped to `users.id` | `save_article_draft`, `publish_article`, `list_my_articles`, `manage_series`, `reply_discussion` |
| **Admin MCP** | Isolated operator plane (`/mcp/admin` — **NOT public**) | Platform operators only | Cloudflare Access mTLS + Admin HMAC session + audit log | `list_moderation_queue`, `decide_content_report`, `set_verified_badge`, `run_link_health_audit`, `flush_indexnow_queue` |

## 3. Navigation & Security Directives

- **Public navigation hygiene:** Remove `/admin` links from public navigation drawers/sidebars (`SiteSidebar`, `MobileMenu`) and surface `/docs` + `/developer` instead. Keep `/admin/**` functional at its direct URL.
- **Explicit security invariant:** Putting `/admin` in `robots.txt` `Disallow` and setting `robots: { index: false, follow: false }` are **SEO directives**, NOT security mechanisms. Real enforcement MUST stay on the server (`getAdminSession()`, `assertSameOrigin()`, D1 rate limits, and RBAC checks inside every route/action).

## 4. Full 5-Stage Agentic Workflow

1. **Discovery & Crawl Boundary (`/robots.txt`, `/sitemap.xml`):** Respect separate search vs opt-in training directives (`AI_TRAINING_CRAWLERS=allow`).
2. **Manifest & Contract Load (`/llms.txt`, `/openapi.json`):** Fetch complete programme, subject, and Markdown article map in a single request.
3. **Deterministic Read Calls (`POST /mcp`):** Execute stateless JSON-RPC 2.0 read-only tools with provenance/verification fields preserved verbatim.
4. **Playbook Grounding (`skills/*/SKILL.md`):** Apply workspace skills (`blackstudy-ui`, `frontend-ui-engineering`, `no-ai-slop`, `security-audit`, `web-fetch`) during code or UI authoring.
5. **Scoped Write & Operator Execution (Planned Tiers):** Creator MCP writes bind author identity server-side and preserve first-article moderation for non-verified/non-trusted accounts; Admin MCP stays strictly isolated from public discovery.
