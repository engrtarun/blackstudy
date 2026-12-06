# Class 10 CBSE curated pages: implementation plan

Status: **plan only.** Scope is `/cbse/class-10/{maths,hindi,english}` built the same
way as `/cbse/class-12/*`. No D1 changes, no deploy, no edit to application source
in this pass.

## 1. The architecture that actually exists

Curated CBSE pages are **typed constants + App Router files**. They do not read D1.

| Layer | File | Role |
| --- | --- | --- |
| Data | `src/data/cbse-class-12.ts` | Types `SourceStatus` (`Official \| Verified \| Available`), `SourceLink`, `PaperLink`; one prefixed export set per subject (`maths`, `mathsUnits`, `mathsStartHere`, `mathsLearnLinks`, `mathsNotesLinks`, `mathsPapers`, `mathsPracticePapers`, `mathsPracticeLinks`, `mathsExamLinks`, `mathsUpdates`, `mathsDateSheet`), repeated for biology/chemistry/physics/fineArts/computerScience/english. |
| Route registry | `src/lib/cbse-routes.ts` | `CbseSubjectRoute { slug, name, code, lastReviewed }`, `CBSE_SUBJECT_ROUTES[]`, `cbseSubjectPath(slug)` → `/cbse/class-12/<slug>`. Sitemap and `/subjects` both read this. |
| Pages | `src/app/(site)/cbse/class-12/<slug>/page.tsx` | Server component, `force-dynamic`; hero + 6 sections (start, learn, notes, practice, exam, updates); reuses `SourceRow`, `PaperRow`, `YouTubeCard`, `getDownloadTargets`. |
| Layouts | `src/app/(site)/cbse/class-12/<slug>/layout.tsx` | `<CbseSubjectJsonLd slug name code />` only. No other layout logic. |
| SEO | `src/components/seo/cbse-subject-json-ld.tsx`, `src/lib/seo/json-ld.ts` | Build `WebPage` + `LearningResource` + `BreadcrumbList`. **Both hardcode `/cbse/class-12` and "Class 12" today.** |
| Sitemap | `src/app/sitemap.ts` | `CBSE_SUBJECT_ROUTES.map(...)` → `cbseSubjectPath(subject.slug)`, `changeFrequency: monthly`, `priority: 0.7`, `lastModified` from `lastReviewed`. |
| Course config | `src/lib/courses.ts` | `CourseId` already includes `cbse-10` with `status: "live"`. `CBSE_PROGRAMME` is the Class 12 catalogue identity; `CLASS10_PROGRAMME` (`class-10-cbse`) is defined but unused and its comment ("Maths is seeded in D1") is now stale. |
| Homepage | `src/app/(site)/page.tsx` | `cardsByCourse` holds an explicit card array per course. BCA cards come from D1; `cbse-12` and `cbse-10` cards are hand-written arrays. Both lists must be updated for every new subject (`docs/cbse-12/implementation.md`, "Known miss" section). |

**Why D1 is a different path.** `/subjects/[slug]` and `/library/[slug]` are
`force-dynamic` Server Components that call `getDb()` and read subject/resource
rows (`docs/architecture.md`: reads → Drizzle → D1). The current Class 10 homepage
cards point at `/subjects/class-10-cbse-maths` and `/subjects/class-10-cbse-hindi`
with "3 resources" footers. Those are generic catalogue/library pages for
D1-seeded rows, not subject study plans. They have no syllabus, no one-shot, no
papers-with-schemes structure, and no structured data as a curated subject. The
complaint that "the architecture is wrong" is exactly this: Class 10 must move to
the curated route family like Class 12. Do not edit D1 or the seed to fix it;
repoint the cards and add the curated pages.

## 2. Files to add

- `src/data/cbse-class-10.ts` — copy the three type declarations from
  `src/data/cbse-class-12.ts` verbatim. Export `maths10`, `hindi10`, `english10`
  and, for each, `<prefix>Units`, `<prefix>StartHere`, `<prefix>LearnLinks`,
  `<prefix>NotesLinks`, `<prefix>Papers`, `<prefix>PracticePapers`,
  `<prefix>PracticeLinks`, `<prefix>ExamLinks`, `<prefix>Updates`,
  `<prefix>DateSheet`. Each subject object needs: `name`, `code`, `board`,
  `classLabel: "Class 10"`, `session`, `examDate`, `examDay`, `examTime`,
  `checked`, `cover`, `description`, `intro`, `oneShot{youtubeId,title,channel,uploaded,href}`.
  Units carry `{ name, marks, chapters }` — totals must match the official
  syllabus (Class 10 Maths is 80 + 20 internal; do not reuse Class 12's 80 + 20
  chapter split or its 13 chapters).
- `src/app/(site)/cbse/class-10/{maths,hindi,english}/page.tsx` — three server
  components following the Class 12 maths page shell: metadata with canonical
  `/cbse/class-10/<slug>`, `force-dynamic`, hero, section nav, six `PageSection`s,
  plan/checklist written from the real syllabus. Keep the shared components;
  change copy, not structure. English has no cover (see §4).
- `src/app/(site)/cbse/class-10/{maths,hindi,english}/layout.tsx` — three layouts
  calling the Class 10 JSON-LD component (§3).
