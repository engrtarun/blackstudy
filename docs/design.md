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

## Discussions & trust signals

- **Reading is open; posting requires an ID**: viewing notes, papers, search, articles, reviews, and comment threads never requires login. Posting reviews (`reviews`), article comments, or thread replies (`comments`) requires a signed-in user session.
- **Reply and Report only**: discussions on `/articles/[slug]`, `/reviews`, and `/library/[slug]` use Reddit-style collapsible nested thread trunks with circular DPs, `@username`, `VerifiedBadge`, `OP`/`Verified` pills, and timestamps, but deliberately omit likes, dislikes, upvotes, and downvotes.
- **Article action pills & collaborative reading skin (`/articles/[slug]`)**: published articles include compact pill controls (`ArticleActionPills`) for `Comments` (count linking to `#discussion`), `Repost` (opens an X-style portaled menu offering `Repost` / `Undo repost` and `Quote`, with a native `<dialog>` composer saving up to 280-char commentary onto `article_reposts.quote_note` displayed cleanly above quoted guides inside the creator `Reposts` tab), `Share` (native share / copy permalink), and `Save` (saved locally without login into `/bookmarks`). Article tags inside `/articles/[slug]` render flat YouTube-style borderless inline hashtags styled in `Plus Jakarta Sans` (`--font-tag-sans`, capped to 5), `@mentions` in article bodies/comments are capped at 10, and multi-author guides (`1` lead author + up to `4` co-authors = max `5` contributors in `article_collaborators`) render YouTube-style stacked overlapping circular DPs (`ArticleCollaboratorsByline` + expandable collaborator popover), feed each co-author's profile `Collab` tab (`/u/[username]?tab=collab`), and propagate cover-derived background (`background`), cover-tinted sidebar ink (`sidebarBackground` + active accent icon), vibrant +20% boosted cover-matched footer wordmark gradients (`wordmarkTop` >= 7.2:1 / `wordmarkMid` / `wordmarkBot` + matching `drop-shadow` glow preserving the classic glowing fade without `clipPath` cropping), and WCAG-safe accents (`article-theme.ts` olive/magenta saturation guardrails) across the full `/articles/[slug]` `<main>` canvas, left desktop `SiteSidebar`, and flush bottom `SiteFooter` (`pb-0`) via `:has(#article-page-root)` (while `Topbar` and `BottomTabBar` keep dark chrome), paired with a visible `z-20` `pointer-events-none` finger/pointer water-ripple canvas + GSAP `ScrollTrigger` prose/cover/table/card choreography (`ArticleMotionLayer`, idle-sleeping when untouched and disabled under `prefers-reduced-motion`).
- **Verified account perks**: accounts with `verifiedBadge = 1` rank first in search results (`/api/search`, `listArticles`, creator search), reviews, and top-level discussion comments, display `VerifiedBadge`, publish articles directly without holding in the first-article moderation queue, and receive higher hourly write quotas.
- **Error & missing routes**: `(site)/error.tsx`, `(site)/not-found.tsx`, and `app/not-found.tsx` render a full-screen `ErrorRobotScreen` (`fixed inset-0 z-[70]`, `data-error-screen="true"` hiding background chrome) pairing `Try again` and `Go home` (`/`) controls with `GlassShatterCanvas` (dual desktop/mobile break patterns) and shoulder-locked ceramic mini-bot animation (static settled state under `prefers-reduced-motion`).
- **Phone-only bottom floating pill (`BottomTabBar`, `< 1024px`)**: renders a floating frosted dock (`px-4`, `h-[60px]`, `max-w-[440px]`, ~92% phone viewport width matching Pixel/Instagram proportions: 414x60px on 449px width, 18px bottom inset) carrying the 5 primary tabs (`Home`, `Library`, `Articles`, `Exams`, `Profile [DP]`) with the same Lucide SVG family (`Home`, `LibraryBig`, `FileText`, `CalendarDays`, `User`/DP) as the desktop rail, an optimistic-tap GPU-accelerated `w-1/5` moving `<ul>` carrier (`translate3d`, fast smooth `260ms cubic-bezier(0.22, 1, 0.36, 1)`) holding the `84px` `2.mp4` conical spotlight polygon (`clip-path: polygon(30% 0, 70% 0, 100% 100%, 0% 100%)`) + `34px × 4px` top glowing lime indicator bar (`.bs-dock-spotlight-track` + `.bs-dock-spotlight-beam` + `.bs-dock-icon-active` bounce), live signed-in avatar DP + unread indicator, tap-to-top, and `sr-only` accessibility labels; `<MobileMenu />` opens cleanly from the mobile `Topbar` hamburger trigger while desktop (`lg+`) keeps its left icon rail unchanged.
- **Isolated Developer & Reference Portal (`/developer`, `/docs`, `/api-docs`)**: `/developer` (with `/devloper` redirect), `/docs`, and `/api-docs` bypass BlackStudy's sidebar, topbar, lime theme, and editorial typography (`SiteFrame` renders `PortalShell` edge-to-edge under `.portal-universe`). They keep the BlackStudy name (paired with `Developers`, `Reference`, or `API v1` badges) inside a separate dark-carbon + orange palette (`#0A0A0B` / `#0E0E10` / `#F36712` / `#EDEDEF`) and scoped `next/font/google` families (`Archivo` + `Geist` + `JetBrains_Mono`), featuring `ProtocolMeshCanvas`, measured `ResizeObserver` sliding tier tabs, 4-stage live `POST /mcp` request tracer + `GET /api/v1/*` runner, downloadable `blackstudy-catalog` skill (`/api/v1/skills`), giant orange clipped `BLACKSTUDY` footer wordmark, and MDN-organized `/docs` with interactive `MdnDomainInspector`, animated TOC bar, and mobile-first cards + desktop tables (snappy `150–250ms` ease-out & tactile `scale(0.97)` press physics, all disabled cleanly under `prefers-reduced-motion`). Meanwhile main footer keeps a giant lime `BLACKSTUDY` wordmark and omits `/admin` public links (security stays enforced server-side by `getAdminSession()` + `assertSameOrigin()`).
- **Rotating partner perspectives (`PartnerQuotesSection`)**: sits directly above `What students say` (`Student reviews`) on `/` (`src/components/partner-quotes-section.tsx`). Cycles cleanly every 3.8s via `IntersectionObserver` + `gsap.delayedCall` starting with **Harshit Sharma** (`AI Innovation Partner`, `public/avatars/harshit-sharma.jpg`, `#A855F7` violet ring + `#C8F169` lime highlight on `intelligent.`) and then **Aanchal Uttmani** (`Creative Experience Lead`, `public/avatars/aanchal-uttmani.jpg`, `#38BDF8` aqua ring + `#C8F169` lime highlight on `attention` before `. It earns it.`), framed with tight mobile spacing (`py-7 sm:py-12`), open borderless right-DP lockup (`50px`/`54px`), zero progress bar UI, full-section feathered cursor glow, decoupled `scrub` depth across scroll, 3D `gsap.quickTo` tilt, mobile swipe switching, and static reduced-motion fallback.
- **Founder manifesto quote (`FounderQuoteSection`)**: sits right after the homepage `Share your study material` block above `SubjectFocusScroller` (`src/components/founder-quote-section.tsx`). Renders `"Nothing is new, everything is a combination of two or more things."` with pure `gsap` + `ScrollTrigger` (`gsap.context` + `gsap.matchMedia`, reset-replay on scroll entry): every word enters with 3D `rotationX` / `scale` / `skewY` spring and luminance flash (`#A8A7A0` slate -> `#F1F0E8` warm ivory), dual plates (`#E86A28` sunlit terracotta + `#C8F169` electric lime) collide onto `combination` releasing four micro-sparks + SVG stroke-drawn twin arcs, and an ongoing offscreen-paused ~3s rhythmic reading wave + hover/tap bounce keep every word kinetic. Below the quote sits an open borderless lockup (`Tarun Dilwal` / `Founder & Creative Director`) with the `50px`/`54px` portrait DP (`public/avatars/tarun-dilwal.jpg`) anchored on the **right** inside a pulsing terracotta ring (static immediate fallback under `prefers-reduced-motion`).

