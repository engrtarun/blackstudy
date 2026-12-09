# Ebook - Data Schema (DSA) + Stack research (subagent report)

> Saved from the tech-stack/schema research agent on 2026-12-09. Covers formats, reading engines, rendering, backend, schema, DSA specifics, scaling and OSS projects. Stack summary also in `06-tech-stack.md`.
>
> **Verification note (2026-12-09):** Web search was unavailable in this session (HTTP 402), so every source below was fetched or HEAD-checked directly. GitHub star counts and licenses come from the GitHub REST API at that date. A handful of vendor pages (Adobe, EDItEUR's ONIX landing page) bot-block non-browser clients; that is noted where relevant. Confidence: **high** = read from a primary spec/official doc/GitHub API, **medium** = secondary source or inference, **low** = planning estimate or design synthesis.

---

## 1. Ebook formats

| Format | Nature | Primary source | Confidence |
|---|---|---|---|
| EPUB 3 | W3C open standard, ZIP-based | [EPUB 3.3 (W3C REC)](https://www.w3.org/TR/epub-33/) | high |
| EPUB CFI | Fragment identifier for EPUB | [EPUB CFI 1.1](https://idpf.org/epub/linking/cfi/epub-cfi.html) | high |
| PDF | ISO 32000 fixed-layout document | [ISO 32000-2](https://www.iso.org/standard/75839.html) | high |
| MOBI / AZW3 (KF8) | Legacy Amazon Kindle formats | [foliate-js README](https://github.com/johnfactotum/foliate-js) (declares MOBI/KF8 support) | medium |
| KEPUB | Kobo's EPUB variant | [kepubify](https://github.com/pgaskin/kepubify) ("converts EPUBs to Kobo EPUBs") | medium |
| CBZ / CBR | ZIP / RAR of comic images | [Comic book archive (Wikipedia)](https://en.wikipedia.org/wiki/Comic_book_archive) | high |
| Audiobook | Audio publication | [W3C Audiobooks](https://www.w3.org/TR/audiobooks/) | high |

### 1.1 EPUB 3 structure (verified against the spec)

- EPUB is a **ZIP container** with a first, uncompressed `mimetype` entry (`application/epub+zip`), a `META-INF/container.xml` that points at one or more **package documents**, and content resources. Source: [EPUB 3.3 §4 (OCF)](https://www.w3.org/TR/epub-33/) · Confidence: high.
- The **package document (OPF)** holds three sections: `metadata` (Dublin Core required: `dc:identifier`, `dc:title`, `dc:language`, plus `meta` refinement), `manifest` (every publication resource), and `spine` (ordered reading sequence of itemrefs). Source: [EPUB 3.3 §5](https://www.w3.org/TR/epub-33/) · Confidence: high.
- Content documents are **XHTML and SVG** profiles, with a special **EPUB Navigation Document** (`nav` with `toc`, `page-list`, `landmarks`). Legacy NCX is still supported. Source: [EPUB 3.3 §6-7](https://www.w3.org/TR/epub-33/) · Confidence: high.
- **Media overlays** (SMIL) synchronize text with pre-recorded narration for read-aloud/karaoke highlighting. Source: [EPUB 3.3 §9](https://www.w3.org/TR/epub-33/) · Confidence: high.
- **Fixed layout vs reflowable:** the package metadata controls this via `rendition:layout` (`reflowable` default, `pre-paginated` for fixed layout), plus `orientation`, `spread`, and `rendition:flow` for scrolling vs paged reflowable content. Source: [EPUB 3.3 §8](https://www.w3.org/TR/epub-33/) · Confidence: high.
- EPUB does **not** define DRM itself; OCF reserves `META-INF/encryption.xml` for encrypted resources and defines font obfuscation. That is the integration point for LCP/Adobe DRM. Source: [EPUB 3.3 §4.2.6 and §4.4](https://www.w3.org/TR/epub-33/) · Confidence: high.

### 1.2 EPUB CFI

- CFI is an addressing scheme for "a range of locations in an EPUB Publication" that is interoperable across reading systems. Its path grammar has: child-element steps `/`, ID assertions `[id]`, **indirection** `!` into another document, character offsets `:n`, temporal offsets `~`, spatial offsets `@`. Source: [EPUB CFI spec](https://idpf.org/epub/linking/cfi/epub-cfi.html) · Confidence: high.

### 1.3 PDF, Kindle, Kobo, comics, audio

- **PDF** is a fixed-layout ISO standard; render with PDF.js (Apache-2.0) in the browser. Sources: [ISO 32000-2](https://www.iso.org/standard/75839.html), [PDF.js](https://github.com/mozilla/pdf.js) · Confidence: high.
- **MOBI/AZW3** are legacy Kindle containers; foliate-js explicitly supports "EPUB, MOBI, KF8 (AZW3), FB2, CBZ, PDF (experimental)", and Calibre can convert between formats. Sources: [foliate-js](https://github.com/johnfactotum/foliate-js), [Calibre ebook-convert docs](https://manual.calibre-ebook.com/generated/en/ebook-convert.html) · Confidence: high (support claim), medium (classification as legacy).
- **KEPUB** is Kobo's EPUB dialect; kepubify converts standard EPUB to it. Source: [kepubify](https://github.com/pgaskin/kepubify) · Confidence: medium-high.
- **CBZ** is a ZIP of page images; **CBR** is the RAR equivalent (only relevant if you support RAR, whose licensing is awkward). Komga and foliate-js both handle CBZ. Sources: [Wikipedia](https://en.wikipedia.org/wiki/Comic_book_archive), [Komga](https://github.com/gotson/komga), [foliate-js](https://github.com/johnfactotum/foliate-js) · Confidence: high.
- **Audio ebooks** are standardized by W3C Audiobooks on top of the Publication Manifest, with an audiobook profile in RWPM. Sources: [W3C Audiobooks](https://www.w3.org/TR/audiobooks/), [RWPM](https://readium.org/webpub-manifest/) · Confidence: high.

**Recommendation:** store one canonical, immutable source file per format and normalize metadata into your own catalog (Section 5). Render EPUB/PDF/CBZ in the web reader; keep MOBI/AZW3 as ingest-only (convert to EPUB at import, as Calibre does) and KEPUB as an export/derived artifact. Confidence: medium (design recommendation).

---

## 2. Reading engines

Star counts/licences from the GitHub API on 2026-12-09.

| Engine | Platform | License | Stars | Maintenance | Notes |
|---|---|---|---|---|---|
| [Readium JS](https://github.com/readium/readium-js) | Web | BSD-3-Clause | 389 | **Archived** (last push 2022-04-11) | Historical EPUB processing engine; do not start new work here |
| [Readium CSS](https://github.com/readium/css) | Web CSS | BSD-3-Clause | 129 | Active (Nov 2026) | Reference stylesheets for EPUB reading systems |
| [Readium Kotlin Toolkit](https://github.com/readium/kotlin-toolkit) | Android | BSD-3-Clause | 406 | Active (Oct 2026) | EPUB, audiobooks, comics |
| [Readium Swift Toolkit](https://github.com/readium/swift-toolkit) | iOS/macOS | BSD-3-Clause | 589 | Active (Dec 2026) | Native Apple-platform reader engine |
| [Thorium Reader](https://github.com/edrlab/thorium-reader) | Desktop | BSD-3-Clause | 2,977 | Active (Dec 2026) | Cross-platform desktop app built on Readium Desktop tooling |
| [epub.js](https://github.com/futurepress/epub.js) | Web | BSD-3-Clause (`license` file says "Free BSD") | 6,968 | Active-ish (Mar 2026) | Mature web renderer: rendering, persistence, pagination |
| [foliate-js](https://github.com/johnfactotum/foliate-js) | Web | MIT | 1,172 | Active (May 2026) | Pure JS, no hard deps, streams without loading whole file |
| [Foliate](https://github.com/johnfactotum/foliate) | Linux GTK | GPL-3.0 | 8,922 | Active (Apr 2026) | Desktop reader; the JS sibling is the reusable part |
| [PDF.js](https://github.com/mozilla/pdf.js) | Web | Apache-2.0 | 54,257 | Very active (Dec 2026) | The de-facto JS PDF renderer |
| [KOReader](https://github.com/koreader/koreader) | E-ink/handheld | AGPL-3.0 | 31,690 | Very active (Dec 2026) | Study its pagination/rendering UX |
| [Apple Books](https://www.apple.com/apple-books/) | Apple platforms | Proprietary | n/a | n/a | Closed engine, no web/render SDK |
| [Google Play Books](https://play.google.com/books) | Web/Android/iOS | Proprietary | n/a | n/a | Closed engine |

### Pros/cons assessment

- **Readium ecosystem (recommended for native apps).** Pros: standards-compliant, BSD-3-Clause, covers EPUB/audiobook/comics, shared locator model across Kotlin/Swift. Cons: mobile toolkits are native (Kotlin/Swift), not usable directly in a Next.js frontend; the web-side Readium JS is archived. Sources: [Kotlin toolkit](https://github.com/readium/kotlin-toolkit), [Swift toolkit](https://github.com/readium/swift-toolkit), [Readium JS (archived)](https://github.com/readium/readium-js) · Confidence: high.
- **epub.js.** Pros: most widely used web renderer, CFI support, iframe rendering, large community. Cons: older codebase, license file is a bespoke BSD text (GitHub reports NOASSERTION), performance needs care on huge books. Source: [epub.js](https://github.com/futurepress/epub.js) · Confidence: high.
- **foliate-js.** Pros: MIT, modular, streams content ("does not require loading whole file into memory"), supports EPUB/MOBI/KF8/FB2/CBZ/PDF-experimental. Cons: smaller community; API is a library, you build the UI. Source: [foliate-js](https://github.com/johnfactotum/foliate-js) · Confidence: high.
- **PDF.js.** Pros: Apache-2.0, battle-tested, canvas + text layer for selection. Cons: heavy on large PDFs, needs worker tuning. Source: [PDF.js](https://github.com/mozilla/pdf.js) · Confidence: high.
- **Thorium.** Pros: excellent accessibility reference (screen-reader support). Cons: desktop Electron app, not a web component. Source: [Thorium](https://github.com/edrlab/thorium-reader) · Confidence: high.
- **Apple/Google native.** No public rendering SDK; only their own apps. Use the Readium Swift toolkit for iOS and the Kotlin toolkit for Android instead. Sources: [Apple Books](https://www.apple.com/apple-books/), [Google Play Books](https://play.google.com/books), [Readium Swift](https://github.com/readium/swift-toolkit) · Confidence: high.

**Recommendation:** web reader on foliate-js (MIT, streaming, multi-format) or epub.js (maturity) + PDF.js for PDFs; native mobile on Readium Kotlin/Swift toolkits; adopt Readium CSS for typography defaults. Confidence: medium-high.

---

## 3. Rendering approaches

- **Iframe isolation is the norm.** EPUB content documents carry their own CSS; rendering each spine item in a sandboxed iframe prevents publication CSS from leaking into app UI. This is how web readers (epub.js, foliate-js) and Readium-style systems operate. Sources: [epub.js](https://github.com/futurepress/epub.js), [foliate-js](https://github.com/johnfactotum/foliate-js), [Readium CSS](https://github.com/readium/css) · Confidence: high (pattern), medium (exact internals).
- **CSS multi-column pagination.** For reflowable books, set the content container to `column-width: <viewport width>` (or `column-count`), let the browser fragment text into columns, and "turn pages" by translating the container horizontally inside an overflow-hidden viewport, measuring `scrollWidth`. This is the standard technique behind paged EPUB readers. Source: [CSS Multi-column Layout Level 1](https://www.w3.org/TR/css-multicol-1/) · Confidence: medium-high (mechanism is spec-defined; the reader technique is synthesized).
- **Paginated vs scrolled.** EPUB itself exposes `rendition:flow` (paged, scrolled, scrolled-doc) so both must be supported; comics/PDF are naturally paged, text is user-preference. Source: [EPUB 3.3 §8.3](https://www.w3.org/TR/epub-33/) · Confidence: high.
- **Virtualization for large books.** Parse the package lazily, mount only the current spine item (plus one chapter either side), and unload distant iframes. foliate-js explicitly avoids loading the whole file into memory; Readium architectures split parsing/streaming from rendering. Sources: [foliate-js](https://github.com/johnfactotum/foliate-js), [Readium Architecture](https://readium.org/architecture/) · Confidence: medium-high.
- **Highlights via CFI.** CFI ranges (`epubcfi(/6/4[chap1]!/4/2,/1:0,/1:12)`) identify start/end within a specific EPUB; Readium Locators generalize that to href + fragments + progression + text context. Sources: [EPUB CFI](https://idpf.org/epub/linking/cfi/epub-cfi.html), [Readium Locators](https://readium.org/architecture/models/locators/) · Confidence: high.
- **Annotation model.** W3C Web Annotation Data Model gives the standard target/selector structure (e.g., TextQuoteSelector with exact/prefix/suffix), with a companion Selectors and States spec. Sources: [Web Annotation Data Model](https://www.w3.org/TR/annotation-model/), [Selectors and States](https://www.w3.org/TR/selectors-states/), [Annotation Vocabulary](https://www.w3.org/TR/annotation-vocab/) · Confidence: high.

**Recommendation:** persist annotations as a JSONB Web Annotation (with TextQuoteSelector + a CFI range + a Readium locator), render with iframe + CSS columns, cache page maps (Section 6.2). Confidence: medium.

---

## 4. Backend stack options

### 4.1 Recommended shape

| Layer | Options (verified) | Recommendation |
|---|---|---|
| Frontend | [Next.js docs](https://nextjs.org/docs) | Next.js (App Router) |
| Database | [Neon](https://neon.tech/) (redirects to neon.com), [Supabase](https://supabase.com/) | Postgres (Neon serverless or Supabase) |
| Object storage | [Cloudflare R2](https://developers.cloudflare.com/r2/), [AWS S3](https://aws.amazon.com/s3/) | R2 for ebooks/audio (zero egress) |
| CDN | [Cloudflare Cache docs](https://developers.cloudflare.com/cache/) | Cloudflare CDN in front of R2 |
| Search | [Postgres FTS](https://www.postgresql.org/docs/current/textsearch.html), [Meilisearch](https://github.com/meilisearch/meilisearch), [Typesense](https://github.com/typesense/typesense) | Postgres FTS first; Meilisearch/Typesense when typo tolerance/highlighting matters |
| Auth | [BetterAuth](https://github.com/better-auth/better-auth) (MIT), [NextAuth/Auth.js](https://github.com/nextauthjs/next-auth) (ISC), [Clerk](https://clerk.com/) | BetterAuth (self-hosted, MIT) or Clerk (hosted) |
| Payments | [Razorpay docs](https://razorpay.com/docs/), [Stripe docs](https://docs.stripe.com/) | Razorpay for India, Stripe internationally |
| Queues | [Cloudflare Queues](https://developers.cloudflare.com/queues/) | Queues for ingest/indexing; Postgres outbox for transactional jobs |

Frontend/database/storage choices: high confidence these are valid options; the recommendation itself is medium.

### 4.2 Cloudflare Workers + D1 limits (verified numbers)

**D1 limits** ([source](https://developers.cloudflare.com/d1/platform/limits/), high confidence):

- Databases per account: 1,000,000 (Paid; first 100,000 included) / 10 (Free)
- **Maximum database size: 10 GB (Workers Paid) / 500 MB (Free)**
- Maximum storage per account: 1 TB (Paid) / 5 GB (Free)
- Time Travel: 30 days (Paid) / 7 days (Free)
- Queries per Worker invocation: 1,000 (Paid) / 50 (Free)
- Max columns per table: 100 · Max row/BLOB size: **2 MB** · Max SQL statement: 100 KB · Max bound params: 100 · Max query duration: 30 s · Max query result: 50 MB

**Workers limits** ([source](https://developers.cloudflare.com/workers/platform/limits/), high confidence):

- Free: 100,000 requests/day, **10 ms CPU**, 128 MB memory, 50 subrequests/request, 6 simultaneous connections
- Paid: no request cap, **5 min CPU**, 128 MB memory, 10,000 subrequests/request
- Request body: 100 MB (Free/Pro), 200 MB (Business), up to 5 GB (Enterprise)
- Worker size 64 MiB; startup time 1 s

**R2 limits** ([source](https://developers.cloudflare.com/r2/platform/limits/), high confidence): object size up to **5 TiB**; single-part upload 5 GiB, multipart 4.995 TiB; **100 Gbps default bandwidth**; object key 1,024 bytes; metadata 8 KiB; 100 custom domains per bucket.

**R2 pricing** ([source](https://developers.cloudflare.com/r2/pricing/), high confidence): free tier **10 GB-month, 1M Class A ops, 10M Class B ops**, and **egress is free**. Standard storage is $0.015/GB-month (scheduled to move to $0.0185 for new subscriptions from 2027 per the same page).

**Implication:** D1 is fine for small catalog metadata but a **10 GB cap and 2 MB row limit** rule it out as the primary store for book files or large extracted chapter text. Use R2 for blobs and Postgres for catalog/annotations/commerce. Confidence: medium-high (inference from the limits).

---

## 5. Data schema for ebooks

### 5.1 Published vocabularies and schemas to align with

| Standard | Purpose | Official link | Confidence |
|---|---|---|---|
| schema.org `Book` | Web metadata for a book (isbn, bookEdition, bookFormat, numberOfPages, abridged, inLanguage, publisher, datePublished, author, illustrator) | [schema.org/Book](https://schema.org/Book) | high |
| schema.org `Chapter` | Chapter-level metadata | [schema.org/Chapter](https://schema.org/Chapter) | high |
| schema.org `Audiobook`, `ComicStory` | Format-specific types | [Audiobook](https://schema.org/Audiobook), [ComicStory](https://schema.org/ComicStory) | high |
| ONIX 3.0 | Publishing-industry XML metadata exchange (products, contributors, subjects, prices, supply) | [EDItEUR ONIX](https://www.editeur.org/12/About-ONIX/), [ONIX 3.0 downloads](https://www.editeur.org/93/Release-3.0-Downloads/) | high (page is bot-gated but official) |
| BISAC subject headings | Retail category codes | [BISG BISAC list](https://www.bisg.org/complete-bisac-subject-headings-list) | high |
| OpenLibrary data model | Work/edition/author + user shelves, ratings, notes | [OpenLibrary API](https://openlibrary.org/developers/api), [openlibrary schema.sql](https://github.com/internetarchive/openlibrary/blob/master/openlibrary/core/schema.sql) | high |
| Calibre metadata | Per-library SQLite catalog + FTS sidecar | [Calibre manual](https://manual.calibre-ebook.com/), [fts_sqlite.sql](https://github.com/kovidgoyal/calibre/blob/master/resources/fts_sqlite.sql) | high |
| OPDS 1.2 / 2.0 | Catalog + acquisition feed protocol | [OPDS 1.2](https://specs.opds.io/opds-1.2), [OPDS 2.0](https://specs.opds.io/opds-2.0), [opds.io](https://opds.io/) | high |
| Readium Web Publication Manifest | JSON manifest for a publication | [RWPM](https://readium.org/webpub-manifest/) | high |
| W3C Publication Manifest | General publication manifest (schema.org + JSON-LD) | [Publication Manifest](https://www.w3.org/TR/pub-manifest/) | high |
| Web Annotation Data Model | Highlights/notes interchange | [Annotation Model](https://www.w3.org/TR/annotation-model/) | high |

Key structural facts: RWPM is a JSON-LD document with `metadata`, `links`, `readingOrder`, `resources`; its media type is `application/webpub+json`; it has audiobook, Divina (comics), EPUB and PDF profiles, and it is the base of OPDS 2.0. Source: [RWPM](https://readium.org/webpub-manifest/) · Confidence: high. The W3C Publication Manifest (REC, 10 Nov 2020) is the standardized generalization, using schema.org vocabulary and a `LinkedResource` model with an `integrity` property (SRI hashes). Source: [Publication Manifest](https://www.w3.org/TR/pub-manifest/) · Confidence: high.

### 5.2 What real systems actually store (evidence)

- **Komga** (comics/ebooks server) initial schema has: `LIBRARY`, `USER`, `USER_LIBRARY_SHARING`, `SERIES`, `SERIES_METADATA`, `BOOK`, `MEDIA`, `MEDIA_PAGE`, `MEDIA_FILE`, `BOOK_METADATA`, `BOOK_METADATA_AUTHOR`, `READ_PROGRESS`, `COLLECTION`, `COLLECTION_SERIES`. Source: [Komga initial migration](https://github.com/gotson/komga/blob/master/komga/src/flyway/resources/db/migration/sqlite/V20200706141854__initial_migration.sql) · Confidence: high.
- **Audiobookshelf** model files: `Author`, `Book`, `BookAuthor`, `BookSeries`, `Collection`, `CollectionBook`, `Library`, `LibraryFolder`, `LibraryItem`, `MediaProgress`, `PlaybackSession`, `Playlist`, `PlaylistMediaItem`, `Podcast`, `PodcastEpisode`, `Series`, `Session`, `User`, `Device`, `ApiKey`, `Feed`, `FeedEpisode`, `MediaItemShare`, `Setting`, `CustomMetadataProvider`. Source: [server/models](https://github.com/advplyr/audiobookshelf/tree/master/server/models) · Confidence: high.
- **Kavita** entity classes include: `Series`, `Volume`, `Chapter`, `MangaFile`, `ImageFile`, `Library`, `FolderPath`, `Genre`, `Tag`, `CollectionTag`, `HighlightSlot`, `EpubFont`, `Device`, `MediaError`, `ServerSetting`, `SiteTheme`, `AgeRestriction`. Source: [Kavita tree](https://github.com/Kareadita/Kavita/tree/develop/API/Entities) · Confidence: high.
- **OpenLibrary** user-facing SQL tables include: `ratings(username, work_id, rating, edition_id, updated, created)`, `bookshelves(id, name, description, archived, updated, created)`, `bookshelves_books(username, work_id, bookshelf_id, edition_id, private, updated, created)`, `booknotes(username, work_id, edition_id, notes, updated, created)`, `follows(subscriber, publisher, disabled, updated, created)`, `likes(username, key, value, created, modified)`, `observations`, `yearly_reading_goals(username, year, target, created, updated)`, `bestbooks`, `acquisitions`, `provider_tokens`. Source: [openlibrary/core/schema.sql](https://github.com/internetarchive/openlibrary/blob/master/openlibrary/core/schema.sql) · Confidence: high.
- **Calibre** keeps full-text search in a sidecar SQLite DB: `books_text(book, timestamp, format, format_hash, format_size, searchable_text, text_size, text_hash, err_msg)`, `dirtied_formats(book, format, in_progress)`, and FTS5 virtual tables `books_fts` / `books_fts_stemmed` with a custom `calibre remove_diacritics 2` tokenizer. Source: [fts_sqlite.sql](https://github.com/kovidgoyal/calibre/blob/master/resources/fts_sqlite.sql) · Confidence: high.

### 5.3 Recommended schema (synthesis)

This consolidates the models above with ONIX/RWPM vocabulary. It is a **recommendation**, not a shipped schema; fields are indicative types.

```sql
-- Identity & people
users(id uuid pk, email citext unique, email_verified_at timestamptz, password_hash text,
      name text, handle citext unique, avatar_url text, locale text, timezone text,
      role text default 'reader', created_at timestamptz, updated_at timestamptz, deleted_at timestamptz)
devices(id uuid pk, user_id uuid fk, name text, platform text, last_seen_at timestamptz)

-- Catalog: work -> edition -> asset (FRBR-ish, ONIX-compatible)
works(id uuid pk, slug text unique, title text, subtitle text, original_language text,
      first_published date, description text, created_at timestamptz, updated_at timestamptz)
editions(id uuid pk, work_id uuid fk, isbn13 text, isbn10 text, title text, subtitle text,
      publisher_id uuid fk, imprint text, published_on date, language text,  -- BCP 47
      page_count int, book_format text, created_at timestamptz)
edition_titles(edition_id uuid, language text, title text, subtitle text, pk(edition_id, language))
publishers(id uuid pk, name text, slug text unique, onix_sender_id text, country char(2), gstin text)
contributors(id uuid pk, name text, sort_name text, orcid text, bio text)
contributions(edition_id uuid fk, contributor_id uuid fk, role text, seq int,
      pk(edition_id, contributor_id, role))  -- author/translator/illustrator/narrator/editor
series(id uuid pk, name text, slug text unique, total_volumes int)
series_entries(series_id uuid, edition_id uuid, position numeric, pk(series_id, edition_id))

-- Files: immutable, content-addressed
assets(id uuid pk, edition_id uuid fk, kind text,            -- epub/pdf/kepub/azw3/cbz/mp3/m4b
      storage_key text, sha256 char(64) unique, mime text, size_bytes bigint,
      drm text default 'none',                                  -- none/lcp/rmsdk
      encryption_key_id text, created_at timestamptz)
asset_chapters(id uuid pk, asset_id uuid fk, spine_index int, href text, media_type text,
      title text, sha256 char(64), linear boolean default true)
asset_manifests(asset_id uuid pk, rwpm jsonb, generated_at timestamptz)  -- parsed RWPM cache

-- Taxonomy
subjects(id uuid pk, scheme text, code text, label text, unique(scheme, code)) -- BISAC/ONIX/BL
edition_subjects(edition_id uuid, subject_id uuid, is_primary boolean, pk(edition_id, subject_id))
tags(id uuid pk, slug text unique, name text)
edition_tags(edition_id uuid, tag_id uuid, pk(edition_id, tag_id))

-- Library & social graph
shelves(id uuid pk, user_id uuid fk, name text, is_public boolean, created_at timestamptz)
shelf_items(shelf_id uuid, edition_id uuid, added_at timestamptz, pk(shelf_id, edition_id))
collections(id uuid pk, user_id uuid fk, name text, ordered boolean)
collection_items(collection_id uuid, edition_id uuid, position int, pk(collection_id, edition_id))
follows(follower_id uuid, followee_id uuid, created_at timestamptz, pk(follower_id, followee_id))

-- Reading state (the core of a reader product)
reading_progress(user_id uuid, asset_id uuid, locator jsonb, cfi text, href text,
      progression numeric, total_progression numeric, chapter_id uuid, device_id uuid,
      updated_at timestamptz, pk(user_id, asset_id))
reading_sessions(id uuid pk, user_id uuid, asset_id uuid, started_at timestamptz, ended_at timestamptz,
      duration_s int, start_locator jsonb, end_locator jsonb, pages_read int)
sync_events(id bigserial pk, user_id uuid, asset_id uuid, device_id uuid, seq bigint,
      locator jsonb, client_ts timestamptz, server_ts timestamptz)
bookmarks(id uuid pk, user_id uuid, asset_id uuid, locator jsonb, label text, created_at timestamptz)
annotations(id uuid pk, user_id uuid, asset_id uuid, kind text,      -- highlight/note
      selector jsonb,                                                 -- W3C Web Annotation selectors
      cfi_range text, quote text, quote_prefix text, quote_suffix text,
      color text, note text, is_private boolean default true,
      created_at timestamptz, updated_at timestamptz, deleted_at timestamptz)
annotation_replies(id uuid pk, annotation_id uuid fk, user_id uuid, body text, created_at timestamptz)

-- Commerce
products(id uuid pk, edition_id uuid, region char(2), currency char(3), list_price_minor int, tax_behavior text)
orders(id uuid pk, user_id uuid, status text, total_minor int, currency char(3), created_at timestamptz)
order_items(order_id uuid, product_id uuid, unit_price_minor int, qty int, pk(order_id, product_id))
payments(id uuid pk, order_id uuid, provider text, provider_payment_id text,
      idempotency_key text unique, status text, amount_minor int, currency char(3), captured_at timestamptz)
entitlements(id uuid pk, user_id uuid, edition_id uuid, source text,    -- purchase/subscription/gift
      order_id uuid, expires_at timestamptz, created_at timestamptz)
subscriptions(id uuid pk, user_id uuid, plan_id uuid, provider text,
      provider_subscription_id text unique, status text, current_period_start timestamptz, current_period_end timestamptz)
webhook_events(id uuid pk, provider text, event_id text, payload jsonb,
      received_at timestamptz, processed_at timestamptz, unique(provider, event_id))

-- Reviews & activity
reviews(id uuid pk, user_id uuid, edition_id uuid, rating smallint, title text, body text,
      spoiler boolean, status text, created_at timestamptz)
review_helpful(review_id uuid, user_id uuid, pk(review_id, user_id))
activities(id bigserial pk, actor_id uuid, verb text, object_type text, object_id uuid, created_at timestamptz)

-- Search projections
book_search(edition_id uuid pk, tsv tsvector, title text, author_names text, isbn text)
chapter_search(asset_id uuid, chapter_id uuid, tsv tsvector, text_size int)
```

Indexes worth carrying from day one:

```sql
create index on reading_progress (user_id, updated_at desc);
create index on annotations using gin (selector jsonb);
create index on book_search using gin (tsv);
create unique index on payments (provider, provider_payment_id);
create unique index on webhook_events (provider, event_id);
create index on assets (sha256);
create index on editions (work_id);
```

This mirrors real systems: Komga separates `BOOK`/`MEDIA`/`MEDIA_PAGE`/`READ_PROGRESS`/`BOOK_METADATA` ([migration](https://github.com/gotson/komga/blob/master/komga/src/flyway/resources/db/migration/sqlite/V20200706141854__initial_migration.sql)); Audiobookshelf separates `LibraryItem`/`Book`/`MediaProgress`/`PlaybackSession` ([models](https://github.com/advplyr/audiobookshelf/tree/master/server/models)); OpenLibrary separates public bibliographic types from user tables ([schema.sql](https://github.com/internetarchive/openlibrary/blob/master/openlibrary/core/schema.sql)); Calibre separates catalog from FTS ([fts_sqlite.sql](https://github.com/kovidgoyal/calibre/blob/master/resources/fts_sqlite.sql)). Confidence: medium (synthesis), high (underlying evidence).

---

## 6. DSA specifics

### 6.1 How to store reading position

- **EPUB CFI** is precise but bound to one EPUB build: it navigates the package spine and content-document DOM by steps and indirection. Re-exporting the EPUB invalidates it. Source: [EPUB CFI](https://idpf.org/epub/linking/cfi/epub-cfi.html) · Confidence: high (spec model), medium (invalidation claim, implied by structural addressing).
- **Readium Locator** is format-agnostic JSON: required `href` + `type`; optional `title`, `locations{fragments, progression, position, totalProgression}`, `text{before, highlight, after}`. It handles EPUB, PDF (`page=5`, `viewrect=...`), audio (`t=389.84`). Source: [Readium Locators](https://readium.org/architecture/models/locators/) · Confidence: high.
- **Recommended record:** `locator jsonb` (canonical) + `cfi text` (derived, for epub.js interop) + `quote/prefix/suffix` (TextQuoteSelector for re-anchoring after a new asset version) + `progression`/`total_progression`. Source basis: [Locator spec](https://readium.org/architecture/models/locators/), [Web Annotation Model](https://www.w3.org/TR/annotation-model/) · Confidence: medium.

### 6.2 Pagination caching

- Page boundaries depend on viewport, font family/size, line-height, margins, column gap, hyphenation, writing mode. Cache key: `sha256(asset) + engine_version + viewport_w/h + settings_hash`.
- Store the page map as an array of locators (or compressed deltas) per chapter, computed lazily; a 500-page book is a few KB. Invalidate by key change only.
- Mechanics rely on CSS multi-column fragmentation. Sources: [CSS Multi-column](https://www.w3.org/TR/css-multicol-1/), [Readium CSS](https://github.com/readium/css) · Confidence: medium (design), high (CSS mechanism).

### 6.3 Full-text search for millions of books

- **Postgres FTS** (`tsvector`, `tsquery`, GIN index) handles metadata and per-chapter text well; `pg_trgm` covers fuzzy title/author matching. Sources: [Postgres FTS](https://www.postgresql.org/docs/current/textsearch.html), [GIN](https://www.postgresql.org/docs/current/gin.html), [pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html) · Confidence: high.
- **Dedicated engine** (Meilisearch or Typesense) when you need typo tolerance, faceting, highlighting at scale. Both are inverted-index engines (Meilisearch: MIT core with BSL-licensed enterprise parts per its LICENSE; Typesense: GPL-3.0). Sources: [Meilisearch](https://github.com/meilisearch/meilisearch), [Typesense](https://github.com/typesense/typesense) · Confidence: high for licenses, medium for scale claims.
- **Per-book "search inside"**: SQLite FTS5 per book (exactly what Calibre does with `books_fts`), or on-demand indexing into the global engine with a `book_id` filter. Source: [Calibre FTS schema](https://github.com/kovidgoyal/calibre/blob/master/resources/fts_sqlite.sql), [SQLite FTS5](https://www.sqlite.org/fts5.html) · Confidence: high (technique exists), medium (recommendation).
- **Inverted index basics**: term dictionary -> posting lists (doc IDs + positions); ranking BM25; shard by language/market and keep metadata global.

### 6.4 Trie / autocomplete

- Use a trie (or Postgres `pg_trgm`/prefix index) for title/author/ISBN autocomplete; Meilisearch/Typesense already ship prefix search. Sources: [pg_trgm](https://www.postgresql.org/docs/current/pgtrgm.html), [Meilisearch](https://github.com/meilisearch/meilisearch) · Confidence: medium.

### 6.5 Recommendation graph

- Model as edges: `book_similarity(book_a, book_b, score, method)` from co-read/co-purchase; `user_item_events(user, item, type)` as the raw signal. Traverse 2-3 hops with a recursive CTE in Postgres initially; move to a graph store only if queries demand it. Source: [Postgres recursive queries](https://www.postgresql.org/docs/current/queries-with.html) · Confidence: medium.

### 6.6 Social feed fan-out

- **Pull (fan-out on read)** for ordinary users; **push (fan-out on write)** into `feed_entries` for highly followed users; hybrid is the standard answer. For a reading app, pull-only is fine at first because feeds are low-volume. Source: [system-design-primer](https://github.com/donnemartin/system-design-primer) · Confidence: medium.

### 6.7 Chapter-level content addressing

- Address chapters as `(asset_sha256, spine_index, href, chapter_sha256)`; serve immutable URLs like `/a/{assetSha}/c/{chapterSha}`. Use SRI hashes (`sha256-...`) to verify resources, matching the Publication Manifest `integrity` property. Sources: [MDN Subresource Integrity](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Subresource_Integrity), [Publication Manifest](https://www.w3.org/TR/pub-manifest/) · Confidence: medium-high.

### 6.8 Versioning

- Never mutate an asset: upload a new file, keep `sha256` unique, and let the edition point at the newest asset while `asset_aliases(old_asset_id, new_asset_id)` preserves history. Reading progress references `asset_id` plus a text quote, so it can be remapped when the edition is re-issued. Sources: [R2 docs](https://developers.cloudflare.com/r2/), [SRI](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Subresource_Integrity) · Confidence: medium.

### 6.9 Offset vs cursor pagination

- Use `OFFSET` only for small/admin tables. For library, annotations, reviews, and activity use **keyset pagination**: `WHERE (updated_at, id) < ($1, $2) ORDER BY updated_at DESC, id DESC LIMIT 20`. OFFSET scans and skips rows and is unstable under inserts. Source: [Use The Index, Luke - No Offset](https://use-the-index-luke.com/no-offset) · Confidence: high.

### 6.10 Idempotency for purchases and sync

- Payments: send a client-generated idempotency key; store it with a unique constraint alongside the provider payment ID. Stripe documents idempotent requests explicitly. Source: [Stripe idempotent requests](https://docs.stripe.com/api/idempotent_requests) · Confidence: high for Stripe, medium for generalization to Razorpay ([Razorpay docs](https://razorpay.com/docs/)).
- Webhooks: `webhook_events(provider, event_id)` unique, then process in a transaction with an outbox that grants entitlements exactly once. Confidence: medium (standard pattern).
- Progress sync: append `sync_events` per device with a server sequence; resolve conflicts last-writer-wins by server timestamp, or keep per-device heads. Confidence: medium.

---

## 7. Scaling numbers

### 7.1 File sizes (planning estimates, not sourced)

- Text EPUB: ~0.3-5 MB; illustrated/fixed-layout: ~10-100 MB; comics CBZ: ~50-500 MB; audiobook: roughly 30-60 MB per hour at 64 kbps and 60-120 MB per hour at 128 kbps (arithmetic). Confidence: **low** (derived estimates); the platform ceilings that matter are verified: R2 objects up to 5 TiB, Workers request bodies 100 MB-5 GB, D1 rows 2 MB ([R2 limits](https://developers.cloudflare.com/r2/platform/limits/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)).

### 7.2 CDN and storage math

- Egress from R2 is **free**; free tier is 10 GB-month and 100 Gbps default bandwidth. Source: [R2 pricing](https://developers.cloudflare.com/r2/pricing/), [R2 limits](https://developers.cloudflare.com/r2/platform/limits/) · Confidence: high.
- Derived: 1M books x 5 MB ~ 5 TB ~ $75/month at $0.015/GB-month (5,000 GB x $0.015), minus 10 free GB. 100k audiobooks x 300 MB ~ 30 TB ~ $450/month. These are arithmetic on verified pricing, not vendor quotes. Confidence: low (estimate).
- Put Cloudflare CDN in front of R2 with long `Cache-Control` for immutable content-addressed keys. Source: [Cloudflare Cache](https://developers.cloudflare.com/cache/) · Confidence: medium.

### 7.3 DRM options

| Option | What it is | Source | Confidence |
|---|---|---|---|
| **Readium LCP** | Vendor-neutral DRM run by EDRLab; no per-transaction cost, license providers pay a yearly fee | [EDRLab LCP](https://www.edrlab.org/readium-lcp/), [LCP specs](https://readium.org/lcp-specs/) | high |
| **Adobe RMSDK** | Adobe's proprietary Reader Mobile SDK / Digital Editions ecosystem | [Adobe Digital Editions](https://www.adobe.com/solutions/ebook/digital-editions.html) (403 to bots), [Wikipedia](https://en.wikipedia.org/wiki/Adobe_Digital_Editions) | medium |
| **No DRM** | Plain EPUB/PDF; rely on watermarking + access control | [EPUB 3.3](https://www.w3.org/TR/epub-33/) | high (option exists) |

- LCP server implementations exist: [edrlab/lcp-server](https://github.com/edrlab/lcp-server) (BSD-3-Clause, 14 stars) and [readium/readium-lcp-server](https://github.com/readium/readium-lcp-server). Confidence: high.
- **Watermarking (recommendation):** embed a per-user/per-order invisible marker (user ID + order ID) server-side, store `watermarks(order_id, user_id, asset_id, marker, created_at)`, and keep forensic extraction tooling. There is no public spec I verified for this; it is a design recommendation. Confidence: low-medium.
- **Anti-piracy (recommendation):** short-lived signed download URLs (R2's S3-compatible API supports presigning), per-user entitlement checks, device limits, download audit logs, DMCA takedown workflow. Source: [R2 S3 API](https://developers.cloudflare.com/r2/api/s3/) · Confidence: medium.

---

## 8. Open-source projects to study

Stars from GitHub API on 2026-12-09.

| Project | Stars | License | What to study | URL |
|---|---|---|---|---|
| Calibre | 26,652 | GPL-3.0 | Conversion pipeline, metadata model, FTS sidecar | [kovidgoyal/calibre](https://github.com/kovidgoyal/calibre) |
| Calibre-Web | 18,666 | GPL-3.0 | Web library UX, OPDS, Kobo sync | [janeczku/calibre-web](https://github.com/janeczku/calibre-web) |
| Foliate | 8,922 | GPL-3.0 | Desktop EPUB rendering UX | [johnfactotum/foliate](https://github.com/johnfactotum/foliate) |
| foliate-js | 1,172 | MIT | Streaming web renderer, multi-format | [johnfactotum/foliate-js](https://github.com/johnfactotum/foliate-js) |
| Thorium | 2,977 | BSD-3-Clause | Accessibility, Readium Desktop integration | [edrlab/thorium-reader](https://github.com/edrlab/thorium-reader) |
| Readium Kotlin/Swift/CSS | 406/589/129 | BSD-3-Clause | Native reader engines, locator model, CSS | [kotlin](https://github.com/readium/kotlin-toolkit), [swift](https://github.com/readium/swift-toolkit), [css](https://github.com/readium/css) |
| epub.js | 6,968 | BSD-3-Clause | Web pagination + CFI | [futurepress/epub.js](https://github.com/futurepress/epub.js) |
| PDF.js | 54,257 | Apache-2.0 | PDF rendering/text layer | [mozilla/pdf.js](https://github.com/mozilla/pdf.js) |
| Komga | 6,911 | MIT | Comics/ebooks server schema, OPDS, Kobo/KOReader sync | [gotson/komga](https://github.com/gotson/komga) |
| Kavita | 12,259 | GPL-3.0 | .NET reader server, entity model, scanning | [Kareadita/Kavita](https://github.com/Kareadita/Kavita) |
| LazyLibrarian | 303 (GitHub mirror) | - | Acquisition/metadata automation | [GitLab official](https://gitlab.com/LazyLibrarian/LazyLibrarian) |
| Audiobookshelf | 15,255 | GPL-3.0 | Audio streaming, progress, sessions | [advplyr/audiobookshelf](https://github.com/advplyr/audiobookshelf) |
| BookLore | 1,403 | AGPL-3.0 | Modern multi-user library: smart shelves, auto metadata, Kobo/KOReader sync, OPDS, built-in EPUB/PDF/comics reader | [booklore-app/booklore](https://github.com/booklore-app/booklore) |
| Grimmory | 4,854 | - | "Self-hosted library for ebooks, comics, audiobooks"; appears to be the successor/related project to BookLore | [grimmory-tools/grimmory](https://github.com/grimmory-tools/grimmory) |
| Tome | 141 | AGPL-3.0 | Minimal self-hosted ebook server with reader, KOReader sync, OPDS, stats | [bndct-devops/tome](https://github.com/bndct-devops/tome) |
| KOReader | 31,690 | AGPL-3.0 | E-ink pagination and reading UX | [koreader/koreader](https://github.com/koreader/koreader) |

**Squishy:** I could not verify an ebook-related project by that name. GitHub search returned only unrelated projects (top: [lemonmade/squishy](https://github.com/lemonmade/squishy), a jQuery text-fitting plugin, 163 stars). Treat the name as unverified. Confidence: high that no obvious ebook project exists under that exact name in GitHub search.

---

## 9. Bottom-line stack recommendation

1. **Web reader:** foliate-js (MIT, streaming) or epub.js; PDF.js for PDF; iframe + CSS multi-column pagination; Readium Locator + CFI + text-quote anchoring for progress and annotations.
2. **Mobile:** Readium Kotlin Toolkit (Android) and Swift Toolkit (iOS).
3. **Backend:** Next.js + Postgres (Neon/Supabase) for catalog, users, commerce, annotations; Cloudflare R2 for immutable content-addressed files (zero egress); Cloudflare CDN; Cloudflare Queues for ingest/index jobs.
4. **Search:** Postgres FTS + pg_trgm first; add Meilisearch or Typesense for typo-tolerant discovery; SQLite FTS5 per book for "search inside".
5. **Schema:** work -> edition -> asset, with chapters, locators, annotations, entitlements, and idempotent payment/webhook tables (Section 5.3).
6. **Auth/payments:** BetterAuth (or Clerk) and Razorpay (India) + Stripe (international) with idempotency keys and a webhook event table.
7. **DRM:** start no-DRM + watermarking + signed URLs; adopt Readium LCP if publishers require it; treat RMSDK as a legacy/commercial fallback.
