# Ebook - UI/UX & User Expectations

> Full raw research with every link: `_raw-ui-ux-addiction.md`. This is the working summary.

## 4W1H
- **What**: The reading surface (typography, pagination, gestures, highlights, sync) plus discovery/social layers.
- **Why**: Reading is the product; a bad reader loses users in the first chapter, no matter how good the store is.
- **Where**: Mobile-first (Wattpad: 80%+ mobile traffic), web reader on desktop for study.
- **When**: Reader MVP first (paginate, highlight, sync), social/AI layers after.
- **Who**: Students in India (primary), general readers (secondary), authors (publishing tools).
- **How**: Readium-style engine, CSS columns, locator-based progress, accessible by default.

## 1. Typography (evidence)
- **Measure: 45-90 characters per line, including spaces** (~2-3 alphabets). Shorter lines are more comfortable; long lines hurt vertical tracking. [Practical Typography](https://practicaltypography.com/)
- **No single best font.** 352 participants x 16 fonts: readers were **35% faster** in their best font than their worst; Garamond best on average, Franklin Gothic fastest for most. Readers were **14% faster in their fastest font than their most-preferred font** - people cannot reliably pick the best font themselves. [Nielsen Norman Group](https://www.nngroup.com/)
- **Serif vs sans: no strong legibility difference** when only serifs differ (Arditi & Cho, 2005). [DOI](https://doi.org/10.1016/j.visres.2005.06.013)
- **Font size**: fluent reading range is x-height **0.2°-2° of visual angle** (~1.4-14 mm at 40 cm). [Legge & Bigelow, Journal of Vision 2011](https://doi.org/10.1167/11.5.8)
- Practical: offer font choice + size slider, default to a comfortable serif at 18-20px with 1.6 line-height on mobile, measure capped ~70 chars on web.

## 2. Pagination vs scroll
- **Pagination beats infinite scroll for goal-directed reading** (NN/g). Offer both: paged default for books, scroll for feeds.
- EPUB itself defines `rendition:flow` (paged / scrolled / scrolled-doc) - support all three. [EPUB 3.3 §8.3](https://www.w3.org/TR/epub-33/)
- Tap zones: left/right for page turn, center for UI - standard reader grammar; keep tap targets ≥44px.

## 3. Dark mode
- Light mode generally wins for normal vision reading comfort; still offer dark mode (readers expect it, esp. night use). Sources: NN/g; Sethi & Ziat 2023 (see raw file).

## 4. Must-have reader features (users expect these in 2026)
- Font/size/margin/alignment/orientation controls, page-turn or scroll, brightness/background.
- Dictionary, Wikipedia, translation, in-book search, X-Ray-style character list.
- Highlights/notes/bookmarks + a notebook view.
- **Cross-device sync** of position and annotations (Whispersync standard since 2009). [Kindle Store](https://en.wikipedia.org/wiki/Kindle_Store)
- Progress: percentage, page, time-left.
- Offline download, samples.
- **Audio + text together** (immersion reading, audiobook toggle).
- AI: chapter recap (spoiler-safe), explain passage, ask-the-book with citations.

## 5. Social & motivation
- Book clubs / read-together (Wattpad "read together", Fable 100k+ clubs). [Wikipedia: Scribd](https://en.wikipedia.org/wiki/Scribd)
- Streaks with grace days, reading goals, progress celebration.
- Inline comments and votes (Wattpad model). [Wattpad on Play](https://play.google.com/store/apps/details?id=wp.wattpad)

## 6. Competitor UI teardowns (what ships today)
| App | Verified features | Source |
|---|---|---|
| Kindle | Full typography controls, page-turn or scroll, dictionary/X-Ray/Wikipedia/translation/search, highlights/notes/bookmarks, Notebook, Page Flip, cross-device sync, samples; 100M+ Android downloads | [Play Store](https://play.google.com/store/apps/details?id=com.amazon.kindle) |
| Apple Books | Ebook + audiobook, no subscription, Reading Goals with streaks + coaching, themes, Auto-Night, vertical scroll, iCloud sync, Family Sharing (5), CarPlay | [Apple Books](https://www.apple.com/apple-books/), [App Store](https://apps.apple.com/us/app/apple-books/id364709193) |
| Google Play Books | Ebooks/audiobooks/comics/manga, offline, shelves, notes sync to Drive, read-aloud for kids with word definitions (English), Bubble Zoom comics, book insights recaps; 1B+ Android downloads | [Play Store](https://play.google.com/store/apps/details?id=com.google.android.apps.books) |
| Wattpad | Read + write, inline comments, votes, read together, lists, offline, new-chapter alerts, 25+ languages; 100M+ downloads but **2.9 rating** (ads/monetization complaints) | [Play Store](https://play.google.com/store/apps/details?id=wp.wattpad) |
| Pocket FM | Audio-drama streaming, show play counts in billions, "Sherpa" AI story tool | [pocketfm.com](https://www.pocketfm.com/) |
| Substack | Discovery, Notes social feed, creator newsletters/podcasts/video | [substack.com](https://substack.com/) |
| Readwise | Highlight imports (Kindle/Apple/Instapaper), spaced review, exports, Ghostreader AI with citations, MCP server, Books app | [readwise.io](https://readwise.io/) |
| StoryGraph | Mood/pace stats, Goodreads alternative | [thestorygraph.com](https://www.thestorygraph.com/) |
| Fable | Social reading / book clubs (Scribd-owned) | [fable.co](https://fable.co/) |

## 7. UX rules worth encoding (synthesis)
1. First chapter in under 2 seconds; no signup wall before reading.
2. One-thumb reading: tap zones, swipe, nothing hidden behind menus.
3. Never lose the reader's place - sync on every page turn, conflict = last-writer-wins by server time.
4. Highlight -> note -> share is one gesture chain; store as W3C Web Annotation ([spec](https://www.w3.org/TR/annotation-model/)).
5. Accessibility is table stakes: font scaling, contrast, screen reader labels, TTS.
6. Feed is a funnel, not the product: measure feed -> chapter open rate.

## Sources
- Primary: W3C EPUB 3.3, W3C Web Annotation Model, Readium Locators, app store listings, company sites
- Secondary: NN/g, Practical Typography, Arditi & Cho (2005), Legge & Bigelow (2011), Wikipedia
