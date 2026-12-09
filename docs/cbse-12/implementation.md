# How the Class 12 subject page is built

Short implementation note for the next agent. The content rules live in
`README.md`; the checked links live in `maths-sources.md`. This file is only the
code map.

## Route

`/cbse/class-12/maths` → `src/app/(site)/cbse/class-12/maths/page.tsx`
`/cbse/class-12/biology` → `src/app/(site)/cbse/class-12/biology/page.tsx`

Each page is a server component with `export const dynamic = "force-dynamic"` so
the `yt-dlp` probe is not frozen at build time. It is separate from
`/subjects/[slug]`, which still serves the BCA subjects from D1. Do not merge the
two until the BCA cards and the course switcher are in scope.

The subject cards on `/subjects` are plain links to these routes. The five BCA
Semester 3 cards on `/` are unchanged.

Shared pages must respect the course picker. `/exams` is a server shell that
passes the BCA session and PDF into `src/components/exams-page-view.tsx`. That
component uses the same `SchedulePage` for both courses: BCA gets the D1
session, CBSE gets `cbseExamSession` and the local copy of the official PDF
(`blackstudy-pdfs/exams/cbse-xii-2027.pdf`), served at `/exams/cbse-xii-2027.pdf`. The calendar link carries
`?course=cbse-12`, and `/exams/calendar` reads that query. The home exam strip
(`ExamBanner`) also swaps to `cbseExamSession`. Any new cross-course page needs
this check before it ships.

## Data

`src/data/cbse-class-12.ts` holds all seven subjects: maths, biology, chemistry,
physics, fineArts, computerScience and english.

- `maths`, `biology`, `chemistry`, `physics`, `fineArts`, `computerScience`,
  `english`: name, code, session, exam date/time, cover path, one-shot metadata.
- `*Units` (`mathsUnits`, `biologyUnits`, `chemistryUnits`, …): the syllabus
  units and their chapter lists, with marks. Maths is six units (80 marks);
  Biology and Chemistry are 70 + 30; see each subject's source log.
- `startHere`, `learnLinks`, `notesLinks`, `practiceLinks`, `examLinks` and
  their `biology*` counterparts: rows of type `SourceLink`.
- `papers`, `practicePapers`, `updates` and their `biology*` counterparts:
  rows of type `PaperLink`.
- `dateSheet` / `biologyDateSheet`: a `SourceLink` for the latest official date
  sheet.

Types live at the top of the same file. `SourceStatus` is only
`Official | Verified | Available`. `Pending` never reaches the UI.

## Components

- `src/components/cbse/rows.tsx`
  - `SourceRow`: a link row for notes, videos, articles, date sheet.
  - `PaperRow`: a paper row with **two** buttons, question paper and marking
    scheme. Both are required.
- `src/components/media/youtube-card.tsx`
  - YouTube embed with the title, channel and upload date.
  - Optional download slot directly below the player. The page calls
    `getDownloadTargets(env, youtubeId)` and passes `downloads={downloads}`.
  - On a host without a downloader, it renders **Watch on YouTube** instead of
    a button that would 502.
- `src/components/media/download-button.tsx`
  - Self-hosted `<a download>` with spinner, "Still preparing…" state and a
    sweep bar. No synthetic anchors. Works with JS disabled.
- `src/components/media/download-menu.tsx` + `download-actions.tsx`
  - The default path. One button, a small menu of external providers. Each item
    is a plain link with `target="_blank"`, so no async state can get stuck.
- `src/components/ui/section.tsx`, `badge.tsx`, `button.tsx`: existing design
  system primitives. Do not add a parallel set.

## Download path

Full map: `docs/downloads/README.md`. Short version:

- Default: `VIDEO_DOWNLOAD_PROVIDER=external` (unset means external). The card
  renders **Download video** → SSYouTube / GENYT. No server request.
- The old self-hosted path is opt-in with `VIDEO_DOWNLOAD_PROVIDER=self`:
  - Probe: `canDownloadVideos()`. Remote trusts a valid URL; local runs
    `yt-dlp --version` once.
  - Route: `src/app/api/videos/[youtubeId]/download/route.ts` (`runtime =
    "nodejs"`, validates the 11-character id).
    - Remote: `302` to the signed downloader service (HMAC + 10 min expiry).
    - Local: `yt-dlp` in a temp dir, 480p/1.2 GB cap, streamed MP4, deleted on
      response close.
  - The deployed Worker sets `VIDEO_DOWNLOAD_LOCAL=0`; without
    `VIDEO_DOWNLOAD_URL` the UI shows **Watch on YouTube**.
