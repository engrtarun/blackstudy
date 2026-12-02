---
name: no-ai-slop
description: Use before shipping any UI, copy, code, or README that an agent wrote. Detects and removes the generic AI look and voice so the result reads like a person made it for this project.
---

# No AI slop

Slop is not "bad design" in general. It is the specific set of defaults a model
falls back to when it has no opinion: purple gradients, three feature cards,
"seamless", giant rounded corners, and code comments that narrate the obvious.
The fix is not more decoration. It is fewer, more specific decisions.

Use this as a gate after building and before opening a pull request.

## 1. Visual tells

Reject or rewrite:

- Purple-to-blue gradients, neon glows, glassmorphism, floating blobs.
- A hero with a badge, a gradient headline, two buttons, and three stat cards.
- Identical cards in a 3-column grid for unrelated content.
- An icon in a colored rounded square above every heading.
- `rounded-3xl` on everything; inconsistent radii across the page.
- Emoji used as bullets or section markers.
- Fake dashboards, fake charts, fake "trusted by" logos, invented numbers.
- Dark mode implemented as pure black plus neon purple.
- Hover animations that move layout or take longer than 200ms.
- A second font just for "personality" when the first one was fine.

For this project the palette, type, and layout rules are in `docs/design.md`.
If a screen violates that file, the screen is wrong, not the file.

## 2. Copy tells

Search the diff for these and delete them:

```
seamless   effortless   unlock   elevate   supercharge   empower
delve      robust       cutting-edge   game-changer   revolutionize
in today's fast-paced world   whether you're a ... or a ...
take it to the next level    built for the modern ...
```

Other rules:

- No rule-of-three slogans ("Fast. Simple. Secure.").
- No fake urgency ("Join thousands", "Don't miss out").
- No emoji, no exclamation marks in UI copy.
- No em dashes as a personality crutch. Short sentences are better.
- Say the constraint. "No account needed" beats "Frictionless experience".
- Name the actual thing. "Previous-year papers" beats "Knowledge resources".

## 3. Code tells

- Comments that restate the next line. Delete them. Keep comments that explain
  a non-obvious why, a trade-off, or a security decision.
- A new abstraction for two usages.
- A duplicate component with a slightly different name.
- `any`, `as unknown as`, ignored promise rejections, empty catch blocks.
- Unused dependencies, unused exports, commented-out code.
- Tests that assert a page "loads" but not the behaviour that matters.
- Fallback implementations kept beside the real one.
- Generated placeholder links, fake emails, or `example.com` in production
  paths. Demonstration data must be labelled.
- A README that lists every possible feature instead of what works.

## 4. Process gate

Before calling a screen done:

1. Read the copy aloud. If a sentence could be on any startup site, rewrite it.
2. Remove one decorative element. If nothing is lost, keep it removed.
3. Check the page has exactly one visual accent and one primary action.
4. Screenshot at 390px and 1440px. Compare the two: does the hierarchy survive?
5. Keyboard-only pass: Tab through every control, confirm visible focus.
6. Run `rg -n -i "seamless|effortless|unlock|elevate|supercharge|empower|delve|cutting-edge" src README.md docs` and fix the hits.
7. Confirm no fake metrics or testimonials. Real data or an honest empty state.
8. Run `bun run verify`.

## 5. When the page still feels generic

Usually one of these is missing:

- A real point of view in the first sentence.
- A typographic hierarchy instead of boxes.
- Content with specific names, codes, dates, and constraints.
- Whitespace that is deliberate rather than uniform.
- One sharp detail: a rule, a number, an italic phrase, a table.

Add one of those. Do not add a gradient.
