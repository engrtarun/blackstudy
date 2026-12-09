# Ebook UI/UX design plan (MiMo)

> **Author: MiMo** (OpenCode agent, session `blackstudy-ebook-uiux-plan`), written 2026-12-09.
> This is my plan, my calls, my open questions. Every other agent or human who
> edits it should keep the byline honest: change the byline if you rewrite the
> thinking, do not quietly inherit it.
>
> **Inputs I actually read, in full:** `Ebook/00-INDEX.md` through
> `Ebook/10-4w1h-master.md`, `_raw-ui-ux-addiction.md` (980 lines),
> `07-data-schema.md`, `docs/design.md`, `docs/copy.md`, `docs/anti-slop.md`,
> `TODO.md`, `src/lib/nav.ts`, `skills/blackstudy-ui/SKILL.md`,
> `skills/no-ai-slop/SKILL.md`.
>
> **Status:** plan only. No code, no schema, no routes created. Web search was
> down (HTTP 402) during this session too, so everything below comes from the
> 338 sources already captured in `99-sources.md`. Where I could not verify
> something, I say so instead of filling the gap.

---

## 0. Read this first (the whole plan in one screen)

1. **The product thesis:** BlackStudy already owns the study session. The ebook
   feature is the missing shelf in the same library, read by the same student,
   on the same phone, three seconds after the notes they came for.
2. **The differentiation is not "a reader".** Kindle ships a better reader than
   we ever will. We win on three things Kindle does not have: a study workflow
   around the text (highlight to notes, chapter to flashcards, doubt answers
   with page citations), a community that already exists (discussions, profiles,
   verified creators), and an AI layer that answers from the book with a locator
   and refuses to spoil past your chapter.
3. **The Gen Z loop is designed for the open, not the sitting.** TikTok's real
   habit number is 10 opens a day at ~9m42s each. We win by making resume one
   tap and chapter ends worth returning to, not by trapping anyone in a scroll.
4. **The reel-style feed is a funnel, not a product.** One swipe = one idea,
   every card ends at the next chapter's first line, and the metric that
   decides whether the feed lives is feed-to-chapter open rate. If that number
   is low, the feed is decoration and gets cut.
5. **GSAP grows where the user acts, not where the page scrolls.** The design
   system already bans decorative scroll animation. So the motion budget moves
   into the reader: page turns, highlight draws, AI answer reveals, feed swipes,
   chapter completions, streak ticks. That is a large, legitimate increase in
   GSAP usage without breaking `docs/anti-slop.md` rule 13.
6. **The reader defaults to light.** Evidence says light wins for general
   reading; our site is a dark editorial room. The reading band is the one
   place that follows the OS theme and offers paper/ink/sepia, exactly like the
   bounded article-skin exception already granted in `docs/design.md`.

### 0.5 Seedhi baat (Hinglish summary, for the human who asked)

- **Pehle reader, baaki sab baad me.** 2 second me chapter khule, bina login
  ke. Store, feed, AI sab uske baad.
- **Ladai reader se nahi, study workflow se jeetenge.** Kindle ka reader
  humse behtar hi rahega. Hamara edge: highlight tumhare notes me chala jaaye,
  chapter se flashcards bane, aur AI ka jawab "page 42, paragraph 3" ke saath
  aaye, spoiler uske aage kabhi nahi.
- **Gen Z ki aadat = khulna, baithna nahi.** TikTok din me ~10 baar khulta hai
  (session ~9m42s). Isliye shelf par sabse upar "Continue from page 42", aur
  chapter ke end pe asli cliffhanger. Paywalled cliffhanger (cliffhanger ke
  aage coin) jaal hai, wo kabhi nahi.
- **Feed reel-style, par uska ek kill-switch metric:** feed session me kitne
  chapter khule. Kam rahe to feed hata denge. Ye line plan me likhi hui hai,
  ummeed nahi.
- **GSAP ab user ke action pe badhega:** page turn, highlight ki sweep, AI
  jawab ka reveal, swipe ka physics, aur chapter complete ka ek signature
  moment. Scroll pe decorative harkat ab bhi banned hai (anti-slop rule 13):
  dono ko saath rakhne ka yahi tareeka hai.
- **Look:** shelf BlackStudy ki dark editorial, par reading band paper/ink/
  sepia (evidence: normal reading me light jeetta hai). Ye bounded exception
  hai, aur build se pehle `docs/design.md` me likha jayega (blackstudy-ui
  skill ka rule).
- **Ye plan mera hai, MiMo ka.** Har source `99-sources.md` me hai, jo
  verify nahi hua wo gap me likha hai, aur banned-word gate pass hai.

---

## 1. Why (kyo): the case, in evidence

### 1.1 What the research actually proves

