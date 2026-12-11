# Calendar and festival markers — 2026-12-11

## Scope

Public `/calendar` page, automatic Hindu + national + international festival
markers, the same data inside `/diary/calendar`, and a downloadable `.ics`.

## What changed

- `src/lib/festivals.ts` — typed festival records for 2026–2028, fixed-date
  national and UN observances generated per year, date/month/upcoming lookup
  helpers, an IST month-grid builder, and a coverage window (`2026–2028`).
- `src/app/(site)/calendar/page.tsx` — public month calendar with a large
  "today" card, prev/next month navigation, filter links (All / Hindu /
  International / National), a month agenda rail, and an honest coverage note.
- `src/app/(site)/calendar/festivals.ics/route.ts` — all-day VEVENTs for every
  festival, RFC 5545 line folding, `text/calendar` download.
- `src/components/festival-legend.tsx` — shared lime/paper/hollow kind dot and
  legend, used by both calendars.
- `src/lib/diary-month.ts` + `src/app/(site)/diary/calendar/page.tsx` — the
  diary grid now carries festival dots/names, accessible labels, a legend and a
  link to `/calendar`.
- `src/lib/nav.ts`, `src/components/site-sidebar.tsx`,
  `src/components/mobile-menu.tsx`, `src/components/site-footer.tsx`,
  `src/lib/seo/site.ts` — Calendar appears in the desktop rail, mobile drawer,
  footer and sitemap; `/calendar` has canonical metadata and JSON-LD.

## Data policy

- Hindu, Sikh, Jain and Buddhist dates for 2026–2028 were curated from the
  public Google "Holidays in India" feed, then filtered. Muslim and Christian
  observances are not mixed into the Hindu list; Christmas and New Year are
  kept as international holidays.
- International days are fixed calendar dates generated for each year, so the
  page stays correct without a runtime fetch.
- No paid API, no key, no network request. The dataset is a few kilobytes and
  safe for Worker startup.
- Regional panchang dates can differ by a day; the page says so instead of
  pretending to be an authority.

## Reference images

Provided by the user and saved with meaningful names:

- `references/calendar/calendar-desktop-reference.jpg`
- `references/calendar/calendar-mobile-reference.jpg`

The `/references/` folder is gitignored by the repository, so these are local
design references, not shipped assets.

## Verification

- `bun test tests/unit/festivals.test.ts tests/unit/diary-month.test.ts` — 28 pass.
- `bun run test:unit` — 137 pass, 0 fail.
- `bun run typecheck` — clean.
- Targeted `bunx eslint ...` on every changed file — clean.
- `bun run build` — pending after the final copy edit; result appended below.

## Follow-up

- Deploy only after explicit permission. This adds a public page, a public
  `.ics` route and a nav link; no D1 migration.
- If the festival list should cover 2029+, extend the curated arrays and update
  `FESTIVAL_COVERAGE`; the international dates generate automatically.
