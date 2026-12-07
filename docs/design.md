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
- **AI button (topbar)**: the old search launcher is an external link to
  Duck.ai, labelled "Vedixa AI", always visible — at every width and scroll
  position (it used to hide behind the compact search field on phones, which
  made it vanish on scroll; the compact field yields instead, narrower from
  `w-28` up). A port of the reference glass-button preview: a frosted pill
  (`blur(19px) saturate(1.55)` via Tailwind utilities — handwritten
  `backdrop-filter` is dropped by the CSS pipeline) with baked colour
  washes, a sheen and five colour orbs orbiting behind it — Indian flag
  (kesari / safed / hara) plus the site's lime and paper. Orb travels and
  glows are scaled to ~40% of the preview so orb + glow stay inside the 56px
  bar, clear of the wordmark and "Share a link"; `prefers-reduced-motion`
  freezes the orbs at their spread ring. Text label always shown (the
  reference's whole point is text on moving colour), no icon. Opens in a
  new tab per the links rule; the search dialog and its `/` shortcut stay
  mounted, visually hidden, and the More menu keeps a visible search row.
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
  Nothing appears until a navigation has run for 180ms, so the fast
  navigations prefetch plus `loading.tsx` already give us show no bar at all,
  and a 4s fail-safe clears any bar whose completion signal goes missing. It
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

## Discussions & trust signals

- **Reading is open; posting requires an ID**: viewing notes, papers, search, articles, reviews, and comment threads never requires login. Posting reviews (`reviews`), article comments, or thread replies (`comments`) requires a signed-in user session.
- **Reply and Report only**: discussions on `/articles/[slug]`, `/reviews`, and `/library/[slug]` use Reddit-style collapsible nested thread trunks with circular DPs, `@username`, `VerifiedBadge`, `OP`/`Verified` pills, and timestamps, but deliberately omit likes, dislikes, upvotes, and downvotes.
- **Article action pills**: published articles include compact pill controls (`ArticleActionPills`) for `Comments` (count linking to `#discussion`), `Repost` (saved to `article_reposts` and shown under the creator's `Reposts` tab), `Share` (native share / copy permalink), and `Save` (saved locally without login into `/bookmarks`).
- **Verified account perks**: accounts with `verifiedBadge = 1` rank first in search results (`/api/search`, `listArticles`, creator search), reviews, and top-level discussion comments, display `VerifiedBadge`, publish articles directly without holding in the first-article moderation queue, and receive higher hourly write quotas.
- **Error & missing routes**: `(site)/error.tsx`, `(site)/not-found.tsx`, and `app/not-found.tsx` render a full-screen `ErrorRobotScreen` (`fixed inset-0 z-[70]`, `data-error-screen="true"` hiding background chrome) pairing `Try again` and `Go home` (`/`) controls with `GlassShatterCanvas` (dual desktop/mobile break patterns) and shoulder-locked ceramic mini-bot animation (static settled state under `prefers-reduced-motion`).
- **Phone-only bottom floating pill (`BottomTabBar`, `< 1024px`)**: renders a floating frosted dock (`px-4`, `h-[60px]`, `max-w-[440px]`, ~92% phone viewport width matching Pixel/Instagram proportions: 414x60px on 449px width, 18px bottom inset) carrying the 5 primary tabs (`Home`, `Library`, `Articles`, `Exams`, `Profile [DP]`) with the same Lucide SVG family (`Home`, `LibraryBig`, `FileText`, `CalendarDays`, `User`/DP) as the desktop rail, an optimistic-tap GPU-accelerated `w-1/5` moving `<ul>` carrier (`translate3d`, fast smooth `260ms cubic-bezier(0.22, 1, 0.36, 1)`) holding the `84px` `2.mp4` conical spotlight polygon (`clip-path: polygon(30% 0, 70% 0, 100% 100%, 0% 100%)`) + `34px × 4px` top glowing lime indicator bar (`.bs-dock-spotlight-track` + `.bs-dock-spotlight-beam` + `.bs-dock-icon-active` bounce), live signed-in avatar DP + unread indicator, tap-to-top, and `sr-only` accessibility labels; `<MobileMenu />` opens cleanly from the mobile `Topbar` hamburger trigger while desktop (`lg+`) keeps its left icon rail unchanged.
- **Isolated Developer & Reference Portal (`/developer`, `/docs`, `/api-docs`)**: `/developer` (with `/devloper` redirect), `/docs`, and `/api-docs` bypass BlackStudy's sidebar, topbar, lime theme, and editorial typography (`SiteFrame` renders `PortalShell` edge-to-edge under `.portal-universe`). They keep the BlackStudy name (paired with `Developers`, `Reference`, or `API v1` badges) inside a separate dark-carbon + orange palette (`#0A0A0B` / `#0E0E10` / `#F36712` / `#EDEDEF`) and scoped `next/font/google` families (`Archivo` + `Geist` + `JetBrains_Mono`), featuring `ProtocolMeshCanvas`, measured `ResizeObserver` sliding tier tabs, 4-stage live `POST /mcp` request tracer + `GET /api/v1/*` runner, downloadable `blackstudy-catalog` skill (`/api/v1/skills`), giant orange clipped `BLACKSTUDY` footer wordmark, and MDN-organized `/docs` with interactive `MdnDomainInspector`, animated TOC bar, and mobile-first cards + desktop tables (snappy `150–250ms` ease-out & tactile `scale(0.97)` press physics, all disabled cleanly under `prefers-reduced-motion`). Meanwhile main footer keeps a giant lime `BLACKSTUDY` wordmark and omits `/admin` public links (security stays enforced server-side by `getAdminSession()` + `assertSameOrigin()`).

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
