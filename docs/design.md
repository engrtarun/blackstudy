# BlackStudy design notes

The look is a dark editorial reading room, not a SaaS dashboard. This file is
the source of truth for visual decisions. If a screen needs a new pattern,
add it here first.

## Palette

Three brand colours, derived tints only (Black × Ivory × Acid Lime, applied
75 / 20 / 5):

| Token | Hex | Use |
| --- | --- | --- |
| `ink` | `#0B0D0C` | Page background — the environment (~75%) |
| `forest` | `#111512` | Tint of ink: section background, inputs |
| `card` | `#171C18` | Tint of ink: raised surfaces, hover rows |
| `line` | `#2A2B28` | Tint of ink: hairlines, borders, dividers |
| `paper` | `#F1F0E8` | Warm ivory — all readable text (~20%) |
| `muted` | `#96958F` | Ivory at reduced emphasis: secondary text, metadata |
| `lime` | `#C8F169` | Acid lime — actions, current state, focus (~5%) |

There is no fourth colour. `sage` and every other legacy accent were removed;
anything that used to be a secondary accent is now full-strength `muted` or lime
when it means "act here". Do not fade readable copy with `text-muted/50` or
`text-muted/60`; at that opacity it fails contrast on ink.

Rules:

- One accent per screen. Lime is for action and current state, not decoration.
- Never set body copy in lime; never use lime as a large fill behind text.
- No gradients, glows, glass panels, or colored shadows.
- Numeric labels and small metadata use mono with light tracking (0.04em),
  sentence case — not uppercase.
- Borders are hairlines. Prefer a divider to a card when the content is a list.
- Static surfaces only. The bounded WebGL exceptions are the course-pick
  burst in the home headline (see Motion), the Three.js subject focus scroller,
  and the particle constellation behind `/login` and `/signup` (using only ink,
  ivory, and lime with static fallbacks for `prefers-reduced-motion` and missing WebGL).

### Reader skins (article band only)

An article can carry its own background and link colour. This is a deliberate,
bounded exception to "one accent per screen", not a second brand palette:

| Role | Values |
| --- | --- |
| Background | `auto` (cover's dominant hue at 8% lightness), `forest` `#101512`, `moss` `#14170F`, `clay` `#171310`, `plum` `#171013`, `slate` `#101317`, or a custom `#RRGGBB` darkened to 8% |
| Accent | `auto` (cover hue at 72%, AA-checked), `lime` `#C8F169`, `amber` `#F0C674`, `sky` `#93CDF0`, `rose` `#F0A3B6`, `lilac` `#C9ADF0`, or a custom `#RRGGBB` moved to 4.5:1 |

Scope is `.article-skin` on the reading band. Navigation, buttons, status
banners, forms and admin stay on the site lime. `auto`, the default, takes the
cover's dominant colour and derives the background (hue at 8% lightness, low
saturation) and the link colour (same hue lifted to 72% and checked for AA).
Before a cover exists, or when a host blocks colour reading, it falls back to the
slug's FNV-1a preset so a URL keeps one identity across renders. An unknown value
falls back to `forest` + `lime` instead of throwing. Advanced settings can pick a
preset or a `#RRGGBB` hex; custom backgrounds are darkened to keep body text safe,
and custom accents are moved in HSL until they clear 4.5:1. Listing cards reuse
the same resolver for their own cover tint; tag chips are omitted there and stay
on the article page.

### Desktop light theme + Liquid Glass switch

Dark mode is the site default. A reader on a PC can flip to the warm-paper
light theme with the Liquid Glass switch; the choice is stored under
`blackstudy:pc-theme` and restored before first paint (`next/script`
`beforeInteractive`). The whole feature is desktop-only by contract:

- The token override and the switch both live behind `min-width: 1024px`.
  Below that, the site is always dark, even if a shared browser profile has
  `light` saved. The switch is additionally `display: none` under 1024px and is
  never rendered in the mobile menu or bottom tab bar.
- **Placement:** one switch sits immediately left of the `Vedixa AI` pill in
  the topbar on `/` and `/u/*` only. A second, slightly larger variant is
  docked above the account cluster in the desktop rail and is visible whenever
  the rail is expanded (`inert` while collapsed).
- **Shape:** four layers taken from the Dribbble reference: a frosted stadium
  track carrying the label, a glass lens about 1.5x the track height that
  overhangs the stadium on every side, a second lens that lags and fades (the
  liquid dumbbell), and a squircle knob at ~95% of the track height holding the
  sun/moon glyph. The button box equals the lens bounds, so the glass is never
  clipped and the overhang itself is clickable. GSAP drives the knob travel,
  the lagging trail, the squash/stretch settle, the old icon's burst, the new
  icon's spin-in, the label cross-fade and a one-shot spark ring;
  `prefers-reduced-motion` swaps states without motion. The switch skin flips
  from React state on the click frame; the page tokens cross-fade ~400ms later,
  once the knob has landed, so the long-page style recalc cannot swallow the
  travel. Sizes: topbar track 98x32 with a 50px lens (button 120x50, travel
  70); rail track 122x38 with a 56px lens (button 146x56, travel 94).
- **Theme-aware motion:** a GSAP tween that touches a branded colour must
  resolve the CSS token when the tween starts, never bake a hex at mount. When
  the page flips, clear any inline colours the timeline left behind and
  `invalidate()` it so the next beat reads the live tokens. The founder-quote
  reading wave does this from a `data-theme` observer; without it the wave kept
  dark-theme paper inline and the words vanished on the light surface. Do not
  rebuild the quote timeline on a theme change — that froze the switch for
  ~700ms.
- **Palette:** the same three brand colours re-weighted, not a new set —
  `ink #F2F0E7`, `forest #E9E5D8`, `card #DED9CA`, `line #C9C3B3`,
  `paper #141610`, `muted #6B675B`, `lime #4C6F09`. The darker lime keeps AA
  contrast for `text-lime` on paper and for `bg-lime` + `text-ink` buttons.
- **Exempt surfaces:** the article reading route (the author's cover palette
  owns the whole route, chrome included), the auth stage, the developer
  portal, the welcome gate and the subscription window keep their dark art
  direction. The auth, portal and subscription roots carry
  `data-theme-lock="dark"`; article routes are locked in CSS because their
  palette is set by the author's inline style. Everywhere else the site chrome
  follows the reader's choice.
- The giant footer wordmark switches to an ink gradient on paper. Do not
  reintroduce a lime-on-paper wordmark.

## Type

| Role | Family | Notes |
| --- | --- | --- |
| Display / headings | Source Serif 4 | Regular weight only, tracking −0.02em, line-height ≥1.05; italic only for quotes |
| Body / UI / list titles | IBM Plex Sans | 16px / 1.65 base; 14–18px range; descriptions never below 14px |
| Labels / data | IBM Plex Mono | `.label` 12px, sentence case, 0.04em tracking, tabular numerals for codes, dates, timers and counts |

Rules:

- A page has one `h1`. It can be large; do not repeat the same size for every
  section.
- Use serif for page titles and quotes. Use sans for descriptions, list titles
  and controls.
- Mono is only for real data: subject codes, dates, times, counts, countdowns.
  Never set a paragraph or a button label in mono.
- Do not use more than three font sizes in one component.
- Numbers in stats can be serif and large, but labels stay mono and quiet.
- **The wordmark is drawn, not set.** `components/wordmark.tsx` holds frozen
  monoline paths with the `y` descender redrawn as a looped tail. Never typeset
  "BlackStudy" for the brand, and never swap in a script face.

## Layout

- Desktop: fixed `72px` Instagram-style left icon rail on primary and reading
  pages (collapses to clean SVG icons by default, expands on hover/focus to
  `236px` overlay with labels and a bottom `More` popover for secondary links;
  `/login` and `/signup` stay full-width centered), fluid main column, max
  content width `1152px`.
- Mobile: sticky 56px top bar, full-width content, 20px page padding.
- Vertical rhythm: 8px base. Sections use 56–80px of breathing room.
- Lists use `border-t` rows, not a grid of identical cards.
- The homepage is allowed one bordered feature grid; other pages should not
  repeat it.
- The homepage hero is one centred column: search box first, then the
  headline (with the course slot set into the sentence), then one line of
  detail. The container query now only drives the search box's own controls —
  type select above 760px of content width, and nothing below it: the
  filter pills are gone on phones (they pushed the headline below the fold)
  and the select has not appeared yet at that width, so the type stays "All".
  The user counter stays full width below both. There is no popular-links
  row.
- **One search field per frame**: the top bar's compact GET field appears only
  while no page-level search field is on screen — the home hero, the library
  list filter, or any future page search. The page field counts as visible
  until it is completely above the viewport, including while it slides under
  the translucent bar. Never render the compact field alongside another
  search input: measure the page field and swap, do not stack. Pages without
  a search field of their own get the compact fallback at every scroll
  position. An open search dialog is a modal frame of its own; the compact
  field hides behind it, so the dialog is the only field in play.
- Sidebars on detail pages are 300px and sticky below the top bar.

## Components

- **Buttons**: 4px radius, 32/40/48px heights, sentence case. Primary is lime
  on ink. Outline is a hairline. No icon-only buttons without an accessible
  name.