- Do not scrape a provider or add a hidden API. Link only; providers change
  their HTML without notice. The full decision log is in
  `docs/HANDOFF-2026-12-05.md`.

## Adding the next subject

1. Copy the `maths` / `biology` shape in `src/data/cbse-class-12.ts` to a new
   prefixed export set. Keep the subject-specific names; do not overwrite the
   existing exports, because the two live pages import them by name.
2. Fill every array with checked links only. Use `maths-sources.md` and
   `biology-sources.md` as the pattern for the check log.
3. Write the cover brief before touching the image (below), then export the
   cover.
4. Create `src/app/(site)/cbse/class-12/<subject>/page.tsx`. Reuse the section
   shell and the `cbse` row components; change the copy, not the structure.
5. Add the card to the Class 12 block on `/subjects` and update the subject
   count there.
6. Add the same card to the `"cbse-12"` array in `cardsByCourse` in
   `src/app/(site)/page.tsx`. The homepage course switcher uses its own card
   list; it does not read the `/subjects` page. Skipping this step means the
   subject opens fine from `/subjects` but is invisible when a student selects
   "Class 12 CBSE" on the homepage.
7. Update `docs/cbse-12/requirements-checklist.md` and the new subject's source
   log.
8. Run:
   - `bun run typecheck`
   - `bun run lint`
   - open the page at 390 px and 1440 px
   - confirm **Download video** opens the two-provider menu at 390 px and
     1440 px, and that **Watch on YouTube** appears when no provider is
     configured

### Cover brief: decide what must stay visible, then crop

Write the brief down before opening the crop tool. The card is `aspect-[2/1]`
with `object-cover`, so anything outside 2:1 is thrown away by the browser. Do
not rely on CSS to rescue a bad crop.

Every brief answers three lines:

1. **Must stay whole:** the face (eyes, chin, hairline), a wordmark, or the one
   object that names the subject.
2. **May be cropped:** background, lower body, outer props, edge text.
3. **Safe margin:** at least 5% of the frame above the head or wordmark, and
   nothing important within 40 px of any edge.

Then export at 1024×512, open the exported file at 390 px and 1440 px, and
check that nothing in line 1 is sliced. A crop that shows the subject but cuts
the bottom of the wordmark, or the chin, is a failed crop even if the file is
the right size. Fine Arts is exported at 1536×768 because the source is soft and
the larger file survives the card's 2× display.

Current briefs:

- **Maths:** keep the full "Math" wordmark and the equations around it; the
  chalkboard may crop anywhere.
- **Biology:** keep the student's whole head and the full "BIOLOGY" board;
  crop the lower body and the dark edges.
- **Chemistry:** keep the student's hairline, eyes and chin, and the conical
  flask; crop the bench and the bottom test tubes.
- **Physics:** keep the whole "PHYSICS" wordmark with breathing room and the
  full row of glass pendulums; crop the top formulas only. The first export
  cropped from the top edge and pushed the wordmark into the bottom band while
  slicing the pendulums (5 December 2026); the fixed export is anchored to the
  bottom edge.
- **Fine Arts:** keep the student's face, sunglasses and the horse painting whole;
  crop the wall and the bottom edge of the canvas. The source already cuts the
  hairline at the top, so never crop from the top again.
- **Computer Science:** keep the face, glasses and the MacBook lid; crop the
  painting edge, sofa and table. The portrait source cannot hold both the full
  head and the whole laptop in 2:1, so the frame starts 50 px down: full face,
  laptop lid and part of the logo. A top-anchored crop turned the laptop into a
  white sliver and was rejected.
- **English:** keep the whole "ENGLISH" wordmark, the keyboard and the colour
  swatches; the mouse and coffee cup sit at the bottom edge and may crop. Never
  crop a letter.

### Known miss: Biology missing from the homepage (5 December 2026)

The Biology page and the `/subjects` card were built, but the homepage
`"cbse-12"` card list was not. Selecting "Class 12 CBSE" in the headline course
switcher showed only Mathematics. Fixed by adding the Biology card to
`cardsByCourse`. **Check both card lists for every new subject.** Verify by
selecting "Class 12 CBSE" on `/` and opening the Biology card from there.

## Copy rules in one line

Short sentences. Name the thing first. No "resources", "materials", "unlock",
"curated". See `docs/copy.md`.
