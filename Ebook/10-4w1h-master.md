# Ebook Feature - 4W1H Master Sheet

Filled after the research round. Details and sources live in the per-topic files.

## Context
- Host product: **BlackStudy** - shared study library (notes, papers, videos, references) for CBSE 10/12 + university students.
- Stack: Next.js 16.4 on Cloudflare Workers, D1 + Drizzle, Tailwind 4, Bun. Already has REST API `/api/v1` and an MCP endpoint `/mcp`.
- Greenfield: no prior ebook code in the repo.

## What
- An ebook feature inside BlackStudy: read (EPUB/PDF/CBZ), publish, discover, listen (audio later), annotate, ask AI, and expose the library over MCP.
- Formats: EPUB 3.3 as canonical ([spec](https://www.w3.org/TR/epub-33/)), PDF for papers/scans, CBZ for comics, MOBI/AZW3 ingest-only.

## Why
- Students already come for notes and papers - books are the missing piece of the same library.
- India + regional languages are underserved: Pratilipi (12 languages, ~20M users), Pocket FM (audio, $500M ARR claim), Kindle is US-centric.
- Kindle is a store, not a community; it is weak on study workflows, social reading and India pricing.
- AI study assistant + MCP gives a defensible difference: recap, explain, translate, quiz, all grounded in the book with citations.
- Short-form discovery solves the 3-second attention problem - but the funnel must end in real reading (see `05-reel-addiction.md`).

## Where
- Web app (Next.js on Cloudflare Workers), mobile-first PWA.
- Market: India first (English + Hindi + regional), then global.
- Storage: R2 for files, D1 for metadata (10 GB cap - see `07-data-schema.md`).

## When
- **MVP**: library + reader (EPUB/PDF) + progress sync + highlights/notes.
- **V1**: AI recap / explain passage / translate + MCP read tools (search, chapter, progress).
- **V2**: author publishing, audio/TTS, social feed, subscriptions/coins.

## Who
- **Readers**: CBSE 10/12 students, university students, general readers.
- **Authors**: teachers, creators, exam-prep writers.
- **Admins**: moderation team.
- **Competitors**: Kindle/Amazon, Wattpad, Scribd/Everand/Fable, Pratilipi, Pocket FM, Substack.

## How
- **Stack**: Next.js 16.4 + D1 + Drizzle + R2; reader on foliate-js/epub.js or Readium toolkits; PDF.js; RWPM manifest (`application/webpub+json`).
- **Data**: work -> edition -> asset -> chapter; locator (Readium) + CFI + W3C Web Annotation for highlights; FTS5 for search; idempotent payments.
- **AI**: reader assistant with citations to locators, spoiler-safe recaps, translation; author tools with KDP-style AI disclosure.
- **MCP**: expose library as resources, study actions as tools, behind consent + OAuth; treat book text as untrusted input.
- **Monetization**: free library + optional subscription/coins (Razorpay for India); no DRM at first (watermark + signed URLs).
- **Metrics**: feed -> chapter open rate, D7 retention, chapters finished, highlights/user, minutes read/day.

---
*Filled 2026-12-09. Research stopped on user request.*