## Creator MCP

- **One identity source**: `src/lib/brand.ts` holds the founder (`Tarun Dilwal`, `Founder & Creative Director`, `"Nothing is new, everything is a combination of two or more things."`), `Vedixa AI`, and the two creative leads (`Harshit Sharma`, `AI Innovation Partner`; `Aanchal Uttmani`, `Creative Experience Lead`) with their exact homepage quotes. The homepage, JSON-LD, `get_studio_identity` and `get_setup_guide` all read from it, so an AI cannot quote a different founder or role.
- **Logo**: a lime `#C8F169` rounded-square tile with a near-black `#0B0D0C` open-book glyph and a `#245C4A` sage page/edge. `public/creator-mcp/blackstudy-icon-512.png` is the primary `logo_uri` and first `serverInfo.icons` entry; `256`, `128` and `64` PNGs cover smaller connector surfaces; the SVG is secondary because some clients do not rasterise SVG. Provider-specific setup may still require uploading the icon in Google Connected Console or ChatGPT app settings; MCP metadata alone does not guarantee the client tile changes.
- **Two servers, one URL shape**: public read-only `/mcp` (catalog) and authenticated `/mcp/creator` (writes + catalog). The creator server advertises OAuth 2.1 + PKCE with DCR, `WWW-Authenticate: … resource_metadata` on 401, RFC 9207 `iss`, and loopback redirects with variable ports for CLI clients. The access token is the only authority; the request never names a user.
- **File submissions, not link-only**: `upload_study_file` accepts base64 PDF/JPG/PNG/WebP (PDF ≤ 1 MiB in D1; images ≤ 1 MiB, or 5 MiB with a CDN), `submit_study_material` writes a `pending` contribution with `source = mcp`, and `get_submission` returns `resource_link` blocks. Approval in `/admin/contributions` publishes the paper and inserts the paired `paper_solutions` row. Nothing is public before that approval.
- **Full profile editing, without account-takeover levers**: `get_my_profile` returns the whole self-view (public fields, own email/phone, counts, views, followers), `update_my_profile` edits display name, @username, bio, location, website, GitHub/LinkedIn/Instagram/YouTube/X, custom links and avatar with partial semantics (omitted keeps, empty clears, `customLinks: []` clears), and `upload_my_avatar` stores a base64 JPG/PNG/WebP and sets the DP in one call. Email and phone stay read-only through MCP: changing a login identifier needs a verified inbox flow, which a bearer token must not bypass. Username changes run the same reserved-word, regex and uniqueness checks as the web editor.
- **Deliberate refusals**: no server-side URL import (SSRF and copyright), no PDF text extraction in the Worker (CPU/memory and rights), no AI comments/replies, no media deletion. Base64 upload plus a human review is the supported path; the AI is told to refuse paid textbook PDFs and scans it has no right to share.
- **Honest client matrix**: Gemini, ChatGPT, Claude and Grok expose native custom MCP connectors. GitHub Copilot (VS Code), Qwen Code, Kimi Code and Mistral Vibe are MCP clients, not hosted connectors. DeepSeek, Microsoft 365 Copilot (outside Copilot Studio) and Arena AI have no native MCP host, so the setup page labels them as a bridge. Verified against vendor docs on 2026-12-08; plan and region gates are stated next to the steps instead of being hidden.

## Accessibility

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
