# Ebook UI/UX & Addiction Mechanics — Raw Research Findings

_Compiled by a research subagent, 2026-12-09. This is a raw evidence dump for the parent agent, not a polished spec._

## How this was gathered (and its limits)

- The `websearch` tool was unavailable in this session (HTTP 402), and DuckDuckGo/Mojeek/Startpage/Brave/Ecosia all blocked automated fetches. Bing returned unusable, irrelevant results.
- Sources were therefore located through: **Europe PMC / PubMed E-utilities** (medical & psychology papers with real PMIDs/DOIs), **Crossref** (all academic works, returns DOIs), the **Wikipedia API** (to discover official URLs cited in articles), **site sitemaps** (NN/g), and **direct fetches of official product pages / app-store listings** (Apple, Google Play, FTC, Ofcom, Readwise, Substack, Pocket FM, Fable, Kobo Help).
- Every URL below was either successfully fetched in this session, returned by one of those APIs, or listed on a fetched page. Nothing is invented. Where I could not read the page content, confidence is marked down.

## Confidence scale

- **High** — primary source fetched and read in this session (official docs, abstract, or full page), or a direct product fact from the vendor's own listing.
- **Medium** — the URL is real (found via an academic index, Wikipedia citation, or sitemap) but I did not read the content in this session; claim relies on title/secondary context.
- **Low** — practitioner heuristic or secondhand claim not directly evidenced by an available source.

---

# 1. Reading app UI/UX best practices

## 1.1 Typography: font, measure, line height, size

- **Line length (measure) target: 45–90 characters per line, including spaces** (roughly 2–3 alphabets). Shorter lines are more comfortable because the eye travels less from the end of one line to the start of the next; long lines make vertical tracking harder.
  - Source: Butterick's Practical Typography, "Line length"
  - URL: https://practicaltypography.com/line-length.html
  - Confidence: High

- **The commonly cited 45–75 character range is a typographic convention, not a hard law.** Peer-reviewed screen-reading research has directly manipulated line length and measured reading speed/effectiveness (Dyson & Haselgrove, 2001), so the exact optimum is context- and method-dependent.
  - Source: Dyson & Haselgrove, "The influence of reading speed and line length on the effectiveness of reading from screen", _International Journal of Human-Computer Studies_ (2001)
  - URL: https://doi.org/10.1006/ijhc.2001.0458
  - Confidence: Medium (paper located via Crossref; exact optimum not re-read this session)

- **Line spacing matters as much as measure and is set on the same principles page.** Practical Typography's companion page covers line spacing (linked from the verified line-length page).
  - Source: Butterick's Practical Typography, "Line spacing"
  - URL: https://practicaltypography.com/line-spacing.html
  - Confidence: Medium-High (URL appears as a link on the fetched page)

- **There is no single best font for all readers.** In a 352-participant study across 16 fonts, readers were 35% faster in their best font than their worst; Garamond had the best average speed, but Franklin Gothic was fastest for the most people. Crucially, readers were 14% faster in their fastest font than in their most-preferred font — people cannot reliably choose the best font for themselves.
  - Source: Nielsen Norman Group, "Best Font for Online Reading: No Single Answer" (summarizing Wallace et al., 2022, ACM TOCHI)
  - URL: https://www.nngroup.com/articles/best-font-for-online-reading/
  - Confidence: High

- **Reading speed declines with age even in middle age: about 1.5 WPM per year in that study.** A 20-year age difference corresponded to ~11% more time to read the same text, which argues for generous default size and per-user scaling.
  - Source: Nielsen Norman Group, "Best Font for Online Reading"
  - URL: https://www.nngroup.com/articles/best-font-for-online-reading/
  - Confidence: High

- **Serifs vs sans: the evidence does not support a strong legibility difference.** Arditi & Cho varied only serif size in lowercase fonts and found no difference in legibility between typefaces differing only in the presence or absence of serifs; RSVP and continuous reading speeds showed no serif effect.
  - Source: Arditi & Cho, "Serifs and font legibility", _Vision Research_ (2005)
  - URL: https://doi.org/10.1016/j.visres.2005.06.013
  - Confidence: High

- **NN/g's own guidance on serif vs sans for HD screens exists as a dedicated article** (it argues serif type is fine on today's high-resolution monitors).
  - Source: Nielsen Norman Group, "Serif vs. Sans-Serif Fonts for HD Screens"
  - URL: https://www.nngroup.com/articles/serif-vs-sans-serif-fonts-hd-screens/
  - Confidence: Medium (URL verified from sitemap; content not re-read)

- **A 2026 peer-reviewed study re-examined serif vs sans-serif effects on screen vs paper comprehension**, suggesting this remains an active question rather than settled.
  - Source: "Just the font types? Effects of serif vs. sans-serif font types on text comprehension in screen vs. paper reading", _Behaviour & Information Technology_ (2026)
  - URL: https://doi.org/10.1080/0144929x.2026.2678378
  - Confidence: Medium

- **There is a whole scholarly monograph on serif/sans legibility** (SpringerBriefs in Education), useful if the parent agent needs the long version.
  - Source: _The Legibility of Serif and Sans Serif Typefaces_
  - URL: https://doi.org/10.1007/978-3-030-90984-0
  - Confidence: Medium

- **Font size: the "fluent reading" range is x-height 0.2°–2° of visual angle.** At a standard 40 cm reading distance that equals roughly 1.4 mm–14 mm x-height; typical publication sizes cluster inside that range.
  - Source: Legge & Bigelow, "Does print size matter for reading? A review of findings from vision science and typography", _Journal of Vision_ (2011)
  - URL: https://doi.org/10.1167/11.5.8
  - Confidence: High

- **Users must be able to change font size, and sites/apps should use relative sizes.** NN/g's classic guidance: don't use absolute font sizes; make defaults reasonably large; provide separate "bigger"/"smaller" controls rather than a six-step menu.
  - Source: Nielsen Norman Group, "Let Users Control Font Size"
  - URL: https://www.nngroup.com/articles/let-users-control-font-size/
  - Confidence: High

- **Apple Books exposes "Larger Text" as a declared accessibility feature**, and allows adjusting line height and letter spacing.
  - Source: Apple Books, App Store listing
  - URL: https://apps.apple.com/us/app/apple-books/id364709193
  - Confidence: High

- **Kindle's reader exposes text size, font, margins, alignment, orientation, brightness and background color from an "Aa" menu.** It is a useful baseline for what users expect from an ebook reader.
  - Source: Amazon Kindle app, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.amazon.kindle
  - Confidence: High

- **Legibility, readability and comprehension are three separate layers.** Legibility = can users see/recognize characters (typography); readability = word/sentence complexity; comprehension = can users understand and act. Test them separately.
  - Source: Nielsen Norman Group, "Legibility, Readability, and Comprehension"
  - URL: https://www.nngroup.com/articles/legibility-readability-comprehension/
  - Confidence: High

## 1.2 Pagination vs scrolling

- **Infinite scrolling suits browsing and time-killing, not goal-directed reading.** It removes pagination friction but breaks the scrollbar's length cue, makes backtracking hard, and can cause paralysis/inaction; pagination gives a sense of completion and user control.
  - Source: Nielsen Norman Group, "Infinite Scrolling Is Not for Every Website"
  - URL: https://www.nngroup.com/articles/infinite-scrolling/
  - Confidence: High

- **In a long-form reading study, users disliked the Kindle's lack of "true pagination" and preferred the iPad's indicator of how much of the chapter was left.** This links page structure to perceived progress, not just aesthetics.
  - Source: Nielsen Norman Group, "iPad and Kindle Reading Speeds"
  - URL: https://www.nngroup.com/articles/ipad-and-kindle-reading-speeds/
  - Confidence: High

- **Both major readers ship both modes: Apple Books allows vertical scrolling instead of page flipping**, while Kindle lets you choose left-to-right page turns or continuous scroll.
  - Source: Apple Books App Store listing; Amazon Kindle Play listing
  - URL: https://apps.apple.com/us/app/apple-books/id364709193 ; https://play.google.com/store/apps/details?id=com.amazon.kindle
  - Confidence: High

- **NN/g has a dedicated article on alternatives to pagination on listing pages**, useful if the app's library screen needs it.
  - Source: Nielsen Norman Group, "Alternatives to Pagination on Listing Pages"
  - URL: https://www.nngroup.com/articles/alternatives-pagination-listing-pages/
  - Confidence: Medium (URL from sitemap)

- **Academic HCI has compared paging vs scrolling for reading on phones.** Eye-movement studies of paging, scrolling, leading and RSVP on mobile phones exist, which is the right citation base if you need a claim beyond NN/g.
  - Source: "Eye movement study of reading text on a mobile phone using paging, scrolling, leading, and RSVP" (MobileHCI/MUM 2007 proceedings)
  - URL: https://doi.org/10.1145/1329469.1329493
  - Confidence: Medium

