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
anything that used to be a secondary accent is now ivory at reduced opacity
(`text-paper/60`) or lime when it means "act here".

Rules:

- One accent per screen. Lime is for action and current state, not decoration.
- Never set body copy in lime; never use lime as a large fill behind text.
- No gradients, glows, glass panels, or colored shadows.
- Numeric labels and small metadata use mono with light tracking (0.04em),
  sentence case — not uppercase.
- Borders are hairlines. Prefer a divider to a card when the content is a list.

## Type

| Role | Family | Notes |
| --- | --- | --- |
| Display / headings | Instrument Serif | Regular weight only, tight tracking; italic sparingly for emphasis in prose, never for a single "dramatic" word in a headline |
| Body / UI | Geist | 14–18px, line-height 1.6–1.75 |
| Labels / data | Geist Mono | Sentence case, 11px, 0.04em tracking, tabular numerals for counts and dates |

Rules:

- A page has one `h1`. It can be large; do not repeat the same size for every
  section.
- Use serif for titles and quotes. Use sans for descriptions and controls.
- Do not use more than three font sizes in one component.
- Numbers in stats can be serif and large, but labels stay mono and quiet.

## Layout

- Desktop: fixed 264px sidebar, fluid main column, max content width 1152px.
- Mobile: sticky 56px top bar, full-width content, 20px page padding.
- Vertical rhythm: 8px base. Sections use 56–80px of breathing room.
- Lists use `border-t` rows, not a grid of identical cards.
- The homepage is allowed one bordered feature grid; other pages should not
  repeat it.
- Sidebars on detail pages are 300px and sticky below the top bar.

## Components

- **Buttons**: 4px radius, 32/40/48px heights, sentence case. Primary is lime
  on ink. Outline is a hairline. No icon-only buttons without an accessible
  name.
- **Badges**: pill, mono 11px, border + low-opacity background. Use for kind,
  semester, and status only.
- **Fields**: forest background, hairline border, lime focus, no floating
  labels. Labels sit above the field in mono.
- **Empty states**: one sentence of explanation and one useful action. No
  illustrations.
- **Cards**: 10px radius maximum. A card must earn its border; if the content
  is a list, use rows.
- **Dialogs**: native `<dialog>`, backdrop blur, no slide-in drawers except the
  mobile menu.

## Motion

- One entrance animation per section, 600ms, translateY 14px, soft ease.
- Hover transitions are 150ms and color/border only.
- Respect `prefers-reduced-motion`. Never animate layout properties.
- No parallax, marquees, typewriter effects, or scroll-jacking.

## Copy

- Plain, specific, second person. "Open the 2024 paper", not "Unlock insights".
- Name the constraint: "No account", "links only", "moderated after posting".
- Avoid superlatives, fake urgency, and claims the product cannot support.
- Empty, error, and success states say what happened and what to do next.
- Use sentence case for headings. No Title Case Every Word.
- Indian English spelling (`organisation`, `normalisation`) in catalog copy.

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
- Giant rounded cards around every piece of text.
- Dashboard widgets on a catalog page.
- Copy that could belong to any product ("seamless", "empower", "elevate").
- Decorative animation that delays reading.

The detailed anti-slop gate lives in `skills/no-ai-slop/SKILL.md`.