- `docs/cbse-10/{maths-sources,hindi-sources,english-sources}.md` — checked-link
  logs in the style of `docs/cbse-12/maths-sources.md`: URL, HTTP status, file
  type, check date, solution status, and a "deliberately not listed" section.

## 3. Files to change

- `src/lib/cbse-routes.ts` — add `CBSE_CLASS10_ROUTES: CbseSubjectRoute[]`
  (maths, hindi, english with verified codes and `lastReviewed`) and
  `cbseClass10SubjectPath(slug)` → `/cbse/class-10/<slug>`. Keep it separate from
  `CBSE_SUBJECT_ROUTES` so existing Class 12 imports and paths stay untouched.
- `src/components/seo/cbse-subject-json-ld.tsx` — add `classLabel` and `path`
  props (or a sibling `CbseClass10SubjectJsonLd`) so Class 10 layouts emit
  `/cbse/class-10/<slug>` and "Class 10" instead of Class 12 values.
- `src/lib/seo/json-ld.ts` — `curatedSubjectJsonLd` hardcodes
  `/cbse/class-12/${slug}`, `CBSE Class 12`, `educationalLevel: "Class 12"` and
  the default programme path. Add optional `classLabel`, `path`,
  `programmePath` with current values as defaults; `breadcrumbJsonLd` call in
  the component must use the same class label/path.
- `src/app/sitemap.ts` — import the new registry/path helper and append a
  `cbseClass10Routes` block built exactly like `cbseRoutes`.
- `src/app/(site)/page.tsx` — replace the `cbse-10` card array with three cards
  pointing at `/cbse/class-10/{maths,hindi,english}`; source `name`, `code`,
  `description`, `cover` from `src/data/cbse-class-10.ts` (same pattern as the
  `cbse-12` array); footer becomes `CBSE Class 10 · <session>`; add the English
  card (initials fallback, no cover). Update the `homeJsonLd` "Class 10 CBSE"
  description, which currently says only "Mathematics: syllabus, study method
  and exam dates". Remove homepage `subjectCovers` keys only if nothing else
  uses them.
- `src/app/(site)/subjects/page.tsx` — add a "Class 10 · CBSE" block with three
  cards linking to the curated routes (mirror the Class 12 block and its
  `plural(...)` count), and add the same entry to the page's item-list JSON-LD.
- `src/lib/courses.ts` — no functional change needed (`cbse-10` already live,
  `CLASS10_PROGRAMME` already defined). Correct the stale comment that says
  Class 10 Maths is seeded in D1.
- `src/components/exams-page-view.tsx`, `src/components/home-reviews.tsx`,
  `src/components/site-sidebar.tsx` already branch on `cbse-10`; leave them,
  but verify the course picker still lands on the new pages.

## 4. Content rules

**No Hinglish. Plain, editorial English only.** The current Class 10 homepage
copy (`"Kya padhte hain... Kaise: formula sheet, 20 questions daily... Kyun..."`
and the Hindi-script strings) is the exact failure to fix. Required by:

- `docs/copy.md` — voice sheet for every word on the site; English is often the
  reader's second or third language (§Who reads this); one idea per sentence,
  noun first, words students use, Indian English spelling (§Rules 1–10, 44).
- `docs/anti-slop.md` — banned marketing words, no exclamation marks, sentence
  case, specific beats clever, Indian English spelling (§Copy rules).
- `docs/cbse-12/README.md` §9 and `docs/cbse-12/implementation.md` "Copy rules
  in one line" — no "resources", "material", "unlock", "curated".
- `docs/CONTENT-POLICY.md` — link out, attribute sources, no re-hosted PDFs.

Also fix the maths/English facts while rewriting: verify subject codes against
the official 2026–27 syllabus (Maths 041 Standard / 042 Basic; Hindi A 085 /
Hindi B 086; English Language & Literature 184). The homepage's `052 · Hindi`
and the reused `041` maths label are unverified; `301` is Class 12 English Core
and must not appear on a Class 10 page.

**Where English copy is sourced/verified.** `docs/cbse-12/english-sources.md` is
for Class 12 English Core 301 and does **not** cover Class 10. Research Class 10
English Language & Literature 184 from scratch: official 2026–27 syllabus,
official SQP + marking scheme, previous-year papers each paired with an official
scheme, NCERT *First Flight* / *Footprints Without Feet*, and videos with a
verified upload date no older than 3 years. Record every checked URL, status,
file type and date in `docs/cbse-10/english-sources.md`; nothing goes on the page
from a search result alone. Same rule for maths and Hindi source logs.

## 5. Images already on disk

- `public/subjects/class-10-maths.jpg` — present, use as `cover`.
- `public/subjects/class-10-hindi.jpg` — present, use as `cover`.
- **English has no cover.** Omit the cover `<Image>` block in the English page
  (or use the existing initials fallback). Do not invent or generate one in this
  pass; do not point at a path that does not exist.

## 6. Done checks

`bun run typecheck`; `bun run lint`; `GET /cbse/class-10/{maths,hindi,english}`
= 200; select "Class 10 CBSE" on `/` and open all three cards; confirm the three
cards on `/subjects`; confirm sitemap includes the three curated URLs with the
right `lastModified`; inspect JSON-LD for `/cbse/class-10/...` paths and "Class
10" labels; check 390 px and 1440 px; run the `rg -i` slop gate from
`docs/anti-slop.md` and grep for Hinglish/Devanagari in the new copy.
