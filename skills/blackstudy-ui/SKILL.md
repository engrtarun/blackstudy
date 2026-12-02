---
name: blackstudy-ui
description: Use when designing or changing any BlackStudy screen, component, or responsive layout. Applies the project's editorial design system and the no-AI-slop gate.
---

# BlackStudy UI

This is the working UI skill for this repository. The visual source of truth is
`docs/design.md`. The anti-slop gate is `skills/no-ai-slop/SKILL.md`.

## Before touching a screen

1. Read `docs/design.md` and the existing component you plan to reuse.
2. Name the page's job in one sentence. If it has two jobs, split it.
3. Identify the primary action and the one accent. Everything else is quiet.
4. Decide the content hierarchy before the layout: what is read first, second,
   third, on a phone.
5. Check the data shape in `src/db/queries.ts`; do not invent mock data in a
   Server Component.

## Component vocabulary

Reuse these before creating anything:

- `src/components/ui/button.tsx` for actions and `buttonStyles()` for links.
- `src/components/ui/badge.tsx` for kind/semester/status.
- `src/components/ui/section.tsx` for eyebrows, section headings, rules, empty
  states.
- `src/components/resource-row.tsx` for catalog lists.
- `src/components/stars.tsx` for ratings.
- `src/components/forms/*` for fields, status messages, and submit buttons.

New primitives go in `src/components/ui/` and must be used at least twice before
they earn a file.

## Layout rules

- Page header: eyebrow, one serif `h1`, a short description. Never a hero card.
- Content max width 1152px; text columns max 65ch.
- Lists are hairline rows. A card grid is allowed once per site section.
- Detail pages: main column plus a 300px sticky sidebar on `lg`.
- Mobile: 20px padding, no horizontal scroll, 40px minimum touch targets.
- Admin pages keep the same type system but drop the marketing tone.

## Forms

- Label above the field, mono, always visible.
- Server validation is authoritative; client hints are convenience.
- Error text is specific and tied with `aria-describedby`.
- Success states say what happens next, not just "Done".
- Keep the honeypot and `startedAt` fields when adding a public form, and call
  the same origin, rate-limit, and Turnstile checks in the action.

## Accessibility pass

- Tab through the page. Focus must be visible on every control.
- Escape closes the search and mobile dialogs.
- Every icon-only control has an `aria-label`.
- Images and iframes have titles/alts; the YouTube embed uses nocookie.
- Check `prefers-reduced-motion`; no essential information is animation-only.
- Test at 390, 768, 1024, 1440. Check the 390px layout first.

## Verification

```bash
bun run typecheck
bun run lint
bun run build
bun run test:e2e        # when a flow changed
```

Then fill the UI section of the pull request template with screenshots at 390px
and 1440px. If the change touches forms, auth, data, or dependencies, complete
`docs/security/reviews/NNNN-*.md` as well.
