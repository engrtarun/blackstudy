# Ebook - Tech Stack

## 4W1H
- **What**: The format (EPUB/PDF/audio), the reading engine, the backend, and the file/CDN layer.
- **Why**: Format choice decides DRM, rendering fidelity, accessibility and how hard it is to build a reader.
- **Where**: Rendered client-side (web/mobile), stored in object storage, served via CDN.
- **When**: Start with EPUB-first (reflowable + fixed layout), add PDF for scans/papers, audio later.
- **Who**: Reader app, publisher dashboard, author tools, AI assistant.
- **How**: EPUB as source of truth -> Readium-style JSON manifest for the API -> web reader using Readium/foliate/epub.js.

## 1. Formats - primary sources
- **EPUB 3.3** is a W3C Recommendation (13 Jan 2026). It is a distribution/interchange format: HTML, CSS, SVG and other resources packaged in a ZIP container (`.epub`). [W3C EPUB 3.3](https://www.w3.org/TR/epub-33/)
- EPUB container (OCF) = ZIP with a `mimetype` file, `META-INF/container.xml` pointing to the package document. [W3C EPUB 3.3](https://www.w3.org/TR/epub-33/)
- **Package document** = metadata (Dublin Core: identifier, title, language), manifest (all resources), spine (reading order). [W3C EPUB 3.3](https://www.w3.org/TR/epub-33/)
- Content documents are **XHTML** and **SVG**; navigation document (TOC) is a special XHTML doc. [W3C EPUB 3.3](https://www.w3.org/TR/epub-33/)
- Two layout modes: **reflowable** (default) and **fixed layout** (pixel-precise, for comics/children/illustrated books). [W3C EPUB 3.3](https://www.w3.org/TR/epub-33/)
- **Media overlays** (SMIL) synchronize text with pre-recorded audio for read-aloud with highlight - the standards basis for "immersion reading". [W3C EPUB 3.3](https://www.w3.org/TR/epub-33/)
- Reading systems have their own conformance spec: EPUB Reading Systems 3.3. [W3C](https://www.w3.org/TR/epub-rs-33/)
- Accessibility is a separate spec: EPUB Accessibility 1.1. [W3C](https://www.w3.org/TR/epub-a11y-11/)
- Amazon Kindle does NOT natively display EPUB on devices; Send-to-Kindle accepts EPUB and converts it to Kindle formats (AZW/KFX). [Wikipedia: Amazon Kindle](https://en.wikipedia.org/wiki/Amazon_Kindle)

## 2. Manifest / API layer - primary source
- **Readium Web Publication Manifest (RWPM)**: JSON-based representation of a publication over HTTPS; primary exchange format of the Readium Architecture and building block of **OPDS 2.0**. [Readium RWPM](https://readium.org/webpub-manifest/)
- A manifest MUST have `metadata` (at least `title`), `links`, and a `readingOrder`; `resources` lists additional files. Media type: `application/webpub+json`. [Readium RWPM](https://readium.org/webpub-manifest/)
- Metadata uses JSON-LD with the default context `https://readium.org/webpub-manifest/context.jsonld`; `@type` usually `http://schema.org/Book`. [Readium RWPM](https://readium.org/webpub-manifest/)
- Profiles exist for Audiobook, Divina (comics/manga), EPUB, PDF. [Readium RWPM](https://readium.org/webpub-manifest/)
- Packaging: Readium Packaging Format (RPF) for single-file distribution. [Readium RWPM](https://readium.org/webpub-manifest/)
- JSON Schema for validation: [publication.schema.json](https://readium.org/webpub-manifest/schema/publication.schema.json)

## 3. Reader engines (to verify stars/license/maintenance on GitHub)
| Engine | Platform | License | Notes |
|---|---|---|---|
| Readium (Web/JS toolkit) | Web | BSD-3 | https://readium.org/ , https://github.com/readium |
| epub.js | Web | BSD-3 | https://github.com/futurepress/epub.js - iframe + CSS columns pagination |
| foliate-js | Web | (check repo) | https://github.com/johnfactotum/foliate-js - modern, from Foliate author |
| PDF.js | Web | Apache-2.0 | https://github.com/mozilla/pdf.js - for PDFs |
| Thorium Reader | Desktop | BSD-3 | https://www.edrlab.org/software/thorium-reader/ - Readium reference app |

_(Stars/license to be filled from GitHub pages - do not guess.)_

## 4. Recommended stack for BlackStudy (synthesis, not sourced fact)
Constraint: existing app is Next.js on Cloudflare Workers + D1 (SQLite) + Drizzle.
- **Files**: R2 bucket for EPUB/PDF/audio, signed URLs, CDN cache. D1 keeps metadata only.
- **Reader**: Readium JS toolkit (spec-aligned, supports EPUB + RWPM + locators) or foliate-js for a lighter embed; PDF.js for papers.
- **API**: serve RWPM JSON (`application/webpub+json`) from `/api/v1/books/:id/manifest` - aligns with existing read-only REST API.
- **Search**: D1 FTS5 for small scale; move to Vectorize/Meilisearch when catalog grows.
- **Audio**: media overlays for read-aloud; separate audio track for audiobook mode.
- **DRM**: none or watermarking first (Kindle-style lock-in is a trust cost); Readium LCP if publishers demand it. [Readium LCP](https://www.edrlab.org/readium-lcp/)
- **MCP**: reuse the existing `/mcp` endpoint to expose library search + annotations as MCP resources/tools (see `09-mcp-in-ebook.md`).

## Sources
- Primary: W3C EPUB 3.3, W3C EPUB RS 3.3, W3C EPUB A11y 1.1, Readium RWPM spec + JSON schema
- Secondary: Wikipedia - Amazon Kindle
