# Anti-slop: research and rules

Why this file exists: the earlier UI read as machine-made. This collects what
the research says about that, and the concrete rules this repo now enforces.
Every UI change is checked against this file. Palette, type and spacing tokens
live in `docs/design.md`; this file covers the *tells*.

Sources:

1. Design-agent calibration research (via `skills/frontend-design`): clusters
   that current AI-generated UIs collapse into.
2. Vercel Web Interface Guidelines (fetched): accessibility, focus, forms,
   motion, typography, hydration, copy.
3. "AI slop" research summary (Wikipedia): prototypical properties are
   *superficial competence*, *asymmetric effort*, *mass producibility*.

## The tells, and what we do instead

| # | Tell | Our rule |
|---|---|---|
| 1 | Near-black background + one bright acid accent used as the entire identity, with gradients/glows | Our brief pins Black × Ivory × Lime. The brief wins on palette, so we refuse the *rest* of the default kit: no gradients, no glows, no card shadows, no decorative blobs. |
| 2 | Warm cream + high-contrast serif + terracotta accent (the "tasteful AI startup" look) | Not our palette. Never drift toward it. |
| 3 | Broadsheet pastiche: hairlines everywhere, zero radius, dense columns | Hairlines only where they encode structure (list rows, section breaks). Radius stays 4–10px. |
| 4 | SaaS card kit: identical rounded cards, one radius for everything, soft grey shadow under each, gradient washes | Cards only where content is genuinely a set of peers. Lists are rows. No box-shadows except functional depth (PDF page on the reader canvas). |
| 5 | Tracked-out ALL-CAPS eyebrow above every heading | `.label` is sentence case with light tracking. Eyebrows only on the page `h1` and named sections, never as decoration. |
| 6 | Meta strings joined with middle dots (`A · B · C`) in headings and eyebrows | `·` only inside real metadata lines (code, semester, date). Never in a heading or eyebrow. |
| 7 | Labels built as `WORD — fragment` with a spaced em dash | Not used. |
| 8 | Monospace for every small label | Mono is for genuine data only: codes, dates, counts, durations, file sizes. Prose labels use the sans. |
| 9 | `→` appended to every link and button | Removed from internal links. An external link keeps ↗ because it says "leaves the site". Functional icons (search submit, pagination) stay. |
| 10 | One word in a headline italicised or recoloured for drama | Headlines state one idea plainly. No accent word. |
| 11 | `01 / 02 / 03` numbered markers on unordered content | Numbers only where the content is a real sequence (timeline, steps, pagination). |
| 12 | Big-number stat row under the hero as decoration | Stats only when they answer a question a reader has ("how big is this catalog?"), using real data. Never invented numbers. |
| 13 | Fade-and-slide-up entrance on every section, hover-lift on every card | One orchestrated entrance per page, at the hero. Everything else is static. Motion answers a user action or it does not exist. |
| 14 | Emoji as icons or section markers | Lucide icons only. |
| 15 | Fake testimonials, fake logos, fake metrics, lorem text | Real content or an honest empty state. |

## Copy rules

Banned words (run `rg -i` before merge):

```
seamless effortless unlock elevate supercharge empower delve robust
cutting-edge game-changer revolutionize journey
in today's fast-paced world whether you're a ... or a ...
```

- No exclamation marks in UI copy. No rule-of-three slogans. No fake urgency.
- Sentence case headings. Specific beats clever: "Previous-year papers", not
  "Knowledge resources".
- Say the constraint out loud: "No account needed", "moderated after posting".
- Errors say what happened and what to do next. They do not apologise.
- Buttons name the result: "Approve and publish", not "Submit".
- Indian English spelling in catalog copy (`organisation`, `normalisation`).

## Motion rules

- Micro-interactions 120–180ms. Modals 180–220ms. Navigation 200–250ms.
- CSS transitions for state changes. No animation library for a hover.
- Never animate layout properties on lists (height/left). Opacity and
  transform only.
- All motion behind `@media (prefers-reduced-motion: reduce)`.

## Code rules

- Comments explain a non-obvious *why*. Never narrate the next line.
- No duplicate component with a slightly different name.
- No `any`, no empty catch, no ignored promise rejection.
- Demonstration data must be labelled as demonstration data.

## Gate (run before calling a screen done)

1. `rg -n -i "seamless|effortless|unlock|elevate|supercharge|empower|delve|cutting-edge" src README.md docs`
2. Screenshot at 390px and 1440px. Does the hierarchy survive both?
3. Keyboard-only pass: every control reachable, focus visible.
4. One accent, one primary action per screen. Remove one decorative element;
   if nothing is lost, keep it removed.
5. `bun run verify`.
