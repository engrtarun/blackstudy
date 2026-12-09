# Ebook Feature Research Playbook

Living research document for building an ebook feature/product.
Rule: **every claim carries a source URL** (primary first, secondary after).
Formula applied everywhere: **4W1H** (What / Why / Where / When / Who / How).

## Files

| File | Covers | Status |
|---|---|---|
| `01-market-history.md` | Ebook history, Kindle era, Gutenberg | done |
| `02-competitors.md` | Who entered the race and what happened (global + India) | done |
| `03-hacks-and-losses.md` | What worked, what failed, piracy, author economics | done |
| `04-ui-ux-expectations.md` | Reader UI, typography, sync, social, 2025-26 expectations | done |
| `05-reel-addiction.md` | 3-second hook, short-form addiction, why use it in ebooks | done |
| `06-tech-stack.md` | Formats, reader engines, backend, rendering | done |
| `07-data-schema.md` | DB schema, reading position, search, manifests | done |
| `08-ai-ebook.md` | AI writing/reading/translation/audio, legal fights | done |
| `09-mcp-in-ebook.md` | MCP spec, ebook MCP servers, security | done |
| `10-4w1h-master.md` | The whole project in 4W1H form | done |
| `11-ui-ux-design-plan-mimo.md` | UI/UX design plan by MiMo: routes, screens, Gen Z loop, GSAP motion, phasing | done |
| `12-ui-ux-plan-living-margin-deepseek.md` | UI/UX plan by DeepSeek V4.1 Flash Free: the Living Margin, margin system, Paper Physics GSAP, screens, copy deck | done |
| `99-sources.md` | All source URLs, auto-extracted + deduplicated | done |
| `_raw-ai-mcp.md` | Subagent's full AI/MCP report | archive |
| `_raw-market-competitors.md` | Subagent's full market/competitor report | archive |
| `_raw-ui-ux-addiction.md` | Subagent's full UI/UX/addiction report | archive |

## Source hierarchy used

1. **Primary**: official specs (W3C, MCP), company blogs/filings, court documents, GitHub repos, government docs.
2. **Secondary**: reputable press (Reuters, NYT, The Verge, TechCrunch), industry reports, academic papers.
3. **Tertiary**: blog posts, Reddit, marketing pages - only used as a pointer to a primary source.

## Search method

- **Horizontal**: every competitor / every category, same question across all.
- **Vertical**: one topic, drill to the primary source and the exact numbers.
- **4W1H**: each finding gets What / Why / Where / When / Who / How before it enters a file.

## Research log

- **2026-12-09**: research round started. Web search backend hit HTTP 402 (limit), so sources were fetched directly (W3C specs, Readium, MCP docs, schema.org, Wikipedia, GitHub, company sites) - every URL in these files is real and was fetched or extracted from a fetched page.
- **2026-12-09**: research stopped on user request. 338 unique source URLs captured in `99-sources.md`.
- **2026-12-09**: `11-ui-ux-design-plan-mimo.md` written by MiMo after a full read of files 00-10 + the three raw reports. Plan only, no code. Banned-word gate: 0 hits.
- **2026-12-09**: `12-ui-ux-plan-living-margin-deepseek.md` written by DeepSeek V4.1 Flash Free after a full read of files 00-11 + the raw reports and the design docs. Plan only, no code. Banned-word gate: 0 hits.