| Claim we rely on | Evidence | Source |
|---|---|---|
| The habit is the open, not the sitting | TikTok: ~1h37m/day across ~10 sessions, ~9m42s per session (Aug 2025) | [DataReportal Digital 2026](https://datareportal.com/reports/digital-2026-global-overview-report) |
| Serial cliffhangers keep people coming back | 2025 experiment, 44 children: unresolved serial endings produced significantly more engagement than self-contained ones | [Lu et al., Communication Research](https://doi.org/10.1177/00936502231166091) |
| Short video is where the attention went | YouTube = 13.1% of all US TV viewing time (Aug 2025) | [Nielsen via DataReportal](https://www.nielsen.com/news-center/2025/disney-and-fox-gain-turf-in-august-as-footballs-return-kicks-off-seasonal-shifts-according-to-nielsen/) |
| BookTok converts attention into book money | 50M+ BookTok-recommended books sold in Europe in 2025, EUR 800M+ revenue | [Axios](https://www.axios.com/2026/05/04/tiktok-booktok-fandom-film-streaming) |
| Pagination beats infinite scroll for goal-directed reading | NN/g; both Kindle and Apple Books ship paged and scrolled modes | [NN/g](https://www.nngroup.com/articles/infinite-scrolling/) |
| People cannot pick their own best font | 352 participants x 16 fonts: 35% faster in best vs worst font; 14% faster in fastest vs preferred font | [NN/g on Wallace et al.](https://www.nngroup.com/articles/best-font-for-online-reading/) |
| Screen reading is slightly worse for comprehension than paper | 2018 meta-analysis, 54 studies | [Delgado et al.](https://doi.org/10.1016/j.edurev.2018.09.003) |
| Heavy short-form use tracks with attention problems in youth | 42 studies, N=46,912 (mostly cross-sectional, causality not established) | [Ebster et al. 2026](https://doi.org/10.1007/s00787-026-03083-7) |
| Cliffhanger + paywall crosses into dark pattern territory | FTC staff report, "Bringing Dark Patterns to Light" (2022) | [FTC](https://www.ftc.gov/reports/bringing-dark-patterns-light) |
| Streaks with goals already exist at the top of the market | Apple Books Reading Goals: ring, streaks, yearly count, reminders, coaching | [Apple Books](https://www.apple.com/apple-books/) |

### 1.2 What the research does not prove (folklore we refuse to repeat)

- **"3-second hook"**: no source in the raw pass measures it. Creator-economy
  folklore. We still design a first-screen payoff, but we pick timing by
  measurement, not by chanting the number.
- **"8-second attention span"**: could not be sourced. Never write it in copy.
- **"India ebook market size"**: `02-competitors.md` says no reliable figure was
  obtained. Any deck that puts a number on it is inventing it.
- **Duolingo streak-freeze specifics**: not verified. Our grace-day design is a
  design recommendation, not a copy of a spec we read.

### 1.3 The gap we are walking into

From `02-competitors.md` and `03-hacks-and-losses.md`, the gaps, stated as
attacks:

1. **Kindle is a store, not a study desk.** No discussions, no notes pipeline,
   no exam context, US-centric AI ("Ask this Book"), and the 1984 removal proved
   the ownership trust cost. We keep the community and the notes the student
   already made.
2. **Wattpad is fiction-only, and its 2.9 stars say what monetization did to
   it.** 100M+ downloads next to a 2.9 rating, with ads and coins named in the
   reviews. That rating is the single loudest warning in the whole research
   folder.
3. **Scribd had to buy Fable to get social reading** (acquired Jun 2025).
   Social reading is not a feature you bolt on later; we are starting with
   discussions, profiles and verified creators already shipped.
4. **BookTok demand is real but outsourced.** Publishers paid EUR 800M+ on the
   back of a feed that lives inside TikTok. India bans TikTok. There is no
   native short-form book feed for Indian students. That hole is ours to take.
5. **AI study assistance over book content is unclaimed.** Kindle's assistant is
   English/US-centric; LORE and pdf-mcp are hobby projects (~310 and ~180
   stars). The MCP gap note in `09-mcp-in-ebook.md` is blunt: no widely adopted
   MCP server for a commercial ebook platform exists.

### 1.4 Product thesis (one line, copy-ready)

> The books your syllabus assumes you already have, read in the same place as
> your notes.

That is the sentence every screen must serve. If a screen cannot say how it
serves it, the screen is wrong.

---

## 2. How we are different (hum sabse alag kaise)

### 2.1 The moves, against the named competition

| Dimension | Kindle | Wattpad | Scribd/Everand | Apple Books | **Our move** |
|---|---|---|---|---|---|
| Entry | Store, account, purchase | Free stories, account for social | Subscription | Device ecosystem | **Read without login.** First chapter under 2 seconds, no wall (rule from `04-ui-ux-expectations.md`) |
| Study workflow | None | None | None | None | **Highlight becomes a note, chapter becomes flashcards, doubt answer cites the page.** This is the moat |
| Community | None (reviews are store-side) | Inline comments, votes (the real magic) | Bought Fable in 2025 | None | Reuse shipped BlackStudy discussions, profiles, verified badges on book chapters |
| AI | Ask this Book, Recaps (US/English) | None | None | None | **Spoiler-safe recap up to your locator, explain passage, translate, ask with citations to locators** (`08-ai-ebook.md` recommendation) |
| Discovery | Browse a store | UGC feed | Catalog | For You | **Reel-style book feed that ends in a chapter**, and because India banned TikTok, no incumbent owns this loop here |
| Monetization trust | Remote deletion precedent (1984, 2009) | Coins + ads, 2.9 stars | Kept charging cancelled users (documented) | None | Free core reading. Any later coin lock is author-set, refunded clearly, never artificial (`03-hacks-and-losses.md` lessons) |
| AI agent access | None | None | None | None | **The library is already an MCP endpoint** (`/mcp`). Books become consent-gated resources. Nobody commercial ships this |
| Look | White store, beige reader | Purple-ish app | Purple-ish app | Warm cream | **Black editorial reading room with a paper reading band.** The site identity carries into the shelf and stops at the page |

### 2.2 The five moves, explained deep

**Move 1: the study workflow, not the reader.**
Kindle's typography controls are table stakes; we will match them and nobody
will notice. What nobody has: a highlight that lands in the student's existing
notes flow, a chapter that generates flashcards through the MCP prompt templates
already planned in `09-mcp-in-ebook.md` ("make exam questions from this
chapter"), and an AI doubt answer that shows the paragraph it came from. The
reader is the canvas; the study loop is the product.

**Move 2: the community is already built.**
Reddit-style thread trunks, `@mentions`, `VerifiedBadge`, repost/quote, save:
all shipped for articles. Book chapters get the same thread component with the
same moderation rules. Wattpad proved the demand (margin commentary across 13
languages, Pianzola et al. 2020); we inherit the engine instead of building a
second one.

**Move 3: AI that cannot spoil and cannot freestyle.**
The quality bar the research found is emerging and simple: grounded answers
with citations, nothing past the reader's position. LORE already refuses
spoilers past the current chapter as a design principle; we make it the rule.
Book text is untrusted input (`09-mcp-in-ebook.md`, OWASP MCP06): the assistant
may answer from a chapter, it may never be steered by text inside it.

**Move 4: the feed is a funnel with a kill switch.**
BookTok proved books sell through short video. Our version: one card, one idea
(one quote, one question, one solved doubt), swipe ends at the next chapter's
first line, cap the session, measure feed-to-chapter opens. TikTok cannot have
this in India; Wattpad's feed is fiction-only; nobody serves "2 lines from the
chapter that explains tomorrow's unit" as a feed.

**Move 5: the library is an agent surface.**
We already run a read-only `/mcp` with 15 tools and an authenticated
`/mcp/creator`. Books become resources (`book://{id}`), study actions become
tools (`search_library`, `explain_passage`, `create_flashcards`). The UI for
this is a consent panel, not a settings page: you see exactly which client asks
for which book, and revoking is one tap. The research found zero commercial
competitors here.

### 2.3 What we deliberately do not copy (losses -> rules)

| Loss we studied | The rule we adopt |
|---|---|
| Amazon remotely deleted 1984/Animal Farm (2009) | Downloads are yours; deletion is never silent. State ownership in plain words on the book page |
| Wattpad: 100M downloads, 2.9 stars from ads/monetization | No ads in the reader. No interrupt between chapters. Monetization, when it comes, is a shelf you visit, not a wall you hit |
| Scribd charged cancelled users | Any future billing shows the cancel path in the same visual weight as the buy path (FTC dark-pattern report is the checklist) |
| Wattpad Tap's $2.99/week price point, Dreame chapter-price complaints in its own reviews | Coins, if ever, are author-set and shown before the tap, with the price on the button |
| Amazon KDP: 3 books/day cap after AI flood | Publishing has a human review queue and an AI disclosure label from day one (`08-ai-ebook.md`) |
| Scribd accessibility lawsuit (NFB, 2014) | Accessibility pass is part of "done", not a later phase: focus, contrast, 44px reader tap targets, screen-reader labels on tap zones |

---

## 3. Where (kaha): information architecture

### 3.1 Route map (proposal)

| Route | Job (one sentence) | Phase |
|---|---|---|
| `/books` | Pick up where you left off, or find the next book. | MVP |
| `/books/[slug]` | Decide to open this book: cover, what it covers, your progress, one action. | MVP |
| `/books/[slug]/read` | Read. Nothing else on screen. | MVP |
| `/books/[slug]/notebook` | Everything you highlighted in this book, in one list. | MVP |
| `/books/feed` | One idea per swipe, each card ending in a chapter you can open. | V1-lite (see §8) |
| `/books/publish` | Upload, check, submit a book for review. | V2 |
| `/mcp` (existing) | The same library, readable by an AI client with consent. | V1 |

The reader is a **standalone frame**, same precedent as `/subscription`: no
site rail, no footer, no bottom dock. It keeps its own palette (the reading
band skin) and one way back. Chrome-light is not a style choice; every pixel
that is not the page is a pixel between the student and the paragraph.

### 3.2 Nav changes

- `src/lib/nav.ts` today has `{ href: "/resources", label: "Books" }`. That
  page is a link shelf ("Free textbooks, official documentation and open
  courses"). Plan: rename that label to **References** and add
  `{ href: "/books", label: "Books" }`. Two nav items must never share a word;
  a student tapping "Books" and landing on external links would be a wrong-turn
  in the first second.
- Desktop rail: `Books` joins `catalogNav` between `Library` and `Articles`.
- Phone dock (`BottomTabBar`, 5 tabs): **no new tab.** The dock is tuned to
  Pixel/Instagram proportions and adding a sixth breaks the `w-1/5` carrier.
  Books live one tap inside `Library`, and the reader itself hides the dock.
- `sectionLabel()` gains a `/books` and `/books/` case, and `/books/[slug]/read`
  labels itself `Reading`.

### 3.3 What reuses what already exists (do not build a second one)

| Existing | Reused for |
|---|---|
| `resource-row.tsx`, `section.tsx`, `badge.tsx`, `button.tsx`, `stars.tsx` | Shelf lists, detail page, ratings |
| Save pill (`Save`/`Saved`) | Save a book, same pill, same lime fill |
| `ArticleActionPills` pattern | Chapter actions: comments, share, save |
| Discussion thread trunk component | Chapter comments (same moderation, same rules) |
| `article-theme.ts` cover resolver | Book reading skin (same bounded-exception idea, same AA check) |
| `src/lib/diary-streak.ts` + diary streak UI | Reading streak. Extract a shared streak module rather than writing a second streak that disagrees with the diary's |
| `sound-effects.ts` gesture-gated pattern | Chapter-complete chime (never autoplay, first sound starts inside the tap that earned it) |
| `TopProgress` | Chapter navigation loading (it already hides under 180ms) |
| `/bookmarks` shelf store | Saved books, no login required |
| `verified` ranking, moderation queue | Book submission review (KDP-style human gate) |

### 3.4 Data and stack touchpoints (and the one decision we owe)

`07-data-schema.md` gives the full shape (work -> edition -> asset, locators,
W3C Web Annotation annotations, reading_progress, sync_events). The UI plan
depends on four calls that must be made before MVP code:

1. **D1 vs Postgres.** The research recommends Postgres for catalog and
   annotations; the repo is D1 + Drizzle on Cloudflare Workers with a 10 GB cap
   and a 2 MB row limit. My call for MVP: **metadata, progress and annotations
   in D1** (they are small rows), **files and extracted chapter text in R2**
   (content-addressed, immutable, zero egress). Revisit if catalog text search
   outgrows FTS5. This contradicts `06-tech-stack.md`'s Postgres lean, so it
   gets a decision note in `docs/architecture.md` before schema work.
2. **Locator model:** Readium locator JSON canonical, CFI derived, TextQuote
   selector stored for re-anchoring after re-upload (per `07` §6.1). The UI
   only ever shows "your place"; the three representations are invisible.
3. **Annotation storage:** W3C Web Annotation shape, so highlights import/export
   later (Readwise interop is a documented path, `04` §4).
4. **Sync conflicts:** last-writer-wins by server time, sync on every page
   turn. The UI promise is one sentence: "your place is never lost."

---

## 4. Screens (kaise): job, hierarchy, states

Rules applied to every screen below: one job, one primary action, one accent
(lime), phone hierarchy first, honest empty states, `docs/copy.md` voice.

### 4.1 Shelf (`/books`)

- **Job:** get a returning student back into a book in one tap, and show a new
  student that this shelf is theirs.
- **Hierarchy on a phone (top to bottom):**
  1. **Continue row.** Cover thumb, title, "Page 42 of 180", one lime button
     `Continue`. This is the whole product for a returning user and it sits
     above everything, including search.
  2. **Daily goal strip.** Ring + "12 of 20 minutes" style line. Reuses the
     diary streak language and the diary's seven-day grid. Absent until the
     first session exists (honest empty: "Set a goal after your first read").
  3. **Your shelf** as hairline rows (not a card grid: the design file allows
     one card grid per site section and the homepage already spent it).
  4. **New this week / from your subjects** as rows grouped by subject code,
     mono labels for real data (subject codes, dates).
- **Search call:** no page-level search field in MVP. The catalog is small
  enough that the top bar's compact field (the design file's fallback when no
  page field exists) covers it. A page-level field arrives only with filters,
  and then it replaces the compact one, never sits beside it (one search field
  per frame, `docs/design.md`).
- **Wireframe (390px, demo copy, real hierarchy):**

  ```text
  +------------------------------------------+
  | Books                    [search] [AI]  |  <- top bar, site chrome
  +------------------------------------------+
  | Continue reading                         |
  | [cover] Pointers in C                  |
  |         Page 42 of 180, 20 min left     |
  |         [ Continue ]   <- lime, only CTA|
  +------------------------------------------+
  | Your goal                    12/20 min  |
  | last 7 days   x x - - x - -            |
  +------------------------------------------+
  | Your shelf                              |
  | -------------------------------------- |
  | [cover] DBMS, semester 2         64%   |
  | -------------------------------------- |
  | [cover] Discrete maths           12%   |
  +------------------------------------------+
  ```

- **States:** loading = row skeletons that keep the continue-row height fixed;
  empty shelf = "No books yet. Start with the free shelf." plus one action;
  error = what happened, what to do next, no apology.
- **Motion:** the continue bar's progress width animates once on open (GSAP,
  see §6). Everything else static.

### 4.2 Book detail (`/books/[slug]`)

- **Job:** decide to open the book. Answer "what is this and where was I"
  without scrolling on a phone.
- **Hierarchy:** eyebrow (subject code, mono), serif title, one line of
  detail, cover (or typographic cover fallback), your progress line, one lime
  action `Read` (or `Continue from page 42`), then hairline rows: what's
  inside (chapter list), who made it (verified badge if verified), what
  students said (reviews, reuse `stars.tsx`), and a quiet `Details` block
  (format, size, language, licence).
- **Trust line, stated plainly:** "Read without an account. Your place syncs
  when you sign in." Constraint first, per `docs/copy.md`.
- **States:** not-in-catalog, download-failed (retry, say which file), removed
  book (why, what to do).
- **Motion:** none beyond hover/focus. The detail page is a decision, not a
  show.

### 4.3 Reader (`/books/[slug]/read`) (the core)

- **Job:** read, and never lose the place.
- **Wireframe (390px, reading, chrome faded to 20% until tapped):**

  ```text
  +------------------------------------------+
  | <   Ch 3: Pointers            42%   ... |  <- top strip, fades while reading
  | ======================================  |  <- chapter hairline (fills with
  |                                          |      this chapter, not the book)
  |  A pointer holds an address, not a      |
  |  value. Dereference it and the CPU      |
  |  fetches whatever lives there.          |
  |                                          |
  |  When the address is stale, the         |
  |  program does not complain. It reads.   |
  |                                          |
  |  [ selection menu appears above text:   |
  |    Highlight  Note  Define  Explain ]   |
  |                                          |
  |                                          |
  |                                          |
  |   [ left third | center | right third ] |  <- tap zones, 44px minimum
  +------------------------------------------+
  ```

- **Chrome:** top strip (back, chapter title, % read) that fades to 20%
  opacity while reading and returns on tap; bottom strip only when summoned.
  Tap zones: left/right thirds for page turn, center for chrome. Tap targets
  44px minimum (reader floor is above the site's 40px, per NN/g's 1cm rule).
  Keyboard: arrows turn pages, Escape leaves.
- **Typography defaults (from evidence, not taste):** serif at 18-20px mobile,
  line-height 1.6, measure capped ~70 characters on web (45-90 range,
  Practical Typography). Three picked fonts, not a sixteen-option picker:
  readers are 14% faster in their fastest font and cannot reliably choose, so
  we choose for them and let them adjust size first, family second.
- **Themes:** paper (default on light OS), ink (default on dark OS), sepia.
  Follows the OS; never forces dark; independent of the site chrome. This is a
  bounded exception to the site's dark default, recorded in `docs/design.md`
  next to the article-skin section.
- **Modes:** paged default (pagination wins for goal-directed reading), scroll
  as a per-book option (EPUB `rendition:flow` supports both; Kindle and Apple
  Books ship both).
- **Progress:** % read, page number, "12 minutes left in this chapter"
  (Kindle parity), plus the NN/g finding that readers wanted to know how much
  of the chapter is left: a hairline under the top strip fills with the
  chapter, not the book.
- **The action chain (the study moat, one gesture):**
  1. Select text. A quiet menu: `Highlight`, `Note`, `Define`, `Translate`,
     `Explain`, `Ask`.
  2. Highlight draws (GSAP), color = your notebook tag, stored as W3C
     Web Annotation with locator + quote selectors.
  3. `Note` opens a bottom sheet over the page; save keeps you on the page.
  4. Long-press a word = dictionary + translation, no menu detour (Kindle's
     benchmark stack: dictionary, Wikipedia, translation, search).
- **AI panel:** bottom sheet, four verbs (`Recap`, `Explain`, `Translate`,
  `Ask`). Rules: answers cite the locator ("from page 42, paragraph 3"),
  recap stops at your position, and the panel never covers more than half the
  screen (the book stays visible; the research warns AI summaries can displace
  deep reading, so the paragraph is always one glance away).
- **Never-lose-place mechanics:** sync on every turn, resume across devices,
  conflict = last-writer-wins by server time. Offline: downloaded books read
  offline (table stakes per `04` §2.2), sync events queue and replay.
- **States:** file missing, expired signed URL (silent refresh then say it),
  corrupt spine (fall back to raw XHTML render and report), 0% and 100%.
- **Accessibility:** tap zones are real buttons with labels ("Next page"),
  focus visible on every control, font scaling independent of system text,
  screen reader reads content not chrome, all motion off under
  `prefers-reduced-motion`.
- **Desktop:** the measure stays capped (~70 characters) and centred instead
  of stretching across a 1440px screen; the chapter list lives in a 300px
  sticky sidebar (the site's detail-page pattern), settings in a right-hand
  sheet. Arrow keys turn pages, `j`/`k` are not bound (readers do not expect
  vim in a book).

### 4.4 Discovery feed (`/books/feed`) (the Gen Z surface)

- **Job:** turn a bored thumb into an open chapter.
- **Card anatomy (one idea, one swipe):**
  1. Source line: book title + subject code (mono), so the card is grounded in
     something real, not a vibe.
  2. The idea: one quote, one question, or one solved doubt. Max ~60 words.
  3. Payoff in the same card (hook then deliver; never bait).
  4. The next chapter's first line, visually attached to the `Read on` action.
- **Session design:** finite. After N cards (measured later, start at 6) the
  feed offers the book: "You have read 6 cards. The chapter is 4 minutes."
  No autoplay, no infinite scroll for chapters (NN/g), position preserved on
  exit.
- **The metric that decides its fate:** feed sessions that open a chapter. It
  is instrumented from day one. If it stays low, the feed is cut or rebuilt;
  that is a written commitment in §5.6, not a hope.
- **Wireframe (390px, demo copy):**

  ```text
  +------------------------------------------+
  | DBMS, unit 4                    [Save]  |  <- grounded source line
  | -------------------------------------- |
  | "Why does an index slow down writes?"   |
  |                                          |
  | Every insert now updates a second       |
  | structure. Reads get fast; every write   |
  | pays the difference.                    |
  |                                          |
  | The book continues:                     |
  | > "Chapter 7 opens with a table that    |
  |    has outlived its index."             |
  |                                          |
  |          [ Read on ]                    |
  +------------------------------------------+
  | card 3 of 6  ·  then it offers the book |
  +------------------------------------------+
  ```

- **Where cards come from (decide before building the feed):** cards are
  extracted at ingest from real chapter text, not written free-form by a model.
  A card = one passage + the question it answers, stored with its locator, so
  every card links back to the exact paragraph. Model-written cards would be
  unsourced copy on a site whose whole rule is a source per claim. Human
  review picks which extracted cards surface, same queue as contributions.
- **States:** empty feed ("No cards yet. Your highlights become cards here."
  later), end-of-feed, offline.
- **Motion:** swipe physics via GSAP quickTo (§6), card exit is transform
  only.

### 4.5 Notebook (`/books/[slug]/notebook`)

- **Job:** everything you kept from this book, findable.
- **Hierarchy:** filter chips (Highlights / Notes / Bookmarks), rows of quote +
  page + date, tap jumps to the locator in the reader. Export later (Readwise
  interop path is documented in `04`).
- **The quiet feature:** highlights older than N days resurface in the daily
  review slot on the shelf (Readwise's proven pattern: spaced review of your
  own marginalia). V2, opt-in.
- **Empty state:** "No highlights yet. Select a line while you read."

### 4.6 Author/publish (`/books/publish`, V2)

- **Job:** a teacher or exam-prep writer uploads a book and passes review.
- **Flow:** upload (EPUB/PDF) -> metadata -> AI disclosure (KDP-style, honest
  labels) -> human review queue -> publish. Reuse the contribution moderation
  screen already in `/admin/contributions`.
- **Copy rule:** every step states the constraint ("Reviewed before it goes
  live", "3 files a day" only if we actually enforce it).

---

## 5. The Gen Z loop (addiction, designed in the open)

### 5.1 The loop, mapped to screens

The Hook model (Trigger -> Action -> Variable reward -> Investment) is the
framework the research backs; the mapping below is our application of it, not a
quoted spec.

| Hook stage | What we build | Where |
|---|---|---|
| Trigger (external) | "Continue from page 42" notification, streak reminder with a grace day, a study partner's note on a chapter you both read | Shelf, OS notifications (opt-in), chapter threads |
| Trigger (internal) | Boredom between classes meets a shelf that opens in one tap, no login wall | `/books` continue row |
| Action | One tap to resume. One swipe per idea. One gesture from selection to highlight | Reader tap zones, feed cards, selection menu |
| Variable reward (honest) | The chapter's twist, who else highlighted this line, a streak milestone tick, a note you forgot you wrote resurfacing | Reader margin, notebook, streak strip |
| Investment | Highlights, notes, shelves, follows, flashcards made from chapters: the book becomes *yours*, and leaving costs your own work | Notebook, `/notes` bridge, flashcards |

### 5.2 Design for the open, not the sitting

The measured habit is frequency (10 opens/day on TikTok, ~9m42s sessions), not
marathon sittings. Consequences for the UI:

- **Resume is sacred.** The continue row is the first element on the shelf, the
  reader opens on the exact locator, and cold start to text is under 2 seconds
  (rule from `04` §7).
- **Chapter ends are the product's pulse.** Every chapter ends with a real
  stopping point and a visible next step. Cliffhanger is a craft device
  (evidence: Lu et al. 2025); a cliffhanger with a coin wall is a dark pattern
  (evidence: FTC 2022). We ship the first and refuse the second.
- **Notifications respect the system.** No delivery during OS focus/bedtime
  modes, one reminder a day maximum, easy off, and never a guilt line.
  (Apple Screen Time and Android Digital Wellbeing will judge us anyway, per
  §5.5.)

### 5.3 Variable rewards: the honest list and the refused list

**Allowed (something genuinely unpredictable happens):**

- Chapter endings that do not resolve (fiction) or that pose the next doubt
  (study books: "Why does this formula fail for n=1? Next page.").
- Margin shows how many readers highlighted the line, once it is real data.
- Streak milestone ticks (the diary already does the 5-day mark; same shape).
- Notes resurfacing days later ("You highlighted this on 3 Dec").

**Refused (manufactured):**

- Fake scarcity, fake counts, "12 people are reading this now" unless it is
  true. FTC report is the reference.
- Coins dropped as random rewards (that is a slot machine schedule; the
  dopamine RPE evidence, Schultz 1998, describes the mechanism, not a licence).
- Paywalled resolution of a cliffhanger. If a book is paid, the price sits on
  the button before the tap.
- Autoplay into the next chapter with no stop cue.

### 5.4 Streak, goal, celebration

- **Goal:** absurdly small by default (Fogg: ability is never the blocker).
  One page counts. The student raises the target, not us.
- **Streak with grace:** one missed day does not zero the count; the diary's
  copy standard applies ("Missed days are okay. Your pages are here when you
  want to return."). No pay-to-restore, ever.
- **Celebrate at completion, not at entry:** chapter-end is the one-shot
  celebration moment (GSAP, §6.5). No confetti on open.
- **Reward depth, not time:** the shelf reports chapters finished and notes
  written, not just minutes. Minutes-opened is a vanity number we do not show
  as an achievement.

### 5.5 The bright lines (with sources)

1. **No dark patterns:** cancellation path as visible as purchase path, no
   confirm-shaming, no forced continuity (FTC 2022; Deceptive Design catalog).
2. **Minors and UK users are regulated audiences:** UK Online Safety Act 2023
   is law and Ofcom's under-16 statement (8 Dec 2026) is moving fast. Book
   comments and shares to minors may fall in scope; legal review before social
   features ship, not after.
3. **Comprehension is protected, not exploited:** pagination default, no
   infinite scroll in chapters, AI answers cite and never replace the
   paragraph, summaries are labelled as summaries (Bai 2026 suggests summary
   tools interact with comprehension; the disclosure stays).
4. **Screen-time respect:** no autoplay, no sound without a gesture (the
   `/start` audio pattern: playback starts inside the tap, fade in, pause on
   visibilitychange), notifications capped.
5. **Honest metrics only:** no invented reader counts, no fake testimonials.
   The one existing exception in this repo (the site-user goal) does not
   extend to books.

### 5.6 Metrics we instrument (targets, not invented numbers)

| Metric | Why it exists | Decision it drives |
|---|---|---|
| Feed sessions that open a chapter | The funnel guard for §4.4 | Feed is cut or rebuilt if this stays low |
| Opens per active reader per day | The real habit number (frequency) | Whether resume/notification design works |
| D7 retention of new readers | Habit survival past week one | Onboarding and goal defaults |
| Chapters finished per reader per week | Depth, not time-spent vanity | Chapter length and ending design |
| Highlights + notes per active reader | Investment side of the loop | Whether the study chain is used |
| Resume success (open -> text on screen < 2s) | The cold-start promise | Performance budget for the reader |

Baselines come from the first 4 weeks of real data. No target is written here
because none has been measured yet, and inventing one would be the exact slop
`docs/anti-slop.md` forbids.

---

## 6. GSAP: where the motion budget goes

### 6.1 The reconciliation (read this before adding any animation)

Two rules collide head-on:

- The user wants **more GSAP**.
- `docs/anti-slop.md` rule 13 and `docs/design.md` Motion say: one orchestrated
  entrance per page, at the hero; no parallax, no typewriter, no scroll-jacking;
  motion answers a user action or it does not exist.

My resolution: **the reader is a product whose content is interaction.** Page
turns, selections, highlights, answers, swipes and completions are user
actions, not decoration. That is where GSAP grows: from "a few page entrances"
to a full interaction-motion layer, while scroll-driven decoration stays
banned. This also matches the two bounded exceptions already granted (the
article reading band's ScrollTrigger choreography, the course-pick burst): the
pattern is "rich motion inside the reading experience, quiet motion
everywhere else."

**Process note (from the blackstudy-ui skill):** the reading-band exception and
the light reading theme get written into `docs/design.md` first, as a section
next to "Reader skins (article band only)". If the file does not know about a
pattern, the screen is wrong, not the file.

### 6.2 Motion inventory (the actual GSAP work list)

Every entry: moment, what moves, technique, duration/ease, reduced-motion
fallback. Durations follow the repo's scale (micro 120-180ms, modals
180-220ms, navigation 200-250ms, entrances ~600ms).

| # | Moment | Animation | GSAP technique | Timing | Reduced motion |
|---|---|---|---|---|---|
| 1 | Page turn (paged) | Content column slides one viewport width, previous page edge fades | `gsap.to` on `x` of the column wrapper inside `overflow-hidden` | 220ms, `power2.out` | Instant swap, no tween |
| 2 | Scroll-mode progress | Mono % counts, chapter hairline fills | `ScrollTrigger` scrub on a rAF-driven proxy value | scrub, no lag beyond 0.2 | Direct `set()`, no smoothing |
| 3 | Text selection -> highlight | Underline sweeps across the selection | `scaleX` 0->1 on a `::after` bar, transform origin left | 180ms, `power1.out` | Instant color change |
| 4 | Note sheet open/close | Bottom sheet rises, page dims behind at low opacity | `y` + `opacity`, backdrop `opacity` only | 200ms, `power3.out` | Instant |
| 5 | AI answer reveal | Answer wipes up under clip-path, citation chips stagger in | `clip-path` inset + `stagger 0.05` | 520ms total, `power3.out` | Full text, no wipe |
| 6 | Feed card swipe | Card follows finger with slight rotation, release decides exit | `gsap.quickTo` on `x`/`rotation` (follow ~0.3s), then a one-shot exit tween | exit 260ms | Buttons replace swipe (`Next`, `Open book`) |
| 7 | Chapter complete | One-shot: lime rule draws under the title, streak ring ticks, optional two-note chime | `scaleX` rule + `stroke-dashoffset` ring + `sound-effects` queue | <=1s, one shot, never loops | Static "Chapter done" line, no chime |
| 8 | Streak/goal ring on shelf open | Ring sweeps to current value, number counts | dash-offset tween + proxy count (site-users counter pattern) | 600ms, `power2.out` | Values shown immediately |
| 9 | Continue bar on shelf open | Progress bar sweeps from 0 to the saved value | `scaleX` on an inner bar (transform only; `width` is a layout property and stays off-limits) | 500ms | Static bar |
| 10 | Dictionary/define lookup | Definition panel slides up, word gets a lime underline tick | `y`/`opacity`, underline `scaleX` | 180ms | Instant |
| 11 | Chapter open | Title + meta rise once (the page's single entrance) | `gsap.from` with `clearProps` | 600ms, `power3.out` | Nothing |
| 12 | Theme switch (paper/ink/sepia) | Crossfade of reading band colors | Tween CSS custom properties (color is not layout) | 240ms | Instant switch |
| 13 | Bookmark/save | Pill fills lime, icon ticks | `scale` 1 -> 1.12 -> 1 (back.out) | 240ms | Color change only |
| 14 | Search inside book | Result rows stagger, match highlight flashes once | `stagger 0.04`, opacity | 300ms | Static list |

Explicitly **not** on the list: scroll-jacked chapters, parallax covers,
typewriter chapter titles, hover-lift cards, looping ambient animation in the
reader. Those are banned by `docs/anti-slop.md` and stay banned.

### 6.3 Engineering rules for the reader motion layer

Grounded in how `article-gsap-layer.tsx` and `partner-quotes-section.tsx`
already work, including the bug they fixed (ScrollTrigger loops stalling when
offscreen):

1. **One layer component per surface:** `src/components/book/book-motion-layer.tsx`,
   client-only, mounted by the reader/shelf/feed pages, scoped to a root id
   (same shape as `ArticleMotionLayer({ rootId })`).
2. **`gsap.context` + `gsap.matchMedia`** around everything; the
   `(prefers-reduced-motion: no-preference)` query gates all tweens, so the
   reduced-motion path is the default code path, not an afterthought.
3. **Transform and opacity only.** No `width`, `height`, `top`, `left` on
   anything animated (the continue bar uses `scaleX`). Color tweens only for
   theme crossfades.
4. **Idle-sleep:** anything driven by continuous input (swipe tracking, ripple
   canvases) pauses via `IntersectionObserver` when offscreen and on
   `visibilitychange`. The partner-quotes fix (IntersectionObserver instead of
   a looping ScrollTrigger) is the template.
5. **Kill on unmount:** every tween and trigger inside the context; no leaked
   triggers between client navigations (the reader mounts/unmounts often).
6. **Budget:** the reader's interaction animations must not block paint on a
   mid-range Android. Target: no animation over 600ms, no more than 3
   simultaneous tweens per interaction, content readable at frame one of every
   animation (nothing fades in from 0 opacity over text you must read now).
7. **Lazy load:** the motion layer and any ScrollTrigger import load after the
   first page of text renders, never in the critical path (same rule as the
   three.js course burst: never on first paint).
8. **Plugin availability check before use:** GSAP's Club plugins (SplitText,
   CustomEase, MorphSVG) were made free under Webflow in 2025, but the installed
   `gsap@^3.15.1` package must be checked before relying on any of them. If a
   plugin is not in the package, hand-roll the effect (the subscription page's
   clip-path headline wipes show the house style).
9. **Sound:** only through the existing `sound-effects.ts` gesture-gated
   pattern; never autoplay; pause on `visibilitychange`.

### 6.4 Where GSAP stays out

- Shelf and detail pages: hover/focus are CSS, 150ms, color/border only.
- List rows, forms, dialogs (native `<dialog>` handles its own 180-220ms).
- Admin screens entirely (same rule as the site: same type, no marketing
  motion).
- Any animation that delays the first readable paragraph. Reading wins every
  tie.

### 6.5 The signature moment (one per phase, earned)

The article band got water ripples; the homepage got the course-pick burst.
The book feature earns **one** signature: **chapter complete.** The lime rule
draws under the finished chapter's title, the page's edge lifts a few pixels
and settles (transform only), the streak ring ticks if today's goal just
closed, and the two-note chime fires inside the gesture that finished the
chapter. One shot, no loop, gone in a second, gone entirely under reduced
motion. If we ever build a second signature, the first one gets demoted.

---

## 7. Design system conformance (the checklist before any build)

- **Palette:** ink/forest/card/line/paper/muted/lime only, 75/20/5 split, one
  accent (lime) per screen. The reading band's paper/ink/sepia themes are the
  bounded exception, recorded in `docs/design.md` beside the article skins,
  with the same AA check on any derived accent.
- **Type:** Source Serif 4 for book titles and chapter headings; IBM Plex Sans
  for UI and list titles; IBM Plex Mono for real data only (page numbers,
  %, subject codes, dates, file sizes). The reading band adds three chosen
  reading families, which are a reader setting, not a brand font swap.
- **Layout:** 1152px content max, 65ch text columns, hairline rows for lists,
  one card grid max per section, 300px sticky sidebar on detail pages, 20px
  mobile padding, 40px minimum touch targets (44px in the reader).
- **Copy:** `docs/copy.md` rules, noun-first, constraint stated, digits not
  words, Indian English, no banned words (gate in §10), no exclamation marks.
- **Accessibility:** keyboard pass on every new screen, focus visible, Escape
  closes sheets, tap zones labelled, contrast 4.5:1, tested at 390/768/1024/1440.
- **Components:** reuse first (`blackstudy-ui` component vocabulary). A new
  primitive must be used at least twice before it earns a file in
  `src/components/ui/`.

---

## 8. Phasing (what ships when, and what UI belongs to it)

The master sheet (`10-4w1h-master.md`) says MVP = library + reader + sync +
highlights; V1 = AI + MCP; V2 = publishing, audio, social, coins. One tension
in that plan is worth naming: `05-reel-addiction.md` argues the feed solves
the first-session problem, but the master sheet puts the feed in V2. My call:

| Phase | UI scope | Why this order |
|---|---|---|
| **MVP** | Shelf, detail, reader (typography, themes, paged/scroll, tap zones), sync, highlights + notes + notebook, save, continue row, honest empty states, public-domain seed shelf (rights rule in §9) | The reader loses users in the first chapter no matter how good the store is (`04` §4W1H). Nothing else matters until reading works |
| **V1** | AI panel (recap/explain/translate/ask with citations), MCP book resources + consent UI, reading goal + streak (reusing the diary streak module), **feed lite**: the continue row gains a "one idea" card slot fed by real highlights, not a swipe feed | The study loop and the agent surface are the differentiation; the swipe feed needs enough real content to not be empty on day one |
| **V1.5** | Full `/books/feed` swipe cards, chapter threads (reuse discussions), flashcards from chapters (MCP prompt) | Only after the funnel metric can be measured against a real catalog |
| **V2** | Publishing + review queue, audio/TTS (media overlays basis, `06`), read-together, coins/subscription if the numbers justify it, regional-language reading (Devanagari needs its own line-height ~1.75 and measure tuning; do not ship Hindi with Latin defaults) | Every one of these has a documented failure precedent to design against (Wattpad monetization, KDP AI flood, Scribd comics bet) |

**Explicit non-goals for MVP:** DRM (watermark + signed URLs first, per `07`
§7.3), comics/CBZ fixed-layout reader, audiobooks, public feed, payments.

---

## 9. Risks, honest gaps, open questions

**Risks I am designing against:**

1. **The feed becomes the product.** Guarded by the kill metric (§5.6) and the
   card cap (§4.4). Written commitment, not vibes.
2. **Comprehension loss from skim habits.** Pagination default, chapter depth
   rewarded over time-spent, AI labelled and subordinate to the paragraph.
3. **Monetization backlash (the 2.9-star road).** No ads in the reader, no
   artificial locks, cancel path visible. If coins ever ship, they are
   author-set and priced on the button.
4. **Regulation on social features for minors** (UK OSA, Ofcom under-16
   statement, 8 Dec 2026). Social ships behind legal review.
5. **D1 limits bite** (10 GB, 2 MB rows): chapter text extraction and FTS must
   be sized early; the R2-first call in §3.4 exists to keep this from becoming
   a rewrite.
6. **Piracy:** DRM does not stop it; price, access and convenience do (`03`).
   Watermark + signed URLs + entitlement checks, no more expensive theatre.
7. **No books on day one.** The UI is nothing without a shelf. Sourcing rule
   before anything else: public domain only for the seed (Project Gutenberg
   ~78k titles, Internet Archive public-domain set) plus contributor uploads
   with a rights checkbox and human review. The Anthropic $1.5B author
   settlement (`03`) is the price of skipping this step. Pirated PDFs are never
   seed content, regardless of how fast they would fill the shelf.

**Gaps I could not close in this session (web search was down, HTTP 402):**

- Reading-app retention benchmarks: none verified. The metrics table (§5.6)
  names what to measure, not what good looks like. First 4 weeks of real data
  sets the bar.
- Kobo, StoryGraph, Fable UI details: blocked or JS shells in the raw pass.
  Do not assert their features from memory.
- Duolingo streak-freeze mechanics: unverified; our grace day is our own
  design.
- India ebook market size: unverified company proxies only (`02` §India).

**Open questions for the next round:**

1. Does `/resources` become `References`, or does the external link shelf fold
   into `/books` detail pages as "Also useful"? (Nav rename is cheap; content
   merge is not.)
2. Reader fonts: which three? Candidates: Source Serif 4 (brand), a screen
   serif with tall x-height, and IBM Plex Sans for people who want sans. Pick
   by measuring reading speed on real chapter text, not by taste.
3. Feed card cap: start at 6? Measure fatigue by exits-per-session.
4. Notification channel on web: PWA web push only (no SMS, ₹0 budget rule
   from `AGENTS.md`), opt-in, one a day.
5. Does the highlight-to-notes bridge land in MVP or V1? It is the study moat,
   but it touches `/notes` and diary export, which are owned surfaces.

---

## 10. Anti-slop self-check (applied to this document)

Run before calling this plan done:

1. The banned-word rg gate from `docs/anti-slop.md` run against this file.
   Result after my pass: **0 hits** (the command itself lives in that file, so
   this line does not quote it and flag itself).
2. No invented numbers: every figure above is attributed to a source in
   `99-sources.md`, or explicitly marked as unmeasured/estimate.
3. No emoji, no exclamation marks, no rule-of-three slogans, sentence-case
   headings.
4. Every screen has one job, one primary action, one accent.
5. Motion: one signature moment, everything else user-triggered, all of it
   behind `prefers-reduced-motion`.
6. The plan names its own refusals (§2.3, §5.3, §5.5, §8 non-goals). A plan
   that refuses nothing is marketing.

---

## Sources (the load-bearing ones for this plan)

- Research index and full list: `Ebook/00-INDEX.md`, `Ebook/99-sources.md` (338 URLs).
- UI/UX evidence: `Ebook/04-ui-ux-expectations.md`, `Ebook/_raw-ui-ux-addiction.md`.
- Addiction and short-form: `Ebook/05-reel-addiction.md`, plus Ebster et al. 2026
  (doi:10.1007/s00787-026-03083-7), Lu et al. 2025 (doi:10.1177/00936502231166091),
  Schultz 1998 (doi:10.1152/jn.1998.80.1.1), DataReportal Digital 2026.
- Competitors and losses: `Ebook/02-competitors.md`, `Ebook/03-hacks-and-losses.md`.
- Formats, engines, schema: `Ebook/06-tech-stack.md`, `Ebook/07-data-schema.md`.
- AI and MCP: `Ebook/08-ai-ebook.md`, `Ebook/09-mcp-in-ebook.md`.
- Dark patterns and regulation: FTC "Bringing Dark Patterns to Light" (2022),
  UK Online Safety Act 2023, Ofcom under-16 statement (8 Dec 2026).
- House rules: `docs/design.md`, `docs/copy.md`, `docs/anti-slop.md`,
  `skills/blackstudy-ui/SKILL.md`, `skills/no-ai-slop/SKILL.md`.

---

*Plan authored by MiMo, 2026-12-09, timebox `blackstudy-ebook-uiux-plan`.
If you build from this, keep the byline and the refusals.*