- **AI button (topbar)**: the old search launcher now opens `/subscription`,
  labelled "Vedixa AI", always visible — at every width and scroll position
  (it used to hide behind the compact search field on phones, which made it
  vanish on scroll; the compact field yields instead, narrower from `w-28`
  up). A port of the reference glass-button preview: a frosted pill
  (`blur(19px) saturate(1.55)` via Tailwind utilities — handwritten
  `backdrop-filter` is dropped by the CSS pipeline) with baked colour
  washes, a sheen and five colour orbs orbiting behind it — Indian flag
  (kesari / safed / hara) plus the site's lime and paper. Orb travels and
  glows are scaled to ~40% of the preview so orb + glow stay inside the 56px
  bar, clear of the wordmark and "Share a link"; `prefers-reduced-motion`
  freezes the orbs at their spread ring. Text label always shown (the
  reference's whole point is text on moving colour), no icon. It stays in
  the same tab, and the search dialog and its `/` shortcut stay mounted,
  visually hidden, with a visible search row in the More menu.
- **Rise cells**: square hairline cells for icon-only links and controls
  (footer socials, mobile menu). On hover a fill rises from the bottom edge
  over 200ms and the icon flips to ink; cells in a row share one hairline box.
  Never use a rise cell for a text button.
- **Badges**: pill, mono 11px, border + low-opacity background. Use for kind,
  semester, and status only.
- **Fields**: forest background, hairline border, lime focus, no floating
  labels. Labels sit above the field in mono.
- **Empty states**: one sentence of explanation and one useful action. No
  illustrations.
- **Cards**: 10px radius maximum. A card must earn its border; if the content
  is a list, use rows. The home card grid shows the selected course's set
  (BCA by default) and swaps in one rise when the course changes. The exam
  cards carry a 2:1 cover image at
  the top; the image is decorative (`alt=""`) and the subject name below is the
  real label. A typographic cover is the fallback when no image exists.
- **Course picker**: a pill set into the home headline, where it reads as a
  word in the sentence, a field row in the More drawer, and a popover item on
  the desktop left rail.
  The inline word is IBM Plex Sans semibold against the serif headline —
  the only sans in the sentence, so the slot reads as a control, not as
  prose. The choice lives in `localStorage` (`blackstudy.course.v1`), syncs
  across tabs, and drives the home card grid. Picking the course that is
  already on clears it. Rows for courses without content are disabled and
  tagged "Coming soon". While nothing is picked, the lime rule under the
  word pulses and the chevron bobs on a slow loop — both stop the moment a
  selection exists. Opening the list dims and blurs the page behind it
  (a portal-level veil at z-45; the headline host lifts to z-50, so only
  the slot and its list stay sharp) and the list clamps inside the
  viewport, flipping above the slot when it would run past the bottom.
  The root is a `<span>`, because a `<div>` inside the `<h1>` is invalid
  HTML and breaks hydration.
- **Home reviews**: the rotator opens with the ten latest reviews for the
  saved course, then twenty from other courses. The server sends a bounded
  pool — latest 60 approved plus the latest 12 per live course — so the query
  stays flat as the table grows. Real reviews always precede the starter copy
  in `src/data/starter-reviews.ts`; starter entries only fill a shortfall.
  Reduced motion gets the first six in a static list.
- **Save control**: one pill with a bookmark icon and a one-word label
  (`Save` / `Saved`). Hairline outline when unsaved, lime fill when saved. It is
  the only pill-shaped button apart from filter chips.
- **Dialogs**: native `<dialog>`, backdrop blur, no slide-in drawers except the
  mobile menu.
- **Navigation progress bar (`TopProgress`)**: a 4px strip pinned to `top: 0`
  (`fixed`, `z-80`, above the error screen, below toasts) that fills left to
  right while a client-side navigation is in flight. It overlays only — the
  route `loading.tsx` skeleton still owns the content slot and the page under
  it never dims or swaps. One solid colour at a time: the bar steps through
  five static values as it fills — a hard switch on the displayed value,
  never a blend, so no gradient is drawn and every colour on screen is a
  solid. The order: paper `#f1f0e8` opens, lime `#c8f169` carries the first
  half, safed `#ffffff` flashes through the dead centre, hara `#138808`
  follows, and kesari `#ff9933` owns the whole tail so the finish reads
  orange. The slices are weighted, not equal: kesari is the widest
  (0.70–1) and safed the briefest (0.44–0.56), and the two near-whites are
  never adjacent. The reveal is `clip-path`, the exit
  is `opacity`, and the colour is `background-color` — never `width` — so
  nothing triggers layout. Progress is faked on purpose: a 140ms trickle eases
  the target toward 90% and never reaches it, a `requestAnimationFrame` loop
  (0.22 ease) glides the displayed value toward that target so the colour
  sweep never crawls, and finishing jumps to 100% then fades in 120ms.
  The strip is revealed as soon as navigation starts and is held for at least
  320ms before the sweep — prefetched routes finish in milliseconds, so a
  delayed reveal made the bar invisible on the fastest navigations. A 4s
  fail-safe clears any bar whose completion signal goes missing. It also shows
  on the first full page load while the document is still loading, and it
  lives in the root layout (so `/admin` gets it too) and stays hidden on
  portal routes, which keep their own palette.
  Starts on same-origin anchor clicks and `popstate`; finishes on
  `usePathname` / `useSearchParams` changing — the App Router's documented
  replacement for `router.events`. Programmatic `router.push` with no click
  behind it (the search dialog, login redirects) does not start it; add a
  trigger at those call sites if it ever matters. Decorative, `aria-hidden`,
  with `aria-busy` on `<html>` only while it runs.
- **Instagram-style profile header (`CreatorProfileShell`)**: the `/u/[username]`
  header reads top to bottom in seven rows, modelled on Instagram's mobile
  profile (structure from the reference, all colours and type ours): a 44px
  handle bar (`@username` + `VerifiedBadge` left; owner gets 40px Alerts and
  Settings icon buttons, everyone gets the 40px `ShareProfileButton` icon
  variant in the menu slot); an avatar row (80px mobile / 128px sm / 136px md)
  with three stat columns beside it — number over `.label`, centred,
  `justify-between` on phones and clustered `justify-start` from `sm`; name then
  location stacked; the bio; the link + joined row; a full-width action row
  (visitor: one lime `FollowButton` stretched by a grid wrapper; owner: `Edit
  profile` | `Archive` | `Write`, each `flex-1`, `min-h-10`); and a topic
  highlights row — `topics` as 64px hairline circles with the mono subject
  code inside, truncated name below, each linking to `/subjects/[slug]`,
  horizontal scroll, rendered only when the creator has topics. No gradients:
  the Instagram story ring is a `border-line` hairline, never a colour sweep.
  The tab bar below it is a **dynamic registry**, not a fixed list: icon-only
  equal grid cells (columns follow the tab count, 4–8), each cell a 20px icon
  over a mono count, `min-h-12`, with `sr-only` full labels, `title`
  tooltips, and the existing 2px lime top indicator on the active cell. A tab
  renders only when its data exists — always Articles, Reposts, About;
  **Saves** (local bookmarks via the shelf store) replaces Comments on your
  own profile, exactly like Instagram's private Saved tab; **Mentions**
  appears only when approved comments by other people `@`-mention the
  profile; Archive and Alerts stay owner-only; visitors see Comments in the
  Saves slot. A Collab tab joins the registry when co-authored articles have
  a data source.

- **Subscription page (`/subscription`)**: a standalone plan-selection window
  built from the plan-select reference, not a normal site page. The site rail,
  topbar, footer, mobile tab bar and their padding are all skipped on this
  route. Reference 01's frame is literal: a thin strip of 18px-blurred portrait
  runs around the top/left/right of a top-rounded window (8–16px gaps), and the
  window's bottom runs off-screen. Inside that window the vintage portrait is
  fixed (T9EditorLIT's background-video pattern) as a full-bleed cover: the PC
  frame fills landscape screens (PC: `moody-vintage-pc.webp`, 1920x1080) and the
  tall frame fills phones (mobile: `moody-vintage-mobile.webp`, 900x1600),
  switching on viewport aspect ratio rather than width and cropped only as far
  as the aspect demands, so the head, face and lighter stay in view with mild
  vintage grading and a light readability gradient; the face stays clear and
  never moves. There is no blurred letterbox: the photo fills the window. The
  portrait owns the whole first screen: the `Select a
  [wordmark] plan.` heading (the navbar mark set inline in the serif line), a
  13px supporting line and the billing switch sit bottom-centre at the fold,
  and the cards wait below the fold. A pair of soft scroll chevrons drawn in
  code sits centred directly under the billing switch in normal flow, so it
  lands in the right place on every screen, and breathes downward in a visible
  loop as the only scroll cue; it hides below 740px-tall viewports so it never
  crowds the copy. The cards are
  not wrapped in an inner sheet; they sit directly on the portrait and
  scroll up over the face. They use reference 02's neutral
  `#0d0d0d` at 58–72% opacity with `backdrop-blur`, so the photo shows between
  and through them while prices stay readable. A fixed X close button top-right
  returns to the referring page (same-origin previous entry or referrer) and
  falls back to `/` on a direct visit. The statutory smoking warning
  (English / Hindi / Tamil) is pinned to the window's bottom-right corner as
  plain amber text with a dark shadow: right-aligned, small (a `clamp()` that
  tracks the viewport but stays 8.5–11px), no card, chip, dot or close button
  and no corner watermark. One line shows at a time on a slow GSAP crossfade
  loop; reduced motion stacks all three statically.
  A two-state Yearly / Monthly control
  (`aria-pressed`, yearly shows the 30% saving; Monthly is the default) feeds
  five 10px-radius cards: Free, Ultra, Pro, Max, Vedixa Unlock. The Vedixa card
  is the only lime-bordered one and carries a translucent dark-to-green
  gradient. Each card shows its hard quotas first (articles/24h, Vedixa
  messages, images, video, T9 cloud/RAM), then a lime-check feature list and one
  full-width pill action; Ultra/Pro carry a yellow verified check, Max/Vedixa a
  blue one. Pro adds Creator MCP, Max adds Developer MCP plus Vedixa Basic in
  the T9 apps, and Vedixa Unlock adds T9 Basic plus 2000 GB cloud and 20 GB T9
  RAM. Pill CTAs are allowed on this page only, because the reference cards are
  pill-shaped; the Vedixa action is the animated `AiButton` glass pill from the
  topbar, sized to match the 44px card CTAs. The grid is 3+2 from 640px (last
  two centred), 2-up on smaller phones with the last card spanning the row. GSAP
  runs one stagger entrance — the headline enters in three distinct moves:
  `Select a` rises on transform, the wordmark focuses in from an 8px blur,
  `plan.` wipes up under a clip-path mask, staggered 0 / 0.1 / 0.2s in the
  same 600–700ms power-out family so it reads as one composed title — plus
  the chevron loop and the warning crossfade; everything is static under
  `prefers-reduced-motion`. Prices are 199 / 499 /
  999 / 1,999,
  anchored to
  India AI plans; paid actions open a prefilled email until billing exists, and
  the footer's Articles link is replaced by Subscription.

- **Password gate for Google-only accounts (`/start`)**: the same standalone
  window as `/subscription`, used as a gate rather than an optional nudge.
  A session whose `passwordHash` is null (Google created it) is redirected here
  by the OAuth callback and by every member page that requires an account;
  setting a password is the only way through, and the only exit is sign-out.
  The window frame and desktop bottom-anchored column are shared with
  `/subscription`. Landscape keeps the older wide 16:9 `patric-pc.webp`
  portrait behind the card — the framing the user approved, with the room,
  lamp and raised hand around the column. Portrait screens use the newer
  logo-free portrait (`result_0.png`, the 4x edit of the Gemini frame) as one
  tall 1530x1750 crop: the top is cut 40px below the old head line so the
  dark ceiling band is gone, the face and raised right hand grow slightly,
  and the crop runs full width to the window's bottom edge so the torso
  continues behind the card and there is no black gap under it. It is
  exported at 2295x2625 (1.5x) so the background stays sharp on retina
  phones; there is no CSS brightness/contrast filter on it. The 55% focal
  column and the `stage / 0.875` height measurement (and its
  `ResizeObserver`) are gone, because the tall crop already carries the
  subject down the full window. The card is 72% ink with a backdrop blur —
  the same translucent-card language as `/subscription` — so the torso shows
  through it instead of a black slab, and the bottom wash is a light vignette
  (32% max) that seats the edge rather than a blackout. The card never covers
  the face at widths from 320 to 412px, and the page does not scroll at those
  sizes. The photo above the card stays untouched.
  Screens 340px and narrower get a tighter card (smaller padding, 21px
  heading, 40px field and action, no footer line). The card holds the heading,
  the signed-in address, a single password field with a Show/Hide toggle and a
  `10+ characters` hint, the four-segment strength meter, a two-by-two checklist
  of the hints that lift it, one lime action and the "signing out other
  devices" line. The checklist shares one fixed-height slot with the Google
  backup note ("Google works without one. A password adds a backup way in."):
  the note shows first, and focusing or typing in the field — or a server
  error — fades it out and slides the checklist into the same cell, so the
  card height does not change on the swap. Reduced motion swaps the two
  instantly. It is 420px on phones and widens in steps
  (460 / 540 / 600px) so the desktop card can keep the long security phrase on
  a single line; the wide sizes sit on the chest, below the mouth. The hidden
  confirm field mirrors the visible one and the existing `changeUserPassword`
  action does the write. The heading alternates every 3s between "Add a
  password?" and "Hackers can't easily access BlackStudy." with "Hackers" in
  red; both phrases share one grid cell, so the taller one sets the height and
  the form never shifts (two lines on a phone, one on the wide card), and
  reduced motion keeps the first phrase. A four-segment strength bar under the
  field labels the password Weak / Okay / Good / Strong from the same policy
  the action enforces. The music control is one floating notch pill,
  top-centre 3-4px from the screen edge inside its own soft blur halo: note
  tile, `Music off/on` label, a four-bar waveform that animates only while
  audio actually plays, and a speaker toggle (`aria-pressed`). The pill is
  `bg-ink/70` with `backdrop-blur-2xl` and a soft lime glow; it sizes fluidly
  (216-252px wide, 40-42px tall), drops in once with a blur, then sways 3px
  across and 1px down over 5.5s while the taller halo breathes behind it — the
  screen gap stays 3-4px and the halo is free to spill over the window frame.
  This is the one intentional "phone notch" element, not a bar inside the
  frame. Sign-out keeps `/subscription`'s fixed top-right X, so the pill stays
  playback-only. That is a bounded exception to the translucent-card rule
  already granted to `/subscription`.
  Audio never autoplays with sound; the first tap unlocks `play()` inside the
  gesture, fades to 0.45 over 600ms, loops the 56s mono track, pauses on
  `visibilitychange`, and stops on mute, sign-out and unmount. The drift and
  waveform both stop under `prefers-reduced-motion`.

- **Write editor cover gallery (`/write`)**: the cover section manages 1–3 covers per article (`ArticleCoverManager`, `src/components/forms/article-cover-manager.tsx`, backed by `articles.cover_gallery_json` from `migrations/0019_article_cover_gallery.sql` and `src/lib/cover-gallery.ts`). Cover 1 is the hero (article header, card tint, share preview) and covers 2–3 join it as a swipeable gallery (`ArticleCoverGallery`), so the editor mirrors the reader exactly. Each slot carries its own URL, credit, fill/fit mode, 100–180% zoom, and a tap-to-set focal point shown as a lime crosshair; ordering is explicit (`Make primary`, move up/down). Paste is first-class: a clipboard image (Windows Ctrl/Cmd+V or Android Gboard) lands in the first empty slot, an image URL fills it as text, and drag-drop does the same. The editor posts `coverGalleryJson` next to the legacy `coverImageUrl`, so older single-cover rows keep working untouched.
- **Notion-style blocks & post chime**: the body toolbar inserts `:::callout` (note/tip/warn tone), `:::toggle` spoiler blocks, and a GFM/Notion to-do checklist (`- [ ]` / `- [x]`, rendered as native disabled checkboxes tinted with the article accent and struck through once done) — all parsed by `markdownToTiptapDoc` and rendered by `TiptapRenderer` — and the Schedule/Publish buttons unlock Web Audio then queue a Facebook-style two-note chime (`src/lib/sound-effects.ts`) that plays on the destination article page (`ArticleMotionLayer`); a failed submit clears the queued tone.
- **Embeds, marks & inline TOC (`/write`)**: a body line that is exactly a YouTube/Vimeo URL becomes a responsive 16:9 `video` block (`youtube-nocookie.com` and `player.vimeo.com` only — `sanitizeVideoSrc` re-whitelists the src at parse, sanitize and render time, so no raw iframe src is ever trusted; CSP `frame-src` lists both hosts). Any other bare URL line becomes a `bookmark` card (favicon-less: accent icon, host + path, opens in a new tab with `nofollow`). `:::toc` inserts an inline "In this article" nav built from the same deterministic headings as the sidebar TOC. Inline marks: `~~strikethrough~~` (`<del>`, muted) and `==highlight==` (`<mark>` tinted 22% of the article accent), both in the toolbar next to Bold/Italic. The parser gained a progress guarantee — an unknown `:::marker` or a rejected image URL line is skipped instead of spinning, fixing a pre-existing event-loop hang in `markdownToTiptapDoc` that autosave/publish both run through.

## Feed (`/feed`)

- **Prime Video-style wall, PC + phone.** `/feed` replaces `/library` in
  the desktop rail (`site-sidebar.tsx`) and the topbar quick-nav; the phone
  bottom dock gives Feed its own tab. The `/library` route itself is untouched
  — it stays reachable (row "See more", resource pages, `?programme=` links)
  and only the desktop nav entries moved. Both 404 screens' secondary button
  points at `/feed` too. On `/feed` the rail is hidden entirely
  (`site-frame.tsx`): the page is a full-bleed black canvas in both themes.
  The custom top bar and phone dock are preserved on every width; on PC the nav
  starts flush and transparent over the billboard (a soft top gradient instead
  of a panel) and morphs into a floating frosted glass pill inset from the
  viewport edges once the wall scrolls under it (`data-scrolled`), matching the
  two nav states in `references/Feed/`. Hero copy, row headings and card tracks
  share one `clamp(24px, 4.7vw, 90px)` gutter, tightened to 16px on phones
  (`--feed-gutter`).
- **Structure** (`src/app/(site)/feed/page.tsx`): a full-bleed `FeedHero`
  billboard over horizontal `FeedRow` shelves — Continue reading (local shelf
  history), Top 10 subjects (ranked), the promo units, Latest articles,
  Subjects, the live exam schedule, Notes/papers/videos, Programmes (tall 2:3
  cards, the placeholder shelf for the coming ebooks). The shelf order is the
  `feed_row_order` setting the admin edits; the page maps keys to these fixed
  rows so a missing or edited value can never blank the wall. Presentation
  only: every row reads the same queries `/library`, `/articles` and
  `/subjects` already use, so there is no feed-exclusive data model.
- **Loading screen** (`feed-loader.tsx`): a three-second water-fill splash on
  every entry into `/feed` — fresh load, rail click, or back from an article.
  The overlay renders only while `usePathname()` is `/feed`, so leaving and
  re-entering unmounts and recreates it, which restarts its CSS clocks without
  any replay flag. Pure black, black like the Framer reference: the BlackStudy
  wordmark is stacked twice — a 40% ghost and a white copy clipped to the
  rising level — with a small right-aligned `LOADING 46%` sans readout counted
  by a CSS counter so it runs from first paint instead of hydration, and no
  crest line at the water level. The fill is a CSS animation too, so the three
  seconds start at first paint; a slow dev compile cannot stretch it. At 100%
  it holds for half a second before a 500ms CSS fade; a zero-duration step at
  4s removes the invisible overlay from hit-testing. Scroll stays locked for
  exactly the wall's lifetime, a `progressbar` exposes the live value, a late
  hydration that finds the clock already finished simply hides the overlay,
  `prefers-reduced-motion` removes it before paint, and `<noscript>` hides it
  when JavaScript is off.
- **Hero** (`feed-hero.tsx`): cross-fading slides (7s), circular prev/next
  revealed on hover/focus, dots + an APG-compliant rotation stop/start control
  that stays visually hidden until keyboard focus. Follows the W3C APG
  carousel pattern — `aria-roledescription="carousel"`, each slide a `group`
  labelled "n of N", inactive slides `aria-hidden`, `aria-live="off"` while
  auto-rotating and `polite` once the reader stops it. Rotation pauses on
  hover and on keyboard focus, and never starts under `prefers-reduced-motion`
  (`references/feed-prime-video-style/02-carousel-a11y-and-scroll-snap.md`).
- **Phone card deck** (`feed-card-deck.tsx`, reference
  `references/Feed/card4phoneview.jpg` and `card4image in swipe time phone view.jpg`):
  the billboard hero above keeps its original phone banner; the phone-only
  deck is a separate "For you" row rendered right after Continue reading
  (`feed/page.tsx`, inside the `continue` row). The slides are a stacked
  board, not a flat rail: the active card sits on top, the previous and next
  cards peek from behind at ±26px, scaled 0.955 and dimmed to 45%, and the
  rest wait hidden. The front card follows the finger with a clamped ±12°
  rotation; a release past 22% of the card width (or a flick over 0.35 px/ms,
  `lib/hero-swipe.ts`, pure and unit-tested) flings it off-screen while the
  card underneath rises into place; a slower drag springs back. A 7s tick
  advances the stack until the first touch stops it for the session. A
  vertical press hands the gesture back to the page (`touch-action: pan-y`), a
  drag swallows the trailing click so a swipe never opens a card, non-active
  cards are `inert`, and keyboard focus promotes a card. Each card carries the
  art, eyebrow pill, title, meta line, a full-width white CTA and the square
  Save toggle. Phones never mount a `<video>` and skip the IndexedDB video
  prime, so a visitor does not download a trailer for the deck.
- **Nine admin-managed hero slots** (`migrations/0033_hero_slots.sql`,
  `db/hero-slots.ts`, `lib/feed-hero-slots.ts`): `/admin/feed` edits exactly
  nine ordered slots. A slot is either `auto` (one of the live queries:
  featured, exam, fresh, subject, resource, programme, review, subjectNext) or
  `custom` (its own eyebrow/title/dek/href/cta/image/video/chip/meta). Disabled,
  empty or unresolvable slots are skipped, so the dot count always matches the
  rendered slides; the pure `buildHeroSlides` resolver is unit-tested
  (`tests/unit/feed-hero-slots.test.ts`) and falls back to the auto defaults
  when the table is empty. The current custom slot is the CC Python trailer.
- **Hero video** (`feed-hero.tsx`): a custom slot may point at a trailer stored
  as a GitHub Release asset (`/api/videos/asset/<name>`) or at a locally
  bundled mp4 (`public/videos/hero/`, fetched with
  `bun run hero:video <youtube-url> <slug>` via yt-dlp). The GitHub path is the
  default for new uploads: `/admin/feed` has a video library that uploads
  MP4/WebM/MOV files (24 MB cap) to one rolling release (`feed-videos` by
  default), lists/deletes assets, and fills a chosen slot's video field with the
  proxy path. Uploads run through `POST /admin/api/feed-videos` (a route
  handler, not a Server Action, so the 1 MB action body limit does not apply)
  and use a Worker secret token with `Contents: read and write`; the token is
  never sent to the browser. `/api/videos/asset/[name]` streams the release
  asset from the same origin with byte-range support, replaces GitHub's
  attachment disposition so `<video>` can play inline, and marks the
  timestamped names immutable for a year. The client additionally stores the
  blob in IndexedDB (`video-cache.ts`, database `blackstudy-videos`) and swaps
  in an object URL on a repeat visit, so the trailer starts without a network
  round trip; a blocked or full database falls back to the proxy URL. The
  `<video>` sits above the poster image with `muted playsInline preload="auto"`;
  the active slide calls `play()` from an effect (no `autoPlay` attribute, so
  nine videos never burst on mount), a load error falls back to the poster
  (`onError`), and reduced motion holds the poster/first frame. It does not
  loop: while a video slide is active the 7s shelf timer stands down and the
  carousel advances when the trailer ends (`onEnded`), so a 45s trailer is never
  chopped mid-scene. When the active slide actually has a video, a circular
  speaker toggle sits at the hero's top-right (same gutter as the copy): it
  flips one shared `muted` state across the videos without restarting the
  ken-burns, exposes `aria-pressed`, and is hidden under reduced motion. The CC
  Python trailer still ships from `public/`; it can be moved to the release
  store from the admin page at any time.
- **Feed controls** (`/admin/feed`, migrations `0033_hero_slots.sql` and
  `0035_feed_promos.sql`): the day-to-day knobs live on one page. Each hero slot
  has ↑/↓ buttons that swap its contents with the neighbour (`swapHeroSlots`,
  positions stay 1..9). Shelf order is a `feed_row_order` JSON array in
  `site_settings`; the page lists every row with ↑/↓ controls, and
  `resolveFeedRowOrder` drops unknown keys and appends missing ones in the
  shipped order. Promo units live in `feed_promos` (label, headline, pitch,
  CTA, optional 16:9 art, enabled flag, position) and can be added, edited,
  reordered or deleted; every save revalidates `/feed`. New promos append to
  the end, edits never reshuffle the wall. The same page owns the GitHub
  Releases video library: upload/delete a trailer and fill any slot's video
  field without editing the database by hand.
- **Phone app pass** (`feed-mobile-tabs.tsx`, phone breakpoint in
  `globals.css`): below `lg` the wall follows the Prime phone app captures in
  `references/Feed/` while keeping BlackStudy's custom top bar and bottom dock.
  A scrollable pill strip (Feed active in lime, then Articles/Subjects/Library/
  Exams/Programmes) sits under the top bar above the hero. The billboard keeps
  its original phone banner (`clamp(360px, 54vh, 470px)`, `1 / 9` counter,
  compact copy). Under Continue reading the wall gains the phone-only "For
  you" card deck described above — stacked cards, GSAP drag/fling, no counter
  or video. Rows use the 16px phone gutter, a 32px icon-only "See more"
  chevron, 63vw landscape cards and 45vw portrait posters, and the custom top
  bar's controls get a few pixels of extra breathing room at 360px so the menu
  stays fully tappable.
- **Promo unit** (`feed-promo-card.tsx`, `feed_promos`): the phone-only
  full-width card from the Prime app's MX Player slot — 16:9 art, bottom bar
  with a lime mark, tiny eyebrow, one-line pitch and filled CTA, plus a caption
  underneath. It is presentation-only (`FeedPromo` props: href, eyebrow, title,
  blurb, cta, caption, optional image); the page renders every enabled row in
  the admin's order (up to four) at the Promotions shelf. The seed row is the
  in-house Vedixa AI unit linking to `/subscription`, and campaign slots can
  add a 16:9 image or keep the typographic art.
- **Rows** (`feed-row.tsx`): `scroll-snap-type: x mandatory` flex track with
  `scroll-padding-left` set to the shared gutter (so the first card snaps to
  the gutter instead of jumping), hidden scrollbars, clean hard edges like the
  reference wall, and arrows revealed on row hover/focus. On phones the header
  collapses "See more" to a 32px chevron button that stays on the heading's
  baseline, matching the app rows. Cards (`feed-card.tsx`) are 16:9 media at
  `clamp(200px, 17.9vw, 344px)` with a status chip; the resting shelf is pure
  artwork, and the title + meta
  fade in over the art on hover/focus like Prime. Save sits *outside* the
  anchor so a button is never nested in a link; it writes the same
  `blackstudy.bookmarks.v1` shelf `/library` reads. Items without a cover get
  an editorial title card (kind-tinted gradient, dot grid, kind label, glyph,
  and the item's own title printed on the art) instead of a dead black tile.
  Subjects, programmes and exams get no Save — the shelf resolves those slugs
  to `/library/<slug>` and would link wrong.
- **Row variants** (`variant` prop): `portrait` switches the card to the
  reference's tall 2:3 poster (`clamp(176px, 13.5vw, 258px)`) for the
  Programmes/ebooks shelf; `ranked` prints the oversized hollow rank number
  (`text-white/15`) on the black canvas beside each card for the Top 10 row.
  The same horizontal shelf and ghost rank are used on phones — the number
  never sits inside the blurred card art where it washed out. Because touch
  screens have no hover, standard cards keep their title/meta copy (and Save
  button) visible below `lg`, while desktop keeps the hover reveal. The same
  keep-the-whole-cover rule applies everywhere on the wall: the billboard art
  and trailer, landscape shelf cards, the hover preview and the phone deck all
  use contain-fit over a blurred copy of the same image, so baked-in banner
  text and video frames are never sliced by cover-cropping. Pointer devices
  still get hover previews: hovering a landscape card raises a `FeedPreview` above the track —
  a 1.55× wider card (capped at 560px and flipped left near the right edge)
  with the art, chip, title, meta, description and kind/Open footer. It is
  rendered outside the scroller so the track cannot clip it, disappears on
  scroll/leave, and is `aria-hidden`/untabbable because the card itself stays
  the accessible control.

- **Motion (GSAP 3.15)**: `gsap` + `ScrollTrigger` own every feed animation —
  hero ken-burns (`scale 1.02 → 1` over the slide interval — deliberately small
  so contain-fitted covers stay uncropped) with a staggered
  copy rise per slide change, row reveal on first viewport entry
  (`once: true`), and eased `scrollLeft` tweens for the row arrows. All of it
  lives in client `useEffect`s wrapped in `gsap.context()` (revert on cleanup)
  and is skipped entirely under `prefers-reduced-motion`; SSR output never
  depends on it. Plan + mapping: `references/feed-prime-video-style/03-comparison-and-gsap-plan.md`.

## Links

- Internal links use `next/link` and stay in the same tab.
- Any link that leaves the site (`http://` or `https://`) opens in a new tab:
  `target="_blank" rel="noopener noreferrer"`. Add `nofollow` when the target is
  user-submitted or unverified.
- `mailto:` hands off to the mail app, so it keeps the default same-tab
  behaviour instead of opening a blank tab.

## Motion

- One entrance animation per section, 600ms, translateY 14px, soft ease.
- Hover transitions are 150ms and color/border only. The one exception is the
  rise-cell fill (200ms, transform, bottom-up).
- Respect `prefers-reduced-motion`. Never animate layout properties.
- No parallax, typewriter effects, or scroll-jacking. The subject band is the
  one allowed text scroller: a **vertical** focus list where words step upward
  past a focal line — sharp, bright and arrow-marked in the middle, blurred,
  faded and set back in depth with distance above and below. Position, tilt,
  blur, opacity and depth are all computed from the distance to the centre, so
  the list reads as an arc curving away, never as a flat or uniformly tilted
  stack. The band carries no other content — no heading strip, no chip list —
  and is decorative: `aria-hidden`, no links, stops on hover, removed entirely
  for reduced motion. Modelled on Jitter's "Blur: Text Scroller" template.
- The wordmark gets one settle on load (520ms, a 3px rise and fade) and takes
  lime on hover. It is inline SVG paths, so it costs no font request and never
  delays the first screen.
- **Home reviews**: one quote at a time, cross-fading every ~5s with a 10px
  rise, never several at once. The quotes are stacked in a single grid cell so
  the block keeps a fixed height and nothing below it jumps. Inactive quotes
  are `inert` and `aria-hidden`. It stops on hover for a real pointer; reduced
  motion gets the plain static list instead.
- **Site-user count (homepage hero)**: it counts 0 to the current total,
  holds, fades, and replays every ~6s. Each replay re-reads the total from
  `src/lib/site-users.ts`: a straight line from the admin's "users so far"
  (default 0 on 1 Dec) to the goal (default 890 by 25 Dec), following the
  exact clock. Saving a new starting count re-anchors the line to that
  moment, so a real spike or a quiet month can be recorded without visitor
  tracking. The UI shows only the number and "users"; no target, progress bar
  or dates. On `prefers-reduced-motion`, the current total is shown
  immediately and does not animate. Stop the loop while the counter is
  offscreen.
- **Course slot (homepage headline)**: the inline course picker swaps its
  word with a 420ms rise and redraws a 1px lime rule; the option list steps
  in from above in 180ms. While no course is picked, the rule pulses
  (opacity 1 → 0.45 over 1.6s) and the chevron keeps bobbing on a slow
  loop — an open invitation to tap that ends as soon as a selection exists
  (both classes are gated on `selected === null`). A real pick fires one
  one-shot particle burst from the slot: three.js loaded on demand (never
  on first paint, never cross-tab), ≤46 points, disposed within ~1s. The
  card grid below rises once on a course change. All of it is off under
  `prefers-reduced-motion`.

## Copy

The voice sheet, reading level, and before/after examples live in
`docs/copy.md`. The short version:

- The reader is an Indian BCA student on a phone, reading English as a second
  or third language. Assume three seconds of attention.
- Front-load the noun. One idea per sentence. Aim for 12 words or fewer on the
  first screen.
- Class 8–10 reading level. Common words, active voice, verb-first buttons.
- Plain, specific, second person. "Open the 2024 paper", not "Unlock insights".
- Name the constraint: "No account", "links only", "moderated after posting".
- Avoid superlatives, fake urgency, idioms, em dashes, and claims the product
  cannot support.
- Empty, error, and success states say what happened and what to do next.
- Use sentence case for headings. No Title Case Every Word.
- Indian English spelling (`organisation`, `normalisation`) in catalog copy.

## Private diary

- **Three routes, one book**: `/diary` (timeline, search, cover, exports), `/diary/new` and `/diary/[id]` (editor), plus `/diary/calendar` (month view). All are `force-dynamic`, `robots: noindex`, and require a signed-in account *with* a password — signed-out visits bounce to `/login?next=…`, unknown or non-owned ids return the real 404. No diary row reaches profiles, feeds, sitemap, RSS, public APIs, or `/mcp`.
- **Calendar (`/diary/calendar`)**: header is eyebrow + one serif `h1` = the month (`December 2026`), a one-line count (`N pages across M days · current streak`), and quiet `prev / Today / next` outline links with `New page` as the single lime action. The grid is a `table-fixed` Sunday-first month with hairline cells: `forest/30` empty days, `forest/70` written days, a lime count pill, and two-letter mood chips (`gr go ok lo tu`) whose full word rides in `title`. Days are keyed with the same IST `dayKey` as the streak (`src/lib/diary-month.ts`), so a page is counted on exactly one day. Adjacent-month days render dimmed and never count toward totals.
- **Audience picker (`DiaryVisibilityField`)**: two radio cards, `Private` (default) and `Friends`, inside a fieldset with the legend *Who can read this page*. Selected state is `border-lime` + `bg-lime/5`, focus is a lime ring on the whole card. `friends` means mutual followers only — both follow edges are checked per request (`src/db/diary-friend-queries.ts`) — and the editor states that under the control. Unknown form values collapse to `private` (`src/lib/diary-visibility.ts`); the column default is `private` (`migrations/0031_diary_page_visibility.sql`).
- **Friends tier on the profile**: `/u/[username]` gains a `Friends diary` tab only for a signed-in mutual follower when at least one page is shared; it lists the shared pages as hairline rows (date, mood, tags, serif title, body) under an eyebrow that says plainly that every other page stays private. Non-followers, one-way followers, signed-out visitors and the owner never see the tab, and `?tab=friends` falls back to Articles when there is nothing to show. `/diary` shows the owner a `N pages shared with friends` status line, marks those pages with a lime `Friends` pill in the list, and the JSON/Markdown export carries `visibility`.
- **Unlock stage (`/diary/unlock`)**: a standalone dark window, the same shell as `/subscription` (no rail, topbar, footer or tab bar, `data-theme-lock="dark"`), because the lock is its own room even when the reader picked the paper theme. It is one scene, not a settings form: a closed diary drawn in CSS (cloth cover, hairline lime frame, page stack, hanging ribbon), the title of the book on the cover, one lamp pool, a vignette, and a static paper-grain dot layer. Left column on `lg`: book, eyebrow, one serif `h1` ("The book is closed."), a 36ch explanation and two hairline stats (pages waiting, PIN changed). Right column: a 10px-radius plate with the PIN slots, keypad, primary action and the password / recovery links. On phones the book sits beside the heading, the explanation follows as one short paragraph, then the plate, with the page count under the pad so the keypad and primary action stay above the fold. This is a bounded exception to the "no gradients, glows" rule: the lamp, vignette and page edges are physical light and paper, not UI decoration. Motion is one composed entrance (book settles, copy rises 140ms later, plate 220ms later) and exactly one success beat: a wrong PIN jolts the book with the pad shake, a correct PIN swings the cover on its left hinge (760ms, `rotateY(-154deg)`), then navigates. The open book is the last frame, so the screen never sits blank while the diary loads; the unlock actions deliberately skip `revalidatePath`, because refreshing the gate would redirect on the now-unlocked session and cut the swing short. The cover is never the uploaded cover art; a locked book does not reveal its face. Reduced motion opens and navigates without the swing.
- **Face unlock (`src/components/diary/solid/face-unlock.jsx`)**: the one SolidJS island in the app, mounted from a React host on the unlock stage. It is a compact row inside the plate: a 76px face outline in four lime corner brackets, an eyebrow `FACE LOGIN`, the serif line `Hello.`, one honest sentence about the device check, and one lime outline button. The frame is an illustration of the device prompt, never a camera feed — WebAuthn keeps the face or fingerprint on the device and no biometric image is uploaded. While the device prompt is open the copy and frame switch to `Scanning…`; reduced motion drops the breathing animation. The existing PIN keypad and password link stay as they are, so face unlock is a convenience on top of the PIN.

## Discussions & trust signals

- **Reading is open; posting requires an ID**: viewing notes, papers, search, articles, reviews, and comment threads never requires login. Posting reviews (`reviews`), article comments, or thread replies (`comments`) requires a signed-in user session.
- **Reply and Report only**: discussions on `/articles/[slug]`, `/reviews`, and `/library/[slug]` use Reddit-style collapsible nested thread trunks with circular DPs, `@username`, `VerifiedBadge`, `OP`/`Verified` pills, and timestamps, but deliberately omit likes, dislikes, upvotes, and downvotes.
- **Article action pills & collaborative reading skin (`/articles/[slug]`)**: published articles include compact pill controls (`ArticleActionPills`) for `Comments` (count linking to `#discussion`), `Repost` (opens an X-style portaled menu offering `Repost` / `Undo repost` and `Quote`, with a native `<dialog>` composer saving up to 280-char commentary onto `article_reposts.quote_note` displayed cleanly above quoted guides inside the creator `Reposts` tab), `Share` (native share / copy permalink), and `Save` (saved locally without login into `/bookmarks`). Article tags inside `/articles/[slug]` render flat YouTube-style borderless inline hashtags styled in `Plus Jakarta Sans` (`--font-tag-sans`, capped to 5), `@mentions` in article bodies/comments are capped at 10, and multi-author guides (`1` lead author + up to `4` co-authors = max `5` contributors in `article_collaborators`) render YouTube-style stacked overlapping circular DPs (`ArticleCollaboratorsByline` + expandable collaborator popover), feed each co-author's profile `Collab` tab (`/u/[username]?tab=collab`), and propagate cover-derived background (`background`), cover-tinted sidebar ink (`sidebarBackground` + active accent icon), vibrant +20% boosted cover-matched footer wordmark gradients (`wordmarkTop` >= 7.2:1 / `wordmarkMid` / `wordmarkBot` + matching `drop-shadow` glow preserving the classic glowing fade without `clipPath` cropping), and WCAG-safe accents (`article-theme.ts` olive/magenta saturation guardrails) across the full `/articles/[slug]` `<main>` canvas, left desktop `SiteSidebar`, and flush bottom `SiteFooter` (`pb-0`) via `:has(#article-page-root)` (while `Topbar` and `BottomTabBar` keep dark chrome), paired with a visible `z-20` `pointer-events-none` finger/pointer water-ripple canvas + GSAP `ScrollTrigger` prose/cover/table/card choreography (`ArticleMotionLayer`, idle-sleeping when untouched and disabled under `prefers-reduced-motion`).
- **Verified account perks**: accounts with `verifiedBadge = 1` rank first in search results (`/api/search`, `listArticles`, creator search), reviews, and top-level discussion comments, display `VerifiedBadge`, publish articles directly without holding in the first-article moderation queue, and receive higher hourly write quotas.
- **Error & missing routes**: `(site)/error.tsx`, `(site)/not-found.tsx`, and `app/not-found.tsx` render a full-screen `ErrorRobotScreen` (`fixed inset-0 z-[70]`, `data-error-screen="true"` hiding background chrome) pairing `Try again` and `Go home` (`/`) controls with `GlassShatterCanvas` (dual desktop/mobile break patterns) and shoulder-locked ceramic mini-bot animation (static settled state under `prefers-reduced-motion`).
- **Phone-only bottom floating pill (`BottomTabBar`, `< 1024px`)**: renders a floating frosted dock (`px-4`, `h-[60px]`, `max-w-[440px]`, ~92% phone viewport width matching Pixel/Instagram proportions: 414x60px on 449px width, 18px bottom inset) carrying the 5 primary tabs (`Home`, `Library`, `Articles`, `Exams`, `Profile [DP]`) with the same Lucide SVG family (`Home`, `LibraryBig`, `FileText`, `CalendarDays`, `User`/DP) as the desktop rail, an optimistic-tap GPU-accelerated `w-1/5` moving `<ul>` carrier (`translate3d`, fast smooth `260ms cubic-bezier(0.22, 1, 0.36, 1)`) holding the `84px` `2.mp4` conical spotlight polygon (`clip-path: polygon(30% 0, 70% 0, 100% 100%, 0% 100%)`) + `34px × 4px` top glowing lime indicator bar (`.bs-dock-spotlight-track` + `.bs-dock-spotlight-beam` + `.bs-dock-icon-active` bounce), live signed-in avatar DP + unread indicator, tap-to-top, and `sr-only` accessibility labels; `<MobileMenu />` opens cleanly from the mobile `Topbar` hamburger trigger while desktop (`lg+`) keeps its left icon rail unchanged.
- **Isolated Developer & Reference Portal (`/developer`, `/docs`, `/api-docs`)**: `/developer` (with `/devloper` redirect), `/docs`, and `/api-docs` bypass BlackStudy's sidebar, topbar, lime theme, and editorial typography (`SiteFrame` renders `PortalShell` edge-to-edge under `.portal-universe`). They keep the BlackStudy name (paired with `Developers`, `Reference`, or `API v1` badges) inside a separate dark-carbon + orange palette (`#0A0A0B` / `#0E0E10` / `#F36712` / `#EDEDEF`) and scoped `next/font/google` families (`Archivo` + `Geist` + `JetBrains_Mono`), featuring `ProtocolMeshCanvas`, measured `ResizeObserver` sliding tier tabs, 4-stage live `POST /mcp` request tracer + `GET /api/v1/*` runner, downloadable `blackstudy-catalog` skill (`/api/v1/skills`), the main-site `FooterDockWordmark` in the portal footer (same logic as `SiteFooter`: an inline-size container wrapper, `cqw` sizing capped at 140px, lime `.giant-wordmark` gradient, drag pull on touch), an info bar under the portal header with the update date and the live counts (18 MCP tools, 16 REST v1 routes, 20 D1 tables), and MDN-organized `/docs` with interactive `MdnDomainInspector`, animated TOC bar, and mobile-first cards + desktop tables (flat solid orange buttons with no gradient or glow, hairline section bands with no hatch pattern, cards at 8px radius with no spotlight glow, sentence-case headings, counts derived from `LIVE_MCP_TOOLS` / `MDN_SIDEBAR_GROUPS` where the UI prints them; snappy `150–250ms` ease-out & tactile `scale(0.97)` press physics, all disabled cleanly under `prefers-reduced-motion`). Meanwhile main footer keeps a giant lime `BLACKSTUDY` wordmark and omits `/admin` public links (security stays enforced server-side by `getAdminSession()` + `assertSameOrigin()`).
- **Rotating partner perspectives (`PartnerQuotesSection`)**: sits directly above `What students say` (`Student reviews`) on `/` (`src/components/partner-quotes-section.tsx`). Cycles cleanly every 3.8s via `IntersectionObserver` + `gsap.delayedCall` starting with **Harshit Sharma** (`AI Innovation Partner`, `public/avatars/harshit-sharma.jpg`, `#A855F7` violet ring + `#C8F169` lime highlight on `intelligent.`) and then **Aanchal Uttmani** (`Creative Experience Lead`, `public/avatars/aanchal-uttmani.jpg`, `#38BDF8` aqua ring + `#C8F169` lime highlight on `attention` before `. It earns it.`), framed with tight mobile spacing (`py-7 sm:py-12`), open borderless right-DP lockup (`50px`/`54px`), zero progress bar UI, full-section feathered cursor glow, decoupled `scrub` depth across scroll, 3D `gsap.quickTo` tilt, mobile swipe switching, and static reduced-motion fallback.
- **Founder manifesto quote (`FounderQuoteSection`)**: sits right after the homepage `Share your study material` block above `SubjectFocusScroller` (`src/components/founder-quote-section.tsx`). Renders `"Nothing is new, everything is a combination of two or more things."` with pure `gsap` + `ScrollTrigger` (`gsap.context` + `gsap.matchMedia`, reset-replay on scroll entry): every word enters with 3D `rotationX` / `scale` / `skewY` spring and luminance flash (`#A8A7A0` slate -> `#F1F0E8` warm ivory), dual plates (`#E86A28` sunlit terracotta + `#C8F169` electric lime) collide onto `combination` releasing four micro-sparks + SVG stroke-drawn twin arcs, and an ongoing offscreen-paused ~3s rhythmic reading wave + hover/tap bounce keep every word kinetic. Below the quote sits an open borderless lockup (`Tarun Dilwal` / `Founder & Creative Director`) with the `50px`/`54px` portrait DP (`public/avatars/tarun-dilwal.jpg`) anchored on the **right** inside a pulsing terracotta ring (static immediate fallback under `prefers-reduced-motion`).

## Creator MCP

- **One identity source**: `src/lib/brand.ts` holds the founder (`Tarun Dilwal`, `Founder & Creative Director`, `"Nothing is new, everything is a combination of two or more things."`), `Vedixa AI`, and the two creative leads (`Harshit Sharma`, `AI Innovation Partner`; `Aanchal Uttmani`, `Creative Experience Lead`) with their exact homepage quotes. The homepage, JSON-LD, `get_studio_identity` and `get_setup_guide` all read from it, so an AI cannot quote a different founder or role.
- **Logo**: a lime `#C8F169` rounded-square tile with a near-black `#0B0D0C` open-book glyph and a `#245C4A` sage page/edge. `public/creator-mcp/blackstudy-icon-512.png` is the primary `logo_uri` and first `serverInfo.icons` entry; `256`, `128` and `64` PNGs cover smaller connector surfaces; the SVG is secondary because some clients do not rasterise SVG. Provider-specific setup may still require uploading the icon in Google Connected Console or ChatGPT app settings; MCP metadata alone does not guarantee the client tile changes.
- **Two servers, one URL shape**: public read-only `/mcp` (catalog) and authenticated `/mcp/creator` (writes + catalog). The creator server advertises OAuth 2.1 + PKCE with DCR, `WWW-Authenticate: … resource_metadata` on 401, RFC 9207 `iss`, and loopback redirects with variable ports for CLI clients. The access token is the only authority; the request never names a user.
- **File submissions, not link-only**: `upload_study_file` accepts base64 PDF/JPG/PNG/WebP (PDF ≤ 1 MiB in D1; images ≤ 1 MiB, or 5 MiB with a CDN), `submit_study_material` writes a `pending` contribution with `source = mcp`, and `get_submission` returns `resource_link` blocks. Approval in `/admin/contributions` publishes the paper and inserts the paired `paper_solutions` row. Nothing is public before that approval.
- **Full profile editing, without account-takeover levers**: `get_my_profile` returns the whole self-view (public fields, own email/phone, counts, views, followers), `update_my_profile` edits display name, @username, bio, location, website, GitHub/LinkedIn/Instagram/YouTube/X, custom links and avatar with partial semantics (omitted keeps, empty clears, `customLinks: []` clears), and `upload_my_avatar` stores a base64 JPG/PNG/WebP and sets the DP in one call. Email and phone stay read-only through MCP: changing a login identifier needs a verified inbox flow, which a bearer token must not bypass. Username changes run the same reserved-word, regex and uniqueness checks as the web editor.
- **Deliberate refusals**: no server-side URL import (SSRF and copyright), no PDF text extraction in the Worker (CPU/memory and rights), no AI comments/replies, no media deletion. Base64 upload plus a human review is the supported path; the AI is told to refuse paid textbook PDFs and scans it has no right to share.
- **Writing skills over MCP**: `list_skills` / `get_skill` serve three client-agnostic playbooks — `article-pipeline` (seven stages, a hard gate after each), `research-method` (source hierarchy, claim table, stop rule) and `attention-hooks` (the 3-second test plus the title rules) — so any connected AI reads the same quality path before drafting instead of improvising. Built 2026-12-14 from `skills/article-pipeline/`, with OpenCode-specific tooling stripped out.
- **Honest client matrix**: Gemini, ChatGPT, Claude and Grok expose native custom MCP connectors. GitHub Copilot (VS Code), Qwen Code, Kimi Code and Mistral Vibe are MCP clients, not hosted connectors. DeepSeek, Microsoft 365 Copilot (outside Copilot Studio) and Arena AI have no native MCP host, so the setup page labels them as a bridge. Verified against vendor docs on 2026-12-08; Kimi re-verified 2026-12-14 — the Kimi Code CLI has no `kimi mcp add` command (subcommand list: login/acp/web/doctor/export/provider/...), so the guide uses `~/.kimi-code/mcp.json`, the TUI `/mcp-config`, and OAuth via `/mcp-config login`. Plan and region gates are stated next to the steps instead of being hidden.

## Client cache (IndexedDB)

- **Why**: every client `fetch("/api/...")` is one Cloudflare Worker request
  against the Workers Free budget (100,000/day) plus D1 row reads. Repeat
  traffic — re-typed search terms, `/api/auth/me` on every navigation, the
  picker reopening the same query — is served from the browser instead. This
  layer owns API JSON only; documents, RSC payloads and static files are
  owned by the service worker in *Hybrid cache architecture* below.
- **Where**: `src/lib/cache/` —
  - `cache-store.ts`: IndexedDB (`blackstudy-cache`, `entries` store; the
    service worker's `pages` store lives in the same database at schema
    version 2) with a 1000-entry oldest-first eviction cap,
    `QuotaExceededError` clear-and-retry, and an automatic in-memory
    fallback for private mode, blocked storage, SSR and unit tests (Bun has
    no IndexedDB). Every operation fails soft: a broken cache must never
    break a fetch.
  - `cached-fetch.ts`: `cachedFetchJson()` stale-while-revalidate over that
    store — fresh reads skip the network, stale reads return instantly and
    revalidate in the background (deduped per key), misses go to the network.
    HTTP errors throw `CacheHttpError` and are never cached; a network failure
    serves the expired copy instead of an empty screen. `invalidateCache(prefix)`
    drops matching entries; `getCacheStats()` exposes hits/misses/network counts
    (used by `tests/unit/cache.test.ts`).
  - `auth-gen.ts`: the `bs_auth_gen` cookie (bumped by `bumpAuthGeneration()`
    in `src/lib/auth.ts` on session create/revoke) is folded into auth cache
    keys via `varyKey`, so login, logout and account switches invalidate
    `/api/auth/me` and `/api/auth/accounts` with no client-side hooks.
- **Wired call sites**: search pill + search dialog (`/api/search`, 5 min
  fresh / 30 min stale, public — no `varyKey` needed), article media picker
  (`/api/media/search`, 5/30 min; GIPHY stays uncached — external API),
  `useAuthUser` (`/api/auth/me`, 20 s / 90 s + auth generation), account
  switcher (`/api/auth/accounts`, 20/90 s), creator token hub
  (`/api/creator/tokens`, 60 s / 5 min + auth generation on both calls —
  the list is per-account, so a key without it could outlive a login or
  account switch; `fresh: true` after create/revoke so mutations show
  immediately).
- **Invalidation rules**: profile edits and avatar uploads dispatch
  `blackstudy:auth-changed`, whose handler calls `invalidateCache("/api/auth/me")`
  before refetching; post-mutation refreshes use `fresh: true`. Only same-origin
  GET JSON endpoints belong in this cache — never secrets, payments, or
  must-be-live responses.

## Hybrid cache architecture

The client-cache section above owns API JSON. Everything else that crosses
the wire is owned here. The design was checked against primary sources
(Cloudflare pricing/docs, MDN, vendor docs) and cross-read against how
Workbox/Serwist and TanStack Query persistence solve the same problems.

**5W1H, short version**

- **What**: a browser-side cache system that removes repeat requests from
  the Cloudflare Worker quota — one service worker (`public/sw.js`) plus the
  existing IndexedDB API layer — with exactly one owner per class of
  response.
- **Why (the billing math)**: every request to `blackstudy.pages.dev`
  executes the Pages Function (`pages-proxy/_worker.js`) — one billed
  Workers request against the 100,000/day free tier — and every request the
  proxy forwards to the OpenNext Worker costs a second one. Server HTML and
  RSC say `no-store`, so the browser HTTP cache never helps them. `/public`
  files say `max-age=0, must-revalidate`, so the browser revalidates them on
  *every* view and each conditional GET is still billed. Probed 2026-12-11:
  | Response | Header evidence |
  |---|---|
  | `/` document | `cache-control: private, no-store`, no `CF-Cache-Status` |
  | RSC payload | `cache-control: no-store, must-revalidate, no-cache, max-age=0, private` and `Vary: rsc next-router-state-tree next-router-prefetch next-router-segment-prefetch` — the origin's own Vary list is exactly the four headers the cache key hashes |
  | `/_next/static/*` | `public, max-age=31536000, immutable`, `CF-Cache-Status: MISS → HIT` |
  | `/avatars/*`, `/subjects/*` | `public, must-revalidate, max-age=0`, `CF-Cache-Status` MISS or HIT — the conditional GET runs the Pages Function either way |
  | `/api/media/<uuid>` | `public, max-age=31536000, immutable` — already owned by the browser HTTP cache |
  | `/api/search` | `no-store`, no personalization |
- **Who owns what** — one owner per row, no layer does another's job:

  | Response class | Owner | Policy |
  |---|---|---|
  | `/api/*.json` (6 call sites) | app IndexedDB (`src/lib/cache/`, `entries`) | SWR 20 s–5 min fresh, `varyKey: authGeneration()` where personalized |
  | documents (navigations) | service worker, IDB `pages` | 60 s fresh / 5 min stale / 7 d offline life |
  | App Router RSC payloads | service worker, IDB `pages` | same, keyed by router-header hash |
  | `/_next/static/*` (content-hashed) | service worker, Cache API `bs-assets-v1` | cache-first — the URL cannot change content |
  | `/public` files (avatars, covers, previews) | service worker, Cache API `bs-assets-v1` | 10 min fresh, stale-while-revalidate, 7 d prune |
  | `/api/media/<uuid>` bytes | browser HTTP cache | origin already says immutable for 1 y — deliberately *not* double-cached |
  | `/api/videos/asset/<name>` bytes | app IndexedDB (`src/lib/video-cache.ts`, `blackstudy-videos`) | year-immutable proxy names; IDB object URL on repeat visits, LRU-capped at 512 MB / 24 files, network fallback |
  | edge latency | Cloudflare cache | free for now but cache hits still bill (below) — never counted on for savings |
- **When**: registered in production only (`src/components/sw-register.tsx`;
  dev stays uncached so HMR is never stale), installs on the first page
  view, takes control immediately (`skipWaiting` + `clients.claim`). The
  first visit of any build still pays full price — cold caches are correct,
  not optimized. Everything after that is served from the browser inside
  its fresh window.
- **Where**: `public/sw.js` (no build step — it must stay plain ESLint-clean
  JS, and `eslint .` does not ignore `public/`), schema shared with
  `src/lib/cache/cache-store.ts` (database `blackstudy-cache`, version 2,
  stores `entries` + `pages`), registration and identity messages in
  `src/components/sw-register.tsx`.
- **How**: see the request path below.

```
browser request (same origin)
 ├─ /api/* JSON ──── app cachedFetchJson → IDB `entries` ─ hit → done
 │                   (SW steps aside: /api/ is skipped twice — path rule
 │                    and the request's own cache:"no-store")
 ├─ service worker /sw.js
 │   ├─ skip rules: cross-origin, HEAD, Range, cache no-store|reload,
 │   │   /api/, /admin, sensitive query (token/code/otp/secret/…)
 │   ├─ navigate ────── IDB `pages`  key = doc:<url>|<routerHash>|<authGen>
 │   ├─ RSC (RSC:1 /   IDB `pages`  key = rsc:<url>|<routerHash>|<authGen>
 │   │  state-tree)        fresh 60 s → serve, zero network
 │   │                     stale 5 min → serve now + revalidate (deduped)
 │   │                     expired → network; on network failure serve the
 │   │                               expired copy (offline fallback)
 │   ├─ /_next/static/  Cache API   cache-first, x-bs-at prune at 7 d
 │   ├─ public files    Cache API   10 min fresh → serve; stale → serve +
 │   │                             background revalidate from OUR etag
 │   └─ any failure ──── fail-open to network (never an error page)
 └─ network → Pages proxy Worker (billed ×1) → origin Worker (billed ×1)
```

**Identity and invalidation (the part that has to be right)**

- Keys fold in `bs_auth_gen` (the cookie `bumpAuthGeneration()` already
  bumps on session create/revoke), read through the Cookie Store API inside
  the worker — always current — with the value the page posts as fallback.
  Unknown generation → pass-through, never a guess: one session can never be
  served to another even if the `auth-changed` message is missed.
- RSC payloads additionally hash the four Next router request headers
  (`RSC`, `Next-Router-State-Tree`, `Next-Router-Prefetch`,
  `Next-Router-Segment-Prefetch`) with separators, because a prefetch reply
  (partial tree) and a full reply share a URL.
- Successful same-origin mutations (POST/PUT/PATCH/DELETE) drop every
  `doc:`/`rsc:` entry — server actions are POSTs, so a save, bookmark or
  profile edit re-renders on the next navigation. The page's
  `blackstudy:auth-changed` event does the same and re-posts the generation.
- Never stored: non-200s, followed redirects (the body belongs to another
  URL), `Vary: *`/`Vary: cookie`, `set-cookie` (a replayed Set-Cookie could
  overwrite a newer session), `content-encoding`/`content-length` (the body
  is re-wrapped by us).

**Rejected alternatives, with primary sources**

1. **Workers Cache (`cache.enabled: true` in `wrangler.jsonc`)** — the
   capability exists (valid key in the wrangler 4.170 schema) but the
   pricing says no. Workers pricing footnote 4: cache-*hit* requests bill at
   the standard request rate, **including static asset requests**, which
   footnote 3 keeps free today; the Workers Cache docs add the fine print
   that "Workers runs before the Cloudflare cache … caching of a request
   still incurs costs." Enabling it would convert currently-free asset
   traffic into *billed* traffic and raise quota burn — edge caching buys
   latency only, never request-count savings.
2. **Edge-caching HTML/RSC** (strip `no-store`, Cache Rules): the responses
   are personalized (avatar in the chrome, `?tab=friends`, the friends
   diary tab), have no per-session purge path, and splitting on `Vary:
   cookie` would key the cache per cookie value with no eviction story.
   Session A must never be served to session B.
3. **`assetPrefix` to workers.dev / a second static origin**: breaks the
   `worker-src 'self' blob:` CSP and same-origin font loading, and buys
   nothing — assets are already edge-cached *and* browser-cached.
4. **Double-caching `/api/media/<uuid>` in the worker**: the origin already
   sends `public, max-age=31536000, immutable`, so the browser HTTP cache
   owns it; a second copy would spend storage to fix a non-problem.

**References cross-checked**

- Workbox/Serwist strategy split: `StaleWhileRevalidate` for HTML, `CacheFirst`
  for content-hashed assets — same shape as this worker, minus Workbox's
  build step (why `public/sw.js` is hand-written and `public/` has no
  bundling).
- TanStack Query `persistQueryClient` `buster` + `maxAge`: `bs_auth_gen` is
  our buster; the TTL fields (`expiresAt`/`staleUntil`) mirror its
  `maxAge`/`staleTime` split.
- MDN on the Cache API: entries never expire on their own → versioned cache
  names (`bs-assets-v1`, deleted on activate) plus an age sweep (`x-bs-at`).
- Cookie Store API in service workers for always-current identity reads.

**Trade-offs accepted, on purpose**

- SW-served documents never reach `src/proxy.ts`, so pageview analytics
  undercount repeat navigations (first views of a session still count).
- Staleness ceiling: 5 min for documents/RSC, 10 min for public files,
  plus each API call's own TTL. A deploy's new HTML may reference chunks
  that are fetched fresh; old HTML keeps its old chunks alive for the ≤5 min
  it can still be served (asset life 7 d ≫ doc life 5 min), so a deploy can
  never strand a cached page.
- The worker overrides the origin's `no-store` for documents/RSC — but only
  under the identity + TTL + invalidation contract above. A response that
  must never be cached can opt out with `Vary: cookie`/`*` (snapshot
  refuses to store it) or a sensitive query parameter.
- Mutations clear *all* documents/RSC (conservative): a write-heavy session
  re-renders more often than strictly necessary. Correctness over hit rate.
- Storage: `pages` capped at 240 entries (pruned to 180, 7 d life, key-only
  cursor so bodies never load); Cache API bounded by the project's own file
  set plus the 7 d sweep; everything fails soft — a full or blocked quota
  degrades to the network, never to an error.

**Verification**

- Gates: `bun test tests/unit` (170 tests incl. the cache suite), `bun run
  lint` (covers `public/sw.js`), `bun run typecheck`, `bun run build`.
- Manual, production build only: DevTools → Application → Service Workers
  (status `activated`), Cache Storage (`bs-assets-v1`), IndexedDB
  (`blackstudy-cache` → `pages`); Network panel shows `(from
  ServiceWorker)` for repeat navigations and public files; DevTools →
  Network → Offline → back/forward still renders from the expired copy;
  two browser profiles signed into different accounts must never show each
  other's documents (compare `doc:` keys).
- Production proof: Cloudflare dashboard → Workers → Requests shows the
  per-day drop once returning traffic stops crossing the proxy.


- Visible focus on every interactive element, never removed.
- Body contrast at least 4.5:1; muted text is for metadata only.
- Touch targets at least 40px.
- Forms keep labels, `aria-invalid`, and an error message tied by id.
- The mobile menu and search are native dialogs with Escape support.
- Test at 390px, 768px, 1024px, and 1440px, and with keyboard only.

## What to avoid

- Purple/blue gradients, glassmorphism, floating blobs, grid-of-icon cards.
- Emoji as section markers, fake logos, fake testimonials, invented metrics.
  The one exception is the site-user goal in `src/lib/site-users.ts` (890 by
  25 Dec by default, with the starting count recorded in admin and the total
  derived from the campaign clock). Do not invent any other number.
- Giant rounded cards around every piece of text.
- Dashboard widgets on a catalog page.
- Copy that could belong to any product ("seamless", "empower", "elevate").
- Decorative animation that delays reading.

The detailed anti-slop gate lives in `skills/no-ai-slop/SKILL.md`.
