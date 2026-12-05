# Fine Arts 049–052: sources and checks

Checked on 5 December 2026. Every link below returned 200 and the file type in
brackets. No link is listed from a search result alone.

## Official

| What | URL | Result |
|---|---|---|
| Syllabus, 2026–27 (Classes XI–XII) | `https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Fine_Arts_SecP2_2026-27.pdf` | 200 `application/pdf`, 34 pages |
| Class 12 date sheet, 2027 | `https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf` | 200 `application/pdf` |
| 2026 theory paper | `https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Painting.zip` | 200 `application/x-zip-compressed` |
| 2026 marking scheme | `https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Painting.zip` | 200 `application/x-zip-compressed` |

The syllabus says **Subject Code 049 to 052**, four specialisations: Painting
(049), Graphics (050), Sculpture (051), Applied Art–Commercial Art (052).
Theory is **30 marks** (History of Indian Art); the practical is **70 marks**.
The syllabus PDF still carries "Classes XI-XII (2025-26)" in its header even
though it sits in the 2026–27 curriculum folder. That is CBSE's header, not a
mistake on this page.

## Video

| What | URL | Result |
|---|---|---|
| Full-syllabus revision | `https://www.youtube.com/watch?v=RoNnl4ZNHcw` | `RoNnl4ZNHcw`, Priyanka Sharma Art Studio, 24 February 2026, 3:02:35 |

Checked with `yt-dlp`: the upload is inside the three-year window and the
duration matches the card copy.

## Deliberately not listed

- **2025 paper:** `question-paper/2025/XII/Painting.zip` and every marking-scheme
  casing tried returned 404. CBSE does not have a 2025 Painting pair on the
  public server.
- **2024 paper:** `question-paper/2024/XII/PAINTING.zip` is 200, but the marking
  scheme returned 404 in every casing. A paper without a scheme is not listed
  as Verified.
- **2022 paper:** `question-paper/2022/XII/Painting.zip` is 200; its marking
  scheme is 404. Same rule, left out.
- **Sample paper:** no `FineArts-SQP.pdf` or `Painting-SQP.pdf` in the 2026–27
  SQP folder. Fine Arts is a practical subject and CBSE does not publish an SQP
  for it. The page says this instead of filling the section with a lookalike.

This is why the Practice section has one paper, not five. Five invented pairs
would look better and be wrong; the student complaint about quality is exactly
about that trade.

## Cover

Source: the Filmfare still supplied by the user, 1280×720.

Brief (also in `implementation.md`):

- **Must stay whole:** the student's face behind the sunglasses, and the horse
  painting.
- **May be cropped:** the plain wall at the right and the bottom edge of the
  painting.
- **Safe margin:** none above the head; the source already cuts the hairline at
  the top edge. Do not crop further from the top.

Export steps:

1. 2× Lanczos upscale (2560×1440), centre 2:1 crop.
2. Unsharp mask, radius 2.2, 130%, threshold 3.
3. Contrast +5%, colour +6%.
4. Save at 1536×768, quality 92.

The result is `public/subjects/class-12-fine-arts.jpg`. The source is soft and
compressed; sharpening restores the painting's outlines but cannot invent detail
that is not in the file. The face is not cut.

## Date sheet

Fine Arts theory (049 Painting, 050 Graphics, 051 Sculpture, 052 Applied Art) is
on **Wednesday, 24 February 2027, 10:30 AM–12:30 PM**. Read from the scanned
2027 date sheet, Class XII page 9. It is a two-hour paper, not three.

## Checks

- `bun run typecheck` — pass.
- `bun run lint` — 0 errors, 5 pre-existing warnings in `scripts/` and `skills/`.
- `GET /cbse/class-12/fine-arts` — 200, title `Class 12 Fine Arts (049–052), CBSE 2026–27`.
- Card present on `/subjects` and in `cardsByCourse["cbse-12"]` on `/`.