- **A second phone-reading study compared scrolling vs paging for electronic manuals**, relevant because manuals are a "goal-directed" reading task.
  - Source: "Reading text on a smart phone: Scrolling vs. paging: Toward designing effective electronic manuals", i-USEr 2011
  - URL: https://doi.org/10.1109/iuser.2011.6150537
  - Confidence: Medium

- **Survey methodology also has paging-vs-scrolling evidence (a different task type, but a controlled comparison).**
  - Source: "Web Survey Design: Paging versus Scrolling", _Public Opinion Quarterly_
  - URL: https://doi.org/10.1093/poq/nfl028
  - Confidence: Medium

- **Practical synthesis for the product:** default to pagination for long-form reading (with chapter progress), offer scroll as an option (both Apple and Amazon do), and never use infinite scroll for a chapter the user is trying to finish.
  - Confidence: Low-Medium (this is my synthesis of the sources above, not a single source's conclusion)

## 1.3 Tap zones and touch targets

- **Minimum touch target: 1 cm × 1 cm (0.4 in × 0.4 in)**, based on Parhi, Karlson & Bederson's target-size study; the average fingertip is 1.6–2 cm wide and the thumb impact area ~2.5 cm.
  - Source: Nielsen Norman Group, "Touch Targets on Touchscreens"
  - URL: https://www.nngroup.com/articles/touch-target-size/
  - Confidence: High

- **Spacing matters as much as size.** Crowded targets cause slips; targets must first be big enough, then spaced well enough.
  - Source: Nielsen Norman Group, "Touch Targets on Touchscreens"
  - URL: https://www.nngroup.com/articles/touch-target-size/
  - Confidence: High

- **"View–tap asymmetry": an element can be large enough to see but too small to tap.** This is the classic failure mode of tiny carousel dots and inline icons in reading UIs.
  - Source: Nielsen Norman Group, "Touch Targets on Touchscreens"
  - URL: https://www.nngroup.com/articles/touch-target-size/
  - Confidence: High

- **Design implication for page-turn tap zones:** left/right edge zones should be full-height, generously wide, and must not overlap highlight/dictionary/long-press targets in the text column. The 1 cm minimum is the floor, not the target.
  - Confidence: Low-Medium (derived from the NN/g touch-target evidence; no single source specifies ebook tap-zone geometry)

## 1.4 Progress indicators

- **Immediate feedback is mandatory; use a looped indicator for 2–10 s waits and a percent-done indicator for waits of 10 s or more.** Users were willing to wait about three times longer when a moving progress bar was shown (Nah, 2004 study referenced by NN/g).
  - Source: Nielsen Norman Group, "Progress Indicators Make a Slow System Less Insufferable"
  - URL: https://www.nngroup.com/articles/progress-indicators/
  - Confidence: High

- **Kindle shows percentage read, real page numbers (most top titles), and time left in the chapter/book based on the user's actual reading speed.** This is the current bar for in-book progress.
  - Source: Amazon Kindle app, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.amazon.kindle
  - Confidence: High

- **Apple Books Reading Goals uses a progress ring plus streaks and yearly counts**, i.e., progress at the session, streak and annual levels.
  - Source: Apple Books product page
  - URL: https://www.apple.com/apple-books/
  - Confidence: High

## 1.5 Night mode / dark mode

- **Light mode generally wins for visual performance in normal vision; dark mode is genuinely better for some low-vision users (e.g., cloudy ocular media/cataract).** NN/g recommends allowing the toggle, especially for long-form reading apps, while not switching to dark mode by default for a general audience.
  - Source: Nielsen Norman Group, "Dark Mode vs. Light Mode: Which Is Better?"
  - URL: https://www.nngroup.com/articles/dark-mode/
  - Confidence: High

- **Contrast polarity interacts with age and ambient light.** Eye-tracking showed higher cognitive load with light-on-dark for older adults in a bright environment and younger adults in a dim one; younger users preferred dark mode for aesthetic reasons while older users prioritized reduced fatigue.
  - Source: Sethi & Ziat, "Dark mode vogue: Do light-on-dark displays have measurable benefits to users?", _Ergonomics_ (2023)
  - URL: https://doi.org/10.1080/00140139.2022.2160879
  - Confidence: High (abstract fetched)

- **Apple Books has an Auto-Night Theme plus brightness control**, and declares "Dark Interface" as an accessibility feature.
  - Source: Apple Books App Store listing
  - URL: https://apps.apple.com/us/app/apple-books/id364709193
  - Confidence: High

- **Kindle offers adjustable brightness and background colors (sepia, dark, etc.)** rather than a single night switch.
  - Source: Amazon Kindle app, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.amazon.kindle
  - Confidence: High

## 1.6 Font size and accessibility

- **Relative font sizes, large defaults, high contrast and a plain background are the core readability guidelines.** Smaller text particularly hurts older and low-vision users.
  - Source: Nielsen Norman Group, "Let Users Control Font Size"
  - URL: https://www.nngroup.com/articles/let-users-control-font-size/
  - Confidence: High

- **Apple Books declares VoiceOver, Voice Control, Larger Text, Dark Interface, Differentiate Without Color Alone, Sufficient Contrast and Reduced Motion support.** Accessibility claims in the store listing are a good checklist for what a competitor must match.
  - Source: Apple Books App Store listing
  - URL: https://apps.apple.com/us/app/apple-books/id364709193
  - Confidence: High

- **Google Play Books lets users customize font, text size, brightness and more**, and offers kids' reading tools such as word definitions and read-aloud.
  - Source: Google Play Books & Audiobooks, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.google.android.apps.books
  - Confidence: High

## 1.7 Text-to-speech (TTS) integration

- **TTS/read-aloud tools produce a small-to-moderate comprehension benefit for students with reading difficulties: average weighted effect size g = 0.35 (95% CI .14–.56).** This is the strongest TTS-specific evidence I found; it supports TTS as an accessibility and struggling-reader feature, not a blanket replacement for reading.
  - Source: Wood, Moxley, Tighe & Wagner, "Does Use of Text-to-Speech and Related Read-Aloud Tools Improve Reading Comprehension for Students With Reading Disabilities? A Meta-Analysis", _Journal of Learning Disabilities_ (2018)
  - URL: https://doi.org/10.1177/0022219416688170
  - Confidence: High (abstract fetched)

- **Google Play Books implements read-aloud for kids and voice-controlled audiobooks via Google Assistant**, showing that TTS and audiobook are treated as separate layers in a mainstream reader.
  - Source: Google Play Books & Audiobooks, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.google.android.apps.books
  - Confidence: High

- **Apple Books integrates audiobooks as a first-class tab with CarPlay and Apple Watch support**, which is the audiobook side of the audio+text strategy (not synthetic TTS).
  - Source: Apple Books product page
  - URL: https://www.apple.com/apple-books/
  - Confidence: High

- **Pocket FM demonstrates the demand for audio-first serial fiction**: its homepage shows individual audio dramas with 1.4B, 1.3B and hundreds of millions of plays.
  - Source: Pocket FM homepage
  - URL: https://www.pocketfm.com/
  - Confidence: High

## 1.8 Dictionary lookup

- **Kindle's in-book lookup stack is the benchmark: built-in dictionary, X-Ray (people/places/series data), Wikipedia lookup, instant translation, and in-book search**, invoked by long-pressing a word.
  - Source: Amazon Kindle app, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.amazon.kindle
  - Confidence: High

- **Google Play Books offers word definitions for kids' reading practice (English-only)**, an example of scoping dictionary support to the audience that needs it.
  - Source: Google Play Books & Audiobooks, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.google.android.apps.books
  - Confidence: High

- **Gap:** I could not verify Apple Books' dictionary/X-Ray equivalents in this session (its listing focuses on themes and accessibility). Treat that as unknown, not absent.
  - Confidence: Low (gap, not a finding)

## 1.9 Highlights and notes

- **Kindle supports bookmarks, highlights, notes, and a "My Notebook" view that gathers all notes in one place.** Highlights and notes also sync across devices.
  - Source: Amazon Kindle app, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.amazon.kindle
  - Confidence: High

- **Readwise is the canonical external "highlights layer": it imports highlights from Kindle, Apple Books, Instapaper and more, resurfaces them via a daily review email, and applies spaced repetition.** It also now sells its own reading app (Readwise Books) and offers an AI "Ghostreader" that answers questions from your highlights with citations back to them.
  - Source: Readwise homepage
  - URL: https://readwise.io/
  - Confidence: High

- **Readwise's Kindle and Apple Books import documentation are public**, useful if you want to support export/import interop.
  - Source: Readwise docs
  - URL: https://docs.readwise.io/readwise/docs/importing-highlights/kindle ; https://docs.readwise.io/readwise/docs/importing-highlights/apple-books
  - Confidence: Medium-High (URLs linked from the fetched homepage)

- **Inline comments are a first-class social feature on Wattpad**, and a large-scale study of Wattpad found intensive margin commentary across 13 languages, with social-bonding interaction prevailing in teen fiction and social-cognitive interaction in classics.
  - Source: Pianzola, Rebora & Lauer, "Wattpad as a resource for literary studies…", _PLoS One_ (2020); Wattpad Play listing
  - URL: https://doi.org/10.1371/journal.pone.0226708 ; https://play.google.com/store/apps/details?id=wp.wattpad
  - Confidence: High (abstract fetched)

- **Amazon "Popular Highlights" specifics could not be verified in this session.** The general highlight/note functionality is verified via the Kindle listing above; the community "Popular Highlights" help page was not retrievable (Amazon blocked fetches). Don't assert details about it without a fresh check.
  - Confidence: Low (gap)

## 1.10 Sync across devices (Whispersync etc.)

- **Kindle syncs reading position plus bookmarks, highlights and notes across devices**, so you can resume on another device.
  - Source: Amazon Kindle app, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.amazon.kindle
  - Confidence: High

- **Amazon brands this cross-device sync "Whispersync," and the official help page exists at the URL below.** It could not be fetched in this session (Amazon returned 503/403), so the URL is real but its content was not re-read.
  - Source: Amazon Customer Service, Kindle sync help (cited on Wikipedia's Amazon Kindle article)
  - URL: https://www.amazon.com/gp/help/customer/display.html?nodeId=200505470
  - Confidence: Medium (URL real; content unverified)

- **Apple Books syncs progress and libraries through iCloud**, and supports offline downloads.
  - Source: Apple Books product page
  - URL: https://www.apple.com/apple-books/
  - Confidence: High

- **Wattpad syncs your account so you can continue reading or writing on computer, phone or tablet.**
  - Source: Wattpad Play listing
  - URL: https://play.google.com/store/apps/details?id=wp.wattpad
  - Confidence: High

---

# 2. User expectations 2025–2026

## 2.1 The macro context

- **As of October 2025 there were 6.04 billion internet users (73.2% of the world) and 5.66 billion social media user identities (68.7%).** Social media users are now a "supermajority." Any reading product competes for attention in this context.
  - Source: DataReportal, _Digital 2026 Global Overview Report_ (Kepios analysis of ITU/GSMA/platform data)
  - URL: https://datareportal.com/reports/digital-2026-global-overview-report
  - Confidence: High

## 2.2 Fast load and feedback

- **Immediate feedback for every action; spinners only after ~1 s; percent-done after ~10 s.** Users abandon silently when nothing happens.
  - Source: Nielsen Norman Group, "Progress Indicators…"
  - URL: https://www.nngroup.com/articles/progress-indicators/
  - Confidence: High

- **Offline reading is table stakes, not a differentiator:** Apple Books (download for offline), Google Play Books (download to read offline), Kindle ("read anytime, anywhere"), and Wattpad ("Download to read offline") all advertise it.
  - Source: Apple Books product page; Google Play Books listing; Kindle listing; Wattpad listing
  - URL: https://www.apple.com/apple-books/ ; https://play.google.com/store/apps/details?id=com.google.android.apps.books ; https://play.google.com/store/apps/details?id=com.amazon.kindle ; https://play.google.com/store/apps/details?id=wp.wattpad
  - Confidence: High

## 2.3 Dark mode

- **Users now expect dark mode as an option, but the evidence does not support making it the default for reading.** Offer it, especially for night reading, and follow the OS setting if possible.
  - Source: Nielsen Norman Group, "Dark Mode vs. Light Mode"
  - URL: https://www.nngroup.com/articles/dark-mode/
  - Confidence: High

## 2.4 Audio + text together

- **Audiobooks are expected inside the reading app**: Apple Books has an audiobooks tab, Google Play Books bundles audiobooks and "hands-free" voice control, and Pocket FM is entirely audio-first serial fiction.
  - Source: Apple Books product page; Google Play Books listing; Pocket FM homepage
  - URL: https://www.apple.com/apple-books/ ; https://play.google.com/store/apps/details?id=com.google.android.apps.books ; https://www.pocketfm.com/
  - Confidence: High

- **TTS is complementary to audiobooks, not equivalent**: the TTS meta-analysis (g = .35) is about comprehension support for struggling readers, while audiobooks are about entertainment/narration quality.
  - Source: Wood et al. (2018)
  - URL: https://doi.org/10.1177/0022219416688170
  - Confidence: High (for the effect size); Medium (for my synthesis)

## 2.5 Personalization

- **Apple Books markets a "For You" collection and a Weekly Top 5 based on what's in your library**; Kindle markets algorithmic discovery across seven million titles. Personalized home surfaces are the norm.
  - Source: Apple Books product page; Kindle Play listing
  - URL: https://www.apple.com/apple-books/ ; https://play.google.com/store/apps/details?id=com.amazon.kindle
  - Confidence: High

- **More than half of the world's population now uses social media monthly**, so recommendation-by-people (not just by algorithm) is expected: Goodreads, StoryGraph, Fable and Wattpad all center it.
  - Source: DataReportal Digital 2026; Goodreads; StoryGraph; Fable; Wattpad
  - URL: https://datareportal.com/reports/digital-2026-global-overview-report ; https://www.goodreads.com/ ; https://www.thestorygraph.com/ ; https://fable.co/ ; https://play.google.com/store/apps/details?id=wp.wattpad
  - Confidence: High (DataReportal); Medium (the product-level claims)

## 2.6 Social reading and book clubs

- **Goodreads remains the reference social-reading network** (reviews, shelves, groups). Official site:
  - Source: Goodreads (official links via Wikipedia)
  - URL: https://www.goodreads.com/
  - Confidence: Medium-High (URL real; I did not fetch the site)

- **StoryGraph positions itself as a Goodreads alternative** with a data/mood-driven approach; the official site responded but blocked automated fetch (403).
  - Source: The StoryGraph official site; New Statesman coverage "The better Goodreads is possible…"
  - URL: https://www.thestorygraph.com/ ; https://www.newstatesman.com/science-tech/social-media/2020/08/better-goodreads-possible-bad-for-books-storygraph-amazon
  - Confidence: Medium (official URL real; content blocked; the New Statesman URL comes from Wikipedia's Goodreads citations)

- **Fable is a social-reading/book-club app, now owned by Scribd**, and its site is live at fable.co (I fetched its HTML shell: "Fable | Stories for everyone").
  - Source: Fable official site; Wikipedia (Fable disambiguation & Scribd articles)
  - URL: https://fable.co/ ; https://en.wikipedia.org/wiki/Fable_(disambiguation) ; https://en.wikipedia.org/wiki/Scribd
  - Confidence: Medium-High (domain verified; ownership from Wikipedia)

- **Wattpad turns reading into a social act**: comment inline, vote on chapters, "read together," share libraries, follow writers. Its Play rating is 2.9 despite 100M+ downloads, which is itself a signal that monetization/ad friction can sour a beloved community.
  - Source: Wattpad Play listing
  - URL: https://play.google.com/store/apps/details?id=wp.wattpad
  - Confidence: High

## 2.7 Streaks

- **Apple Books makes streaks explicit: Reading Goals tracks daily reading, streak records and books read this year, with reminders and coaching.** For a reading product, a streak is already an expected feature in the premium tier of the market.
  - Source: Apple Books product page & App Store listing
  - URL: https://www.apple.com/apple-books/ ; https://apps.apple.com/us/app/apple-books/id364709193
  - Confidence: High

- **Note on Duolingo:** I could not verify Duolingo's streak mechanics from a primary source in this session (their support search returned nothing usable). Do not cite "streak freeze" specifics without checking. The general gamification literature (e.g., a 2026 JMIR meta-analysis of gamified interventions for child/adolescent mental health, doi 10.2196/106933) is a safer base for "gamification can help engagement" claims.
  - Source: Baschab, Möhler & Hussong, JMIR 2026 (found via Europe PMC)
  - URL: https://doi.org/10.2196/106933
  - Confidence: Medium

## 2.8 AI summaries / chat with the book

- **Readwise's "Ghostreader" answers questions from your highlights and shows the highlights each answer came from**; Readwise also exposes an MCP server so AI tools can query your library.
  - Source: Readwise homepage
  - URL: https://readwise.io/
  - Confidence: High

- **Google Play Books ships "book insights" (recaps and insights from your page) for select English titles**, an example of AI-adjacent summary features inside a mainstream reader.
  - Source: Google Play Books & Audiobooks, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.google.android.apps.books
  - Confidence: High

- **There is early research on generative-AI summarization tools and deep reading comprehension** (a 2026 Frontiers in Psychology study on Chinese university students, focused on elaborative processing and reading motivation). Read it before building AI summaries: it suggests summary tools can interact with (not simply improve) comprehension.
  - Source: Bai, "Generative AI summarization tools and deep reading comprehension…", _Frontiers in Psychology_ (2026)
  - URL: https://europepmc.org/articles/PMC13719582
  - Confidence: Medium (record found; abstract not fully read)

---

# 3. Short-form addiction mechanics (what is actually evidenced)

## 3.1 Reward psychology

- **Dopamine neurons encode reward prediction error (RPE)** — the difference between expected and received reward, not "pleasure" itself. This is the mechanism people loosely call the "dopamine loop."
  - Source: Schultz, "Predictive reward signal of dopamine neurons", _Journal of Neurophysiology_ (1998)
  - URL: https://doi.org/10.1152/jn.1998.80.1.1
  - Confidence: High (classic paper; PMID 9658025)

- **Midbrain dopamine neurons carry a quantitative RPE signal**, later confirmed in awake primates.
  - Source: Bayer & Glimcher, "Midbrain dopamine neurons encode a quantitative reward prediction error signal", _Neuron_ (2005)
  - URL: https://doi.org/10.1016/j.neuron.2005.05.020
  - Confidence: High

- **Unpredictable rewards produce stronger learning than predictable ones**, which is why variable reward schedules are effective (and why slot machines work). This principle is directly named in the Hook Model as "variable reward."
  - Source: Nir Eyal, _Hooked_ (official page)
  - URL: https://www.nirandfar.com/hooked/
  - Confidence: High (for the model as a framework); Medium (for mapping it to specific app features)

- **The Hook Model: trigger → action → variable reward → investment.** Eyal's four-step loop is the standard product-design vocabulary for habit formation.
  - Source: Nir Eyal, _Hooked_
  - URL: https://www.nirandfar.com/hooked/
  - Confidence: High (framework exists and is described on the page); Medium (empirical status)

- **The Hook Model explainer ("How to Manufacture Desire") is the canonical article version.**
  - Source: Nir Eyal
  - URL: https://www.nirandfar.com/how-to-manufacture-desire/
  - Confidence: Medium-High (linked from the fetched Hooked page)

- **Fogg Behavior Model: B = MAP** — a behavior happens when Motivation, Ability and a Prompt converge at the same moment. This is the cleanest framework for retention design that isn't explicitly manipulative: reduce friction (raise ability), add a prompt, don't just "motivate harder."
  - Source: BJ Fogg, Behavior Design Lab, Stanford
  - URL: https://behaviormodel.org/
  - Confidence: High (official page fetched)

- **A philosophical/policy analysis argues social media is structured as "addictive motivational scaffolds"** — environments engineered to shape what users are motivated to do next.
  - Source: Manuali, "Addictive Motivational Scaffolds and the Structure of Social Media", _Synthese_ (2025)
  - URL: https://doi.org/10.1007/s11229-025-05312-z
  - Confidence: Medium-High (title/record verified; abstract not fully read)

- **A 2026 process model of problematic short-form video use proposes a Reinforcement–Narrowing–Shift framework**, i.e., reinforcement loops that narrow interests and shift attention over time. Useful theoretical language for both the opportunity and the risk.
  - Source: Ge et al., "Toward a recursive process model of problematic short-form video use…", _Frontiers in Psychology_ (2026)
  - URL: https://doi.org/10.3389/fpsyg.2026.1871950
  - Confidence: Medium-High

## 3.2 Short-form video evidence

- **A systematic review of 42 studies (N = 46,912, mean age 16.8) found heavy unstructured short-form video use consistently associated with: small-to-moderate increases in inattention and impulsivity; moderate reductions in working-memory span and self-regulation; moderate elevations in anxiety, depression and stress; and a moderate-to-large surge in addiction symptoms.** Most studies were cross-sectional (88%), so causality is not established.
  - Source: Ebster, Lauerer, Nagel & Schmidt, "Taming the endless scroll? Short-form videos, digital routines and neurocognitive outcomes in youth: a systematic literature review", _European Child & Adolescent Psychiatry_ (2026)
  - URL: https://doi.org/10.1007/s00787-026-03083-7
  - Confidence: High (abstract fetched)

- **The same review reports neurobiological correlates in two imaging studies**: grey-matter volume differences in orbitofrontal cortex and cerebellum, altered resting-state synchrony, and reduced P300 amplitudes. Protective factors included supportive environments, digital routines and digital literacy.
  - Source: Ebster et al. (2026)
  - URL: https://doi.org/10.1007/s00787-026-03083-7
  - Confidence: High (as reported); Medium (imaging evidence is preliminary per the authors)

- **"TikTok brain" is now taken seriously enough to be formalized in models of short-form-video addiction → burnout**, via emotional enhancement and perceived attention decline in an I-PACE framework.
  - Source: Chen et al., _Frontiers in Psychology_ (2026)
  - URL: https://doi.org/10.3389/fpsyg.2026.1910124
  - Confidence: Medium-High

- **Researchers have operationalized "brain rot" content on TikTok** through linguistic, structural and behavioral indicators of low-cognitive-value media.
  - Source: Tunca et al., "Operationalizing brain rot on TikTok…", _Journal of Behavioral Addictions_ (2026)
  - URL: https://doi.org/10.1556/2006.2025.00241
  - Confidence: Medium-High

- **A decade of TikTok research (2016–2025) has been reviewed for mental health, cognition, sleep and social outcomes**; cite this as the overview rather than any single study.
  - Source: Haque, "TikTok and young adults: A decade of research…", _Acta Psychologica_ (2026)
  - URL: https://doi.org/10.1016/j.actpsy.2026.106216
  - Confidence: Medium

- **TikTok addiction shows meaningful prevalence and is associated with anxiety, depression and ADHD symptoms** in a Saudi adult sample (BMC Psychology, 2026). Prevalence numbers vary by instrument, so don't quote a single global figure.
  - Source: Alotaibi et al., BMC Psychology (2026)
  - URL: https://doi.org/10.1186/s40359-026-05498-y
  - Confidence: Medium

- **Self-determination-theory research on short-form video addiction** links problematic use to frustrated psychological needs and intrinsic motivation profiles.
  - Source: Huang, Wu & Zhang, _Psychological Reports_ (2026)
  - URL: https://doi.org/10.1177/00332941261499658
  - Confidence: Medium

- **Short-form video addiction has also been linked to academic burnout in adolescents**, mediated by emotional state and moderated by grade level.
  - Source: Wang et al., _Frontiers in Psychology_ (2026)
  - URL: https://doi.org/10.3389/fpsyg.2026.1864012
  - Confidence: Medium

## 3.3 Time and session data (the "retention mechanics" numbers)

- **The typical TikTok user spent 1 hour 37 minutes per day on the Android app in August 2025, opened it 10 times per day, and each session averaged 9 minutes 42 seconds.** YouTube sessions averaged 14 min 29 s; adding video platforms pushes daily consumption past 2.5 hours (18 h 36 min/week).
  - Source: DataReportal, _Digital 2026 Global Overview Report_ (Similarweb App Intelligence data)
  - URL: https://datareportal.com/reports/digital-2026-global-overview-report
  - Confidence: High

- **Nielsen data (via DataReportal) shows YouTube at 13.1% of all US TV viewing time in August 2025**, the single largest share. Short-form video is now TV-scale attention.
  - Source: Nielsen, "Disney and Fox gain turf in August…", cited in DataReportal Digital 2026
  - URL: https://www.nielsen.com/news-center/2025/disney-and-fox-gain-turf-in-august-as-footballs-return-kicks-off-seasonal-shifts-according-to-nielsen/
  - Confidence: Medium-High (URL from the fetched DataReportal page; Nielsen page not fetched)

- **Session design matters more than "long-form vs short-form":** TikTok wins on frequency (10 opens/day), not session length (9m42s). The habit is the open, not the sitting.
  - Confidence: Low-Medium (my reading of the DataReportal numbers)

## 3.4 Infinite scroll and "one more"

- **Infinite scroll is optimized for time-killing and browsing, and is specifically bad for goal-oriented tasks.** It also removes natural stopping cues, which is exactly why it is a retention mechanic and a wellbeing risk at the same time.
  - Source: Nielsen Norman Group
  - URL: https://www.nngroup.com/articles/infinite-scrolling/
  - Confidence: High

- **NN/g also has follow-up guidance on making infinite scrolling less bad** (preserve position, show counts, provide footers, etc.).
  - Source: Nielsen Norman Group, "Infinite Scrolling Tips"
  - URL: https://www.nngroup.com/articles/infinite-scrolling-tips/
  - Confidence: Medium (URL from sitemap)

- **"One more" is structurally a cliffhanger:** a 2025 Communication Research experiment with 44 children found that serial narratives (no full resolution at episode end) produced significantly more engagement/physical activity than self-contained episodic narratives. Suspense keeps the loop open.
  - Source: Lu et al., "To Pause With a Cliffhanger or a Temporary Closure?…", _Communication Research_ (2025)
  - URL: https://doi.org/10.1177/00936502231166091
  - Confidence: High (abstract fetched)

- **Micro-drama is the purest "one more" reading product:** short, serialized, paid-by-chapter. Problematic micro-drama use among 510 Chinese university students was associated with academic stress (β = .447), loneliness (β = .331), depressive symptoms (β = .323) and anxiety (β = .305).
  - Source: Yu & Yang, "Linking academic stress to loneliness, anxiety, and depression: the association of problematic micro-drama use…", _PLoS One_ (2026)
  - URL: https://doi.org/10.1371/journal.pone.0361597
  - Confidence: High (abstract fetched); note: cross-sectional, no causality

## 3.5 Streaks

- **Streaks are a commitment device:** they convert a one-time choice into a daily default and create loss aversion around a visible count. Apple Books already implements reading streaks with goals and coaching (verified), so users will compare yours to that.
  - Source: Apple Books product page
  - URL: https://www.apple.com/apple-books/
  - Confidence: High (feature exists); Low-Medium (the psychological explanation is my synthesis)

## 3.6 The "3-second hook"

- **No source found in this research pass measures a "3-second hook." Treat it as creator-economy folklore, not evidence.** What is evidenced: very frequent short sessions (10 TikTok opens/day), variable rewards, and rapid reward schedules in short-form video. Design implication: the first screen of each micro-chapter should pose a concrete question or conflict, but choose the timing by A/B testing rather than assuming 3 seconds.
  - Source: DataReportal; Eyal; Ebster et al.
  - URL: https://datareportal.com/reports/digital-2026-global-overview-report ; https://www.nirandfar.com/hooked/ ; https://doi.org/10.1007/s00787-026-03083-7
  - Confidence: Low (for the 3-second claim); High (for the underlying sources)

---

# 4. Why use reel-style mechanics in an ebook feature (what the evidence supports)

## 4.1 Micro-chapters and serialized fiction

- **Short-form reading apps already sell "bingeable" micro-chapters.** Dreame markets "BINGE – Short romance stories… a complete story in minutes," alongside 500,000+ novels and a daily-rewards system.
  - Source: Dreame, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.dreame.reader
  - Confidence: High

- **WebNovel is built entirely on serialized chapter releases** (web novels, comics, fan-fics) with daily free content and paid chapters; it has 10M+ Android downloads.
  - Source: WebNovel, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=com.qidian.Int.reader
  - Confidence: High

- **Wattpad's model is chapter-by-chapter user-generated serial fiction with inline social feedback**, in 25+ languages, 100M+ downloads.
  - Source: Wattpad, Google Play listing
  - URL: https://play.google.com/store/apps/details?id=wp.wattpad
  - Confidence: High

- **Radish, a serial-fiction app, was acquired by Kakao Entertainment for a reported $430M** (Deadline headline) after raising significant venture funding. That is the strongest market signal that serialized micro-fiction monetizes.
  - Source: Deadline, "Korea's Kakao Entertainment Buys Fiction App Radish For $430 Million"
  - URL: https://deadline.com/2021/05/korea-kakao-entertainment-fiction-app-radish-for-430-million-1234753660/
  - Confidence: Medium-High (URL real via Wikipedia; headline is the basis of the claim)

- **Pocket FM extends the same serial model to audio**, with audio dramas pulling billions of plays.
  - Source: Pocket FM homepage
  - URL: https://www.pocketfm.com/
  - Confidence: High

## 4.2 The "tap / chat / vertical" reading format

- **Wattpad's Tap app was a chat-style reader where stories unfold as you tap, presented like text messages.** It launched in 2017 at $2.99/week, $7.99/month or $39.99/year, competing with Hooked and Amazon Rapids. This is the direct ancestor of "reel-style" reading UX.
  - Source: TechCrunch, "Wattpad debuts Tap, an app for reading chat-style short stories" (2017)
  - URL: https://techcrunch.com/2017/02/22/wattpad-debuts-tap-an-app-for-reading-chat-style-short-stories/
  - Confidence: High

- **Vertical scrolling is already an option in mainstream readers** (Apple Books "Enable vertical scrolling," Kindle continuous scroll), which de-risks the format change: users can already choose it.
  - Source: Apple Books App Store listing; Kindle Play listing
  - URL: https://apps.apple.com/us/app/apple-books/id364709193 ; https://play.google.com/store/apps/details?id=com.amazon.kindle
  - Confidence: High

## 4.3 BookTok

- **#BookTok is a massive reading phenomenon:** a 2024 narrative review notes the hashtag has harvested hundreds of billions of views and has a global impact on production, distribution and reception of literature.
  - Source: Dera, "BookTok: A Narrative Review…", _Literature Compass_ (2024)
  - URL: https://doi.org/10.1111/lic3.70012
  - Confidence: High (abstract fetched)

- **BookTok demonstrably drives sales of backlist books.** Publishers Weekly documented Colleen Hoover's _It Ends with Us_ going from triple-digit weekly sales to ~17,000/week in summer 2021, with 24 reprints since November 2020, and Barnes & Noble creating BookTok displays and a BookTok category online; #BookTok videos had 18 billion views at that time.
  - Source: Publishers Weekly, "How TikTok Makes Backlist Books into Bestsellers" (2021)
  - URL: https://www.publishersweekly.com/pw/by-topic/industry-news/bookselling/article/87304-how-tiktok-makes-backlist-books-into-bestsellers.html
  - Confidence: High

- **By 2025 the BookTok economy was quantified in Europe: more than 50 million BookTok-recommended books sold in European book markets in 2025, generating over €800 million in revenue** (NielsenIQ BookData, via TikTok's newsroom, reported by Axios). Book adaptations are also reshaping film/TV: nearly half of original drama series premiering on Netflix/Disney+/Prime Video from Jan 2024–Jun 2025 were book adaptations.
  - Source: Axios, "How BookTok is reshaping Hollywood" (2026); Publishers Association report "Books on Screen"
  - URL: https://www.axios.com/2026/05/04/tiktok-booktok-fandom-film-streaming
  - Confidence: High (article fetched; the underlying data is NielsenIQ/TikTok and Publishers Association)

- **Earlier mainstream coverage of BookTok's sales power** includes NYT ("How Crying on TikTok Sells Books", 2021), NPR, and Business Insider; these are real URLs from Wikipedia's BookTok citations.
  - Source: Wikipedia BookTok article citations
  - URL: https://www.nytimes.com/2021/03/20/books/booktok-tiktok-video.html ; https://www.npr.org/2021/12/26/1068063564/booktok-is-a-new-force-driving-book-sales-and-publishing-deals ; https://www.businessinsider.com/tiktok-booktok-inspiring-reading-renaissance-old-books-bestsellers-2021-9
  - Confidence: Medium (URLs real; not fetched)

- **BookTok is a discovery channel, not proof that readers want 15-second reading.** The same evidence shows readers buy and read full-length books. Short-form mechanics should be used for discovery and serialization, not to shrink the reading itself.
  - Confidence: Low-Medium (my synthesis)

## 4.4 What reel mechanics legitimately add

- **Lower start friction:** each micro-chapter is a complete unit with a hook and a payoff, matching Fogg's ability/prompt side (B = MAP).
  - Source: Fogg Behavior Model
  - URL: https://behaviormodel.org/
  - Confidence: Medium

- **A natural stopping/continuation point every few minutes** supports the "one more chapter" loop that serial studies show increases engagement (Lu et al., 2025).
  - Source: Lu et al., _Communication Research_
  - URL: https://doi.org/10.1177/00936502231166091
  - Confidence: High (for the study); Medium (for the product inference)

- **Serialized release + social discussion is the proven combo** in Wattpad/WebNovel/Dreame and BookTok: reading becomes a shared event rather than a solitary one.
  - Source: Pianzola et al. (2020); Dera (2024); Dreame/WebNovel listings
  - URL: https://doi.org/10.1371/journal.pone.0226708 ; https://doi.org/10.1111/lic3.70012 ; https://play.google.com/store/apps/details?id=com.dreame.reader
  - Confidence: Medium-High

---

# 5. Risks (with evidence)

## 5.1 Attention and cognition

- **Heavy short-form video use is associated with inattention, impulsivity and reduced working-memory span in youth**, though most evidence is cross-sectional (Ebster et al., 2026, 42 studies, N=46,912).
  - Source: _European Child & Adolescent Psychiatry_
  - URL: https://doi.org/10.1007/s00787-026-03083-7
  - Confidence: High (abstract fetched)

- **Media multitasking and attention:** the classic Ophir, Nass & Wagner (PNAS 2009) study found heavy media multitaskers performed worse on task-switching and attentional control. Later work is more mixed: a 2026 study across seven paradigms found only small linear associations and no inverted-U.
  - Source: Ophir et al., "Cognitive control in media multitaskers", PNAS (2009); Na et al., _Behavioral Sciences_ (2026)
  - URL: https://doi.org/10.1073/pnas.0903620106 ; https://doi.org/10.3390/bs16111999
  - Confidence: High (2009 DOI confirmed via Crossref); Medium-High (2026 study record from Europe PMC)

- **The "attention span is 8 seconds" claim is not something I could source**; avoid repeating it. The defensible claim is that short-form interfaces create habit loops and are associated with self-reported attention problems.

## 5.2 Reading comprehension

- **Reading on screens is, on average, slightly worse for comprehension than paper**, especially for expository texts and under time pressure: the 2018 meta-analysis of 54 studies is the standard citation.
  - Source: Delgado, Vargas, Ackerman & Salmerón, "Don't throw away your printed books: A meta-analysis on the effects of reading media on reading comprehension", _Educational Research Review_ (2018)
  - URL: https://doi.org/10.1016/j.edurev.2018.09.003
  - Confidence: High (paper identified via Crossref); Medium (I did not re-read the effect sizes this session)

- **Even on a Kindle, long-text comprehension was mostly equal to print, but print readers were better at chronology/temporality** — locating events in the text and reconstructing plot order. The authors attribute this to less informative sensorimotor cues on e-readers.
  - Source: Mangen, Olivier & Velay, _Frontiers in Psychology_ (2019)
  - URL: https://doi.org/10.3389/fpsyg.2019.00038
  - Confidence: High (abstract fetched)

- **On-screen reading is more inattentive under time pressure**, per Delgado & Salmerón's study of reading medium, attention and comprehension.
  - Source: Delgado & Salmerón, _Learning and Instruction_ (2021)
  - URL: https://doi.org/10.1016/j.learninstruc.2020.101396
  - Confidence: Medium-High

- **AI summary tools may interact with deep reading**: a 2026 Frontiers in Psychology study examines generative AI summarization and deep reading comprehension via elaborative processing and reading motivation. Worth reading before shipping "AI summary" as a feature.
  - Source: Bai, _Frontiers in Psychology_ (2026)
  - URL: https://europepmc.org/articles/PMC13719582
  - Confidence: Medium

## 5.3 Doom-scrolling backlash

- **The backlash is mainstream enough to appear in Scientific American**: "Escaping the Infinite Scroll: We're addicted to social media. How do we get sober?"
  - Source: Parshall, _Scientific American_ (2026)
  - URL: https://doi.org/10.1038/scientificamerican112026-2nwyazhhpwt7buq16ilwrj
  - Confidence: Medium-High (record from Europe PMC)

- **"Brain rot" is now a measured construct** in the literature, not just slang (Tunca et al., 2026).
  - Source: _Journal of Behavioral Addictions_
  - URL: https://doi.org/10.1556/2006.2025.00241
  - Confidence: Medium-High

- **Infinite scroll is the specific design choice critics point at**, and NN/g's usability critique aligns with the wellbeing critique: no stopping cues, broken position cues.
  - Source: Nielsen Norman Group
  - URL: https://www.nngroup.com/articles/infinite-scrolling/
  - Confidence: High

## 5.4 Digital wellbeing tooling

- **Apple Screen Time exists as a system-level control surface**: app limits, time allowances, schedules, content restrictions, communication safety, managed by parents via Family Sharing. Your app will be subject to it.
  - Source: Apple Support, "Use Screen Time to manage your child's iPhone or iPad"
  - URL: https://support.apple.com/en-us/HT208982
  - Confidence: High

- **Android's Digital Wellbeing is a Play Store app** (dashboard, app timers, bedtime mode, focus mode).
  - Source: Google Play, Digital Wellbeing
  - URL: https://play.google.com/store/apps/details?id=com.google.android.apps.wellbeing
  - Confidence: Medium-High (URL appeared as a link inside the Play Books listing)

- **Design implication:** respect OS-level focus/bedtime modes, don't autoplay against them, and surface your own limits inside the app.

## 5.5 Regulators and minors

- **The UK Online Safety Act 2023 is law** (legislation.gov.uk), and Ofcom is the regulator. Ofcom's online-safety hub describes duties to protect users from illegal and harmful content, including child-protection codes and age assurance.
  - Source: UK legislation; Ofcom
  - URL: https://www.legislation.gov.uk/ukpga/2023/50/contents/enacted ; https://www.ofcom.org.uk/online-safety/
  - Confidence: High (statute URL real; Ofcom page fetched)

- **As of 8 December 2026, Ofcom published a statement on social media restrictions for under-16s**, following government regulations to raise the social-media account age to 16 (subject to Parliamentary approval). Treat this area as moving fast.
  - Source: Ofcom, "Ofcom statement on social media restrictions for under 16s" (linked from the online-safety hub)
  - URL: https://www.ofcom.org.uk/online-safety/protecting-children/ofcom-statement-on-social-media-restrictions-for-under-16s
  - Confidence: Medium-High (headline and date read on the fetched Ofcom page; the statement page itself not fetched)

- **An ebook app with social/reel features may fall within regulated "user-to-user" or "content" service categories**, especially if it has comments, sharing or recommendations to minors. Legal review is warranted; do not assume "books" are out of scope.
  - Confidence: Low-Medium (my synthesis; legal advice needed)

## 5.6 Addiction and monetization harms

- **Problematic micro-drama use is associated with loneliness, anxiety and depression** in a cross-sectional student sample (Yu & Yang, 2026).
  - Source: _PLoS One_
  - URL: https://doi.org/10.1371/journal.pone.0361597
  - Confidence: High (abstract fetched)

- **Chapter-paywall models draw user complaints about cost and "too short chapters."** Dreame users on the Play listing complain about per-chapter prices and weekly subscriptions ($16.99/week cited in one review), and WebNovel reviewers describe spending hundreds of dollars a year. These are anecdotal user reviews, not research.
  - Source: Google Play listings (user reviews)
  - URL: https://play.google.com/store/apps/details?id=com.dreame.reader ; https://play.google.com/store/apps/details?id=com.qidian.Int.reader
  - Confidence: Medium (anecdotal but from verified listings)

- **Micro-drama platforms have been studied for accidental subscription risk among elderly consumers**, a warning about billing UX in serial-content apps.
  - Source: Shaengchart et al., _Behavioral Sciences_ (2026)
  - URL: https://europepmc.org/articles/PMC13296071
  - Confidence: Medium-High

- **Dark patterns are formally on regulators' radar.** The FTC's September 2022 staff report "Bringing Dark Patterns to Light" documents deceptive design across cancellation, subscriptions and privacy.
  - Source: US Federal Trade Commission
  - URL: https://www.ftc.gov/reports/bringing-dark-patterns-light
  - Confidence: High

- **Dark-pattern taxonomies are being applied specifically to online gambling**, which is the closest regulated analogue to "reel-style" monetization.
  - Source: McGarrigle et al., "Dark patterns in online gambling…", _Journal of Behavioral Addictions_ (2026)
  - URL: https://doi.org/10.1556/2006.2025.00096
  - Confidence: Medium-High

- **The attention-economy business model itself is being analyzed as an ethical problem** in a systematic scoping review.
  - Source: McCann et al., _Science and Engineering Ethics_ (2026)
  - URL: https://doi.org/10.1007/s11948-026-00611-1
  - Confidence: Medium

- **Harry Brignull's Deceptive Design site** remains the public catalogue of dark-pattern names and examples.
  - Source: Deceptive Design
  - URL: https://www.deceptive.design/
  - Confidence: Medium-High (URL from Wikipedia citations)

---

# 6. Design patterns that ethically increase retention (without dark patterns)

## 6.1 Daily goal

- **A visible daily goal with a progress ring is the pattern Apple Books uses** ("Set a reading goal… track reading streaks… get reminders and coaching"). Goals give a reason to open the app without requiring a paywall.
  - Source: Apple Books product page & App Store listing
  - URL: https://www.apple.com/apple-books/ ; https://apps.apple.com/us/app/apple-books/id364709193
  - Confidence: High

- **Goal design grounded in Fogg:** keep the minimum goal absurdly small (one page), so ability is never the blocker; the prompt (reminder) does the work. B = MAP.
  - Source: BJ Fogg, Behavior Model
  - URL: https://behaviormodel.org/
  - Confidence: Medium (framework applied, not tested for this product)

## 6.2 Streak with grace

- **Streak + grace is a design recommendation, not a verified spec.** Principle: streaks motivate via loss aversion, but a streak that punishes a missed day creates churn and anxiety. Offer "streak freezes"/grace days, count weekly goals, or show lifetime minutes instead of a brittle daily count.
  - Source: Apple Books streaks (feature exists); Fogg B=MAP (reduce friction)
  - URL: https://www.apple.com/apple-books/ ; https://behaviormodel.org/
  - Confidence: Low-Medium (recommendation; Apple's exact grace behavior not verified)

## 6.3 Progress celebration

- **Celebrate completion at the right moment**: percent-done indicators improve patience, and pagination gives a "sense of completion" that endless scroll lacks. Use chapter-end celebration, not interstitial ads.
  - Source: Nielsen Norman Group, progress indicators & infinite scrolling
  - URL: https://www.nngroup.com/articles/progress-indicators/ ; https://www.nngroup.com/articles/infinite-scrolling/
  - Confidence: High (for the principles)

## 6.4 Social proof

- **Reader comments, highlight counts and "what your friends are reading" are native to reading apps** (Wattpad inline comments; Goodreads/Fable social shelves). Social proof is ethical when it reflects real activity and doesn't manufacture fake urgency.
  - Source: Pianzola et al. (2020); Goodreads; Fable
  - URL: https://doi.org/10.1371/journal.pone.0226708 ; https://www.goodreads.com/ ; https://fable.co/
  - Confidence: Medium-High

## 6.5 Cliffhangers at chapter end

- **Serial narratives with unresolved endings produced more continued engagement than episodic ones** in a controlled experiment (Lu et al., 2025). A chapter-end question is a legitimate craft device.
  - Source: _Communication Research_
  - URL: https://doi.org/10.1177/00936502231166091
  - Confidence: High (abstract fetched)

- **Ethical boundary:** the same mechanic becomes a dark pattern when the resolution is intentionally withheld behind a paywall or forced ad. The FTC dark-pattern report is the reference for where that line sits.
  - Source: FTC (2022)
  - URL: https://www.ftc.gov/reports/bringing-dark-patterns-light
  - Confidence: Medium

## 6.3b Patterns to deliberately avoid

- **Infinite scroll for a book chapter** (NN/g: not for goal-directed tasks).
- **Autoplay next chapter with no stop cue** (removes agency; mirrors short-form video loops).
- **Streak loss punishment / pay-to-restore streaks** (dark pattern adjacent; combine with grace instead).
- **Fake social proof or manufactured urgency** (FTC dark patterns).
- **Summary/AI features that replace reading without disclosure** (see the deep-reading comprehension research).

---

# 7. Competitor UI teardowns (what each product actually ships)

## 7.1 Amazon Kindle (app)

- **Features verified from its Play listing:** text size/font/margins/alignment/orientation, page-turn or continuous scroll, brightness/background colors, dictionary + X-Ray + Wikipedia + translation + in-book search, percentage/page numbers/time-left, highlights/notes/bookmarks + My Notebook, Page Flip, cross-device sync of position and annotations, free samples.
- **Business model:** Kindle Unlimited and Prime Reading subscriptions alongside à-la-carte purchases.
- **Scale:** 100M+ Android downloads, 4.9M reviews.
  - Source: Amazon Kindle, Google Play
  - URL: https://play.google.com/store/apps/details?id=com.amazon.kindle
  - Confidence: High

## 7.2 Apple Books

- **Features verified:** ebook + audiobook in one app, no subscription, library/For You recommendations, Weekly Top 5, Reading Goals with streaks and coaching, reading themes with fonts/backgrounds, line height and letter spacing, Auto-Night Theme, vertical scrolling option, iCloud sync, offline downloads, Family Sharing (up to five), CarPlay, Apple Watch.
- **Positioning:** "Read, listen, discover. All in one app." Premium, device-ecosystem-led.
  - Source: Apple Books product page & App Store listing
  - URL: https://www.apple.com/apple-books/ ; https://apps.apple.com/us/app/apple-books/id364709193
  - Confidence: High

## 7.3 Kobo

- **What is verified:** Rakuten Kobo's Help Center covers accounts, subscriptions (Kobo Plus), eReaders, apps, eBooks & audiobooks, purchasing, and full user guides for every eReader model. Its retail site blocked automated access (403), so app UI specifics could not be inspected.
  - Source: Kobo Help Center
  - URL: https://help.kobo.com/ ; https://www.kobo.com/us/en (blocked)
  - Confidence: Medium (structure verified; UX details not)

## 7.4 Google Play Books

- **Features verified:** ebooks, audiobooks, comics and manga in one app; offline download; custom shelves; notes sync to Google Drive; read-aloud for kids with word definitions (English only); Bubble Zoom for comics; font/text size/brightness controls; samples; "book insights" recaps; hands-free audiobook control via Assistant; Android Auto.
- **Scale:** 1B+ Android downloads, 3.29M reviews.
  - Source: Google Play Books & Audiobooks, Google Play
  - URL: https://play.google.com/store/apps/details?id=com.google.android.apps.books
  - Confidence: High

## 7.5 Wattpad

- **Features verified:** read and write stories, inline comments, votes, "read together," library/reading lists, offline download, new-chapter alerts, account sync, 25+ languages.
- **Signals:** 100M+ downloads, 5.01M reviews, but only a 2.9 rating (ads/monetization complaints in reviews).
  - Source: Wattpad, Google Play
  - URL: https://play.google.com/store/apps/details?id=wp.wattpad
  - Confidence: High

## 7.6 Pocket FM

- **Verified:** audio-drama streaming ("Home of the world's best audio dramas", "Binge-worthy fiction"), with show-level play counts in the billions (e.g., 1.4B plays on one title), plus an AI story-writing tool ("Sherpa"). This is the clearest example of "reel-style" serialized fiction applied to audio.
  - Source: Pocket FM homepage
  - URL: https://www.pocketfm.com/
  - Confidence: High

## 7.7 Substack (app)

- **Verified:** the app and web platform are positioned around discovery ("Discover your next obsession"), Notes (a social feed), curated categories (culture, fiction, literature…), and independent creators publishing newsletters, podcasts, communities and video.
  - Source: Substack homepage
  - URL: https://substack.com/
  - Confidence: High (homepage); Medium (app-specific features)

## 7.8 Fable

- **Verified:** fable.co is live and titled "Fable | Stories for everyone." It is a social reading/book-club app owned by Scribd (per Wikipedia). Fable's README-style feature details could not be extracted because the site is a JS app shell with no server-rendered content.
  - Source: Fable site; Wikipedia
  - URL: https://fable.co/ ; https://en.wikipedia.org/wiki/Fable_(disambiguation) ; https://en.wikipedia.org/wiki/Scribd
  - Confidence: Medium-High (domain and ownership); Low (specific UI)

## 7.9 StoryGraph

- **Verified:** thestorygraph.com is the official site (it responded with 403 to automated fetch). It is positioned as the data-driven Goodreads alternative (mood/pace stats, recommendations). Feature specifics could not be inspected in this session.
  - Source: The StoryGraph; New Statesman coverage
  - URL: https://www.thestorygraph.com/ ; https://www.newstatesman.com/science-tech/social-media/2020/08/better-goodreads-possible-bad-for-books-storygraph-amazon
  - Confidence: Medium

## 7.10 Adjacent: Readwise (highlights layer)

- **Verified:** imports Kindle/Apple Books/Instapaper highlights, daily review email, spaced repetition, tags/notes, exports to Notion/Obsidian/Evernote, Ghostreader AI chat with citations, MCP server for AI tools, and its own Books app.
  - Source: Readwise homepage
  - URL: https://readwise.io/
  - Confidence: High

---

# 8. Cross-cutting design implications (synthesis)

- **Pagination first, scroll as an option, progress always visible.** (NN/g pagination + both major readers shipping both modes.)
- **Offer light, sepia and dark themes; follow the system setting; never force dark.**
- **Default type: a highly legible screen font at 16–20 px equivalent, measure 45–75 characters, line height ~1.4–1.6×, and full user control of size/font/spacing.**
- **Tap targets ≥ 1 cm × 1 cm with edge zones for page turns; long-press for dictionary/highlight; never overlap.**
- **Dictionary, translation, search, highlights and notes are table stakes** (Kindle sets the bar).
- **Sync position + annotations across devices; support offline downloads.**
- **Audio is a second modality, not a replacement:** audiobook tab, TTS for accessibility, and resume-across-text/audio.
- **Retention via goal + streak with grace + chapter-end cliffhanger + social proof; not via infinite scroll, autoplay or paywalled resolution.**
- **Use short-form mechanics for discovery and serialization** (micro-chapters, tap-to-reveal, vertical scroll), **but let the reading itself be long-form.**
- **Treat minors and UK users as regulated audiences** (Online Safety Act; Screen Time/Digital Wellbeing).

---

# 9. Gaps / things I could not verify (do not assert without checking)

- Amazon **Popular Highlights** specifics (help page blocked).
- **Whispersync** official help content (URL real, page blocked; sync behavior verified via the Kindle listing).
- **Apple Books dictionary, X-Ray, notes export** specifics (not in the store listing).
- **Kobo app UI** (retail site 403; only the Help Center structure verified).
- **StoryGraph and Fable UI details** (JS shell / 403).
- **Duolingo streak-freeze mechanics** (no primary source retrieved).
- **Nielsen/Statista per-platform numbers beyond DataReportal** (Statista itself was not fetchable; DataReportal reproduces Similarweb/Kepios figures).
- **The "3-second hook"** and **"8-second attention span"** numbers: unsourced folklore in this pass.
- **Radish official app URL** (only the Deadline acquisition article verified).
- **Kobo/Pocket FM/Substack monetization details** (not inspected).

---

# Appendix A: Source status index

| Source | URL | Status in this session |
|---|---|---|
| Practical Typography — line length | https://practicaltypography.com/line-length.html | Fetched ✅ |
| Practical Typography — line spacing | https://practicaltypography.com/line-spacing.html | Linked from fetched page |
| Dyson & Haselgrove 2001 | https://doi.org/10.1006/ijhc.2001.0458 | Found via Crossref |
| NN/g — best font | https://www.nngroup.com/articles/best-font-for-online-reading/ | Fetched ✅ |
| NN/g — dark mode | https://www.nngroup.com/articles/dark-mode/ | Fetched ✅ |
| NN/g — infinite scrolling | https://www.nngroup.com/articles/infinite-scrolling/ | Fetched ✅ |
| NN/g — let users control font size | https://www.nngroup.com/articles/let-users-control-font-size/ | Fetched ✅ |
| NN/g — iPad/Kindle reading speeds | https://www.nngroup.com/articles/ipad-and-kindle-reading-speeds/ | Fetched ✅ |
| NN/g — legibility/readability/comprehension | https://www.nngroup.com/articles/legibility-readability-comprehension/ | Fetched ✅ |
| NN/g — progress indicators | https://www.nngroup.com/articles/progress-indicators/ | Fetched ✅ |
| NN/g — touch targets | https://www.nngroup.com/articles/touch-target-size/ | Fetched ✅ |
| NN/g — serif vs sans HD screens | https://www.nngroup.com/articles/serif-vs-sans-serif-fonts-hd-screens/ | Sitemap URL only |
| NN/g — alternatives to pagination | https://www.nngroup.com/articles/alternatives-pagination-listing-pages/ | Sitemap URL only |
| NN/g — infinite scrolling tips | https://www.nngroup.com/articles/infinite-scrolling-tips/ | Sitemap URL only |
| Arditi & Cho 2005 | https://doi.org/10.1016/j.visres.2005.06.013 | Abstract fetched ✅ |
| Legge & Bigelow 2011 | https://doi.org/10.1167/11.5.8 | Abstract fetched ✅ |
| Sethi & Ziat 2023 | https://doi.org/10.1080/00140139.2022.2160879 | Abstract fetched ✅ |
| Wood et al. 2018 TTS | https://doi.org/10.1177/0022219416688170 | Abstract fetched ✅ |
| Delgado et al. 2018 | https://doi.org/10.1016/j.edurev.2018.09.003 | Crossref record |
| Mangen et al. 2019 | https://doi.org/10.3389/fpsyg.2019.00038 | Abstract fetched ✅ |
| Delgado & Salmerón 2021 | https://doi.org/10.1016/j.learninstruc.2020.101396 | Europe PMC record |
| Ebster et al. 2026 | https://doi.org/10.1007/s00787-026-03083-7 | Abstract fetched ✅ |
| Schultz 1998 | https://doi.org/10.1152/jn.1998.80.1.1 | PubMed record |
| Bayer & Glimcher 2005 | https://doi.org/10.1016/j.neuron.2005.05.020 | Europe PMC record |
| Ophir et al. 2009 | https://doi.org/10.1073/pnas.0903620106 | Crossref record |
| Lu et al. 2025 | https://doi.org/10.1177/00936502231166091 | Abstract fetched ✅ |
| Yu & Yang 2026 micro-drama | https://doi.org/10.1371/journal.pone.0361597 | Abstract fetched ✅ |
| Dera 2024 BookTok | https://doi.org/10.1111/lic3.70012 | Abstract fetched ✅ |
| Pianzola et al. 2020 Wattpad | https://doi.org/10.1371/journal.pone.0226708 | Abstract fetched ✅ |
| DataReportal Digital 2026 | https://datareportal.com/reports/digital-2026-global-overview-report | Fetched ✅ |
| Nielsen (via DataReportal) | https://www.nielsen.com/news-center/2025/disney-and-fox-gain-turf-in-august-as-footballs-return-kicks-off-seasonal-shifts-according-to-nielsen/ | URL from fetched page |
| Publishers Weekly BookTok | https://www.publishersweekly.com/pw/by-topic/industry-news/bookselling/article/87304-how-tiktok-makes-backlist-books-into-bestsellers.html | Fetched ✅ |
| Axios BookTok 2026 | https://www.axios.com/2026/05/04/tiktok-booktok-fandom-film-streaming | Fetched ✅ |
| TechCrunch Wattpad Tap | https://techcrunch.com/2017/02/22/wattpad-debuts-tap-an-app-for-reading-chat-style-short-stories/ | Fetched ✅ |
| Deadline Radish | https://deadline.com/2021/05/korea-kakao-entertainment-fiction-app-radish-for-430-million-1234753660/ | Wikipedia citation |
| Apple Books product page | https://www.apple.com/apple-books/ | Fetched ✅ |
| Apple Books App Store | https://apps.apple.com/us/app/apple-books/id364709193 | Fetched ✅ |
| Kindle on Play | https://play.google.com/store/apps/details?id=com.amazon.kindle | Fetched ✅ |
| Google Play Books | https://play.google.com/store/apps/details?id=com.google.android.apps.books | Fetched ✅ |
| Dreame on Play | https://play.google.com/store/apps/details?id=com.dreame.reader | Fetched ✅ |
| WebNovel on Play | https://play.google.com/store/apps/details?id=com.qidian.Int.reader | Fetched ✅ |
| Wattpad on Play | https://play.google.com/store/apps/details?id=wp.wattpad | Fetched ✅ |
| Pocket FM | https://www.pocketfm.com/ | Fetched ✅ |
| Substack | https://substack.com/ | Fetched ✅ |
| Fable | https://fable.co/ | Fetched HTML ✅ |
| Kobo Help | https://help.kobo.com/ | Fetched ✅ |
| Kobo store | https://www.kobo.com/us/en | 403 ❌ |
| StoryGraph | https://www.thestorygraph.com/ | 403 ❌ (URL real) |
| Wattpad web | https://www.wattpad.com/ | Transport error ❌ (URL real) |
| Readwise | https://readwise.io/ | Fetched ✅ |
| Readwise Kindle import docs | https://docs.readwise.io/readwise/docs/importing-highlights/kindle | Linked from fetched page |
| Readwise Apple Books import docs | https://docs.readwise.io/readwise/docs/importing-highlights/apple-books | Linked from fetched page |
| Goodreads | https://www.goodreads.com/ | Wikipedia citation |
| Nir Eyal Hooked | https://www.nirandfar.com/hooked/ | Fetched ✅ |
| Nir Eyal Hook Model article | https://www.nirandfar.com/how-to-manufacture-desire/ | Linked from fetched page |
| Fogg Behavior Model | https://behaviormodel.org/ | Fetched ✅ |
| FTC dark patterns report | https://www.ftc.gov/reports/bringing-dark-patterns-light | Fetched ✅ |
| Deceptive Design | https://www.deceptive.design/ | Wikipedia citation |
| UK Online Safety Act 2023 | https://www.legislation.gov.uk/ukpga/2023/50/contents/enacted | Wikipedia citation (statute) |
| Ofcom online safety | https://www.ofcom.org.uk/online-safety/ | Fetched ✅ |
| Ofcom under-16 statement | https://www.ofcom.org.uk/online-safety/protecting-children/ofcom-statement-on-social-media-restrictions-for-under-16s | URL from fetched Ofcom page |
| Apple Screen Time | https://support.apple.com/en-us/HT208982 | Fetched ✅ |
| Android Digital Wellbeing | https://play.google.com/store/apps/details?id=com.google.android.apps.wellbeing | URL from Play Books listing |
| Amazon Whispersync help | https://www.amazon.com/gp/help/customer/display.html?nodeId=200505470 | Wikipedia citation; Amazon blocked fetch ❌ |
