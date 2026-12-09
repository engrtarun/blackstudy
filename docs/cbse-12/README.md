# CBSE Class 12 study packs

Product spec for the school-board side of BlackStudy. This is the source of
truth for the page structure, the content rules, and what "done" means. Read
this before adding a subject or changing `/cbse/class-12/*`.

Status: **Math and Biology are built. Other subjects wait until both are
reviewed.**
The homepage course switcher is **not in scope yet**; the user will specify it
later. Do not touch the BCA Semester 3 cards on the homepage.

## Why this exists

The site is organised by **subject**, not by material type. A student opens one
subject and gets everything for it. The subject page must answer the three
questions a student actually has:

1. What is my syllabus?
2. Where do I study from?
3. How do I prepare for the exam?

Every section below exists to answer one of those. If a section does not have a
real, checked link, **do not render it**. No empty shelves, no "coming soon",
no invented content.

## Page header

- Board and class: `CBSE · Class 12`
- Academic session: `2026–27`
- Subject name, subject code (Maths is `041`), one-line description.
- One line that says what the page is: "Syllabus-based study material."
- Within the first screen the student must see: identity (right subject),
  value (what is here), action (where to start).

## Section 1: Start here

The first section, above everything else. Three entries, always in this order:

| Entry | What it gives the student |
| --- | --- |
| Current syllabus | Latest CBSE syllabus, chapter list, deleted topics |
| One-shot revision | One video that revises the whole subject quickly |
| Important notes | Important questions, definitions, formulas, concepts |

One-shot means **revision**, not a full course. Keep it visually separate from
the full playlists in Section 2.

Every embedded video sits in a player card with a **Download video** button
directly below the player. The default opens a two-item menu (SSYouTube, GENYT);
the self-hosted yt-dlp path is opt-in. If no provider is configured, the row
shows **Watch on YouTube** instead of a dead button. Do not ship a download
control that always fails. The reusable module, error codes and deployment steps
live in `docs/downloads/README.md`; the decision log is in
`docs/HANDOFF-2026-12-05.md`.

## Section 2: Learn and understand

| Entry | What it gives the student |
| --- | --- |
| Complete video lectures | Chapter-wise YouTube playlists, from zero to full chapter |
| Chapter-wise learning | Per-chapter lectures and reading material |
| Important articles | Explanations of difficult concepts, extra reading |

Rules:

- One-shot video and complete playlists are different rows. Never merge them.
- A playlist must cover the chapter list, not random videos.
- **YouTube freshness: no video older than 3 years.** Verify the upload date
  before adding it. For the 2026–27 session, 2023-or-newer is the hard floor;
  prefer 2025–2026. A 2022 video is rejected even if it is popular.

## Section 3: Notes and study material

| Entry | What it gives the student |
| --- | --- |
| Handwritten notes | Actual handwritten notes, chapter-wise |
| Important notes | Curated notes when handwritten notes are missing |
| NCERT books | Official NCERT textbook, Part 1 and Part 2 |
| NCERT solutions | Solutions to NCERT exercises |

Rule: handwritten notes and important notes are a fallback pair, not two
duplicates. If handwritten notes exist, show them first. If not, show curated
notes and label them clearly.

## Section 4: Practice and previous papers

This is the most important section. It is also the one with the hardest rule.

| Entry | What it gives the student |
| --- | --- |
| Previous year papers | Previous board papers, 5 years |
| Chapter-wise PYQs | Previous questions grouped by chapter |
| Sample papers | Official CBSE sample question papers |
| Practice papers | Extra mock papers |
| Answer keys and solutions | Answers for every paper |

### The platform rule

**No question paper without solutions.**

- MCQ paper: answer key is enough.
- Subjective paper: detailed solutions or the official marking scheme.
- Use the **official CBSE marking scheme** when it exists.
- If only a teacher-reviewed solution exists, say so on the row:
  `Teacher-reviewed`, not `Official`.
- If a solution is missing, the paper does not go live. Do not publish the
  paper with a "solutions coming soon" note.

Each paper row carries a solution status:

| Status | Meaning |
| --- | --- |
| `Verified` | Official marking scheme, or reviewed against it |
| `Available` | Solution exists but is not official |
| `Pending` | Never shown publicly. Kept out of the page until resolved |

## Section 5: Exam preparation

| Entry | What it gives the student |
| --- | --- |
| Important questions | Most repeated and most expected questions |
| Revision material | Quick revision sheets and formula lists |
| Exam tips | Preparation plan and time management |
| Last-minute revision | What to read in the final days |

## Section 6: Latest exam updates

This section is dynamic and comes last on the page.

After the exam, it should show, in this order:

1. Today's board paper
2. Paper analysis
3. Question-wise solutions
4. Answer key
5. Student discussion / feedback

Every uploaded paper shows its solution status next to it: `Pending`,
`Available`, or `Verified`. `Pending` is an internal state; it is not published.

For the 2026–27 session the "latest" block starts with the official date-sheet
status and the 2026 paper set, because the 2026 board exam is already over.

## Content rules for every subject

1. Link out. Do not host copyrighted PDFs or videos. The site is a checked
   index, not a mirror.
2. Prefer official sources: CBSE, NCERT, the exam board. Then reputable
   teacher channels and sites. Never content farms.
3. Every link is checked before it goes live. Record the check date.
4. No section renders if it has no real content.
5. One-shot and full playlist never share a row.
6. No question paper without a solution or marking scheme.
7. YouTube upload date must be within 3 years, verified.
8. Label the source on every row: `CBSE`, `NCERT`, `YouTube · channel`,
   `Teacher-reviewed`, etc.
9. Use the words students use: syllabus, chapter, paper, answer key, notes.
   Avoid "resource", "material", "curated", "unlock".
10. The page is a study plan, not a link dump. Order rows by what a student
    should do first.

## Scope and sequence

1. **Math (041)** — built, waiting for user review.
2. **Biology (044)** — built on the same pattern, waiting for user review.
   Biology is 70 marks theory + 30 marks practical, not 80 + 20.
3. Physics, Chemistry, English, and the rest of the Class 12 list — only after
   Math and Biology pass review.
4. Course switcher on the homepage — only after the user specifies it.

## Files

- `docs/cbse-12/implementation.md` — data shape, routes, how to add a subject.
- `docs/cbse-12/requirements-checklist.md` — every requirement from the brief,
  with status and evidence.
- `docs/cbse-12/maths-sources.md` — checked links for the Math pilot, with
  check dates and solution status.
- `docs/cbse-12/biology-sources.md` — checked links for the Biology pilot.
- `docs/cbse-12/fine-arts-sources.md` — checked links and the one-paper rule.
- `docs/cbse-12/computer-science-sources.md` — checked links and video counts.
- `docs/cbse-12/english-sources.md` — checked links, textbook PDFs and SQP marks.

## Changelog

- 2026-12-05: structure saved from the user brief; Math pilot started.
  YouTube 3-year freshness rule added.
- 2026-12-05: Math pilot page built at `/cbse/class-12/maths`; 2022–2026 papers
  paired with official marking schemes; download button added under the embedded
  video; source log in `maths-sources.md`.
- 2026-12-05: download split into a reusable module + standalone service;
  signed URLs, structured errors, 480p cap, and a reusable video card. See
  `docs/downloads/README.md`.
- 2026-12-05: Biology pilot built at `/cbse/class-12/biology`; 2022–2026 papers
  paired with official marking schemes; 2026–27 sample paper checked; user's
  cover link cropped to 1024×512; source log in `biology-sources.md`.
- 2026-12-05: Biology was missing from the homepage "Class 12 CBSE" card set -  only `/subjects` had been updated. Fixed and written into `implementation.md`
  as a required step for every new subject.
- 2026-12-05: Exam tab fixed. It was a BCA-only server page even after Class 12
  was picked. `/exams` now reads the course selection and uses the same
  timeline, countdown and embedded PDF for both: BCA keeps its schedule and PDF,
  CBSE uses `cbseExamSession` and a local copy of the official date sheet
  (`blackstudy-pdfs/exams/cbse-xii-2027.pdf`), served at `/exams/cbse-xii-2027.pdf`. The home exam strip switches as well.
  Dates verified from the scanned PDF: Physics 16 Feb, Fine Arts 24 Feb,
  Chemistry 27 Feb, English 5 Mar, Maths 9 Mar, Biology 25 Mar, Computer
  Science 31 Mar 2027.
