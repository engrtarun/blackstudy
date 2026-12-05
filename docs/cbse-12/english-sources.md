# English Core 301: sources and checks

Checked on 5 December 2026. Every link below returned 200 and the file type in
brackets. Nothing is listed from a search result alone.

## Official

| What | URL | Result |
|---|---|---|
| Syllabus, 2026–27 | `https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/English_core_SecP2_2026-27.pdf` | 200 `application/pdf` |
| Board paper 2026 | `https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/English_Core.zip` | 200 `application/x-zip-compressed` |
| Marking scheme 2026 | `https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/English_Core.zip` | 200 `application/x-zip-compressed` |
| Board paper 2023 | `https://www.cbse.gov.in/cbsenew/question-paper/2023/XII/ENGLISH_CORE.zip` | 200 `application/x-zip-compressed` |
| Marking scheme 2023 | `https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/XII/English_Core.zip` | 200 `application/x-zip-compressed` |
| SQP 2026–27 | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/EnglishCore-SQP.pdf` | 200 `application/pdf` |
| SQP 2026–27 MS | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/EnglishCore-MS.pdf` | 200 `application/pdf` |
| SQP 2025–26 | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/EnglishCore-SQP.pdf` | 200 `application/pdf` |
| SQP 2025–26 MS | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/EnglishCore-MS.pdf` | 200 `application/pdf` |
| SQP 2024–25 | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/EnglishCore-SQP.pdf` | 200 `application/pdf` |
| SQP 2024–25 MS | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/EnglishCore-MS.pdf` | 200 `application/pdf` |
| Flamingo textbook | `https://ncert.nic.in/textbook/pdf/lefl1ps.pdf` | 200 `application/pdf` |
| Vistas textbook | `https://ncert.nic.in/textbook/pdf/levt1ps.pdf` | 200 `application/pdf` |
| Date sheet 2027 | `https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf` | 200 `application/pdf` |

Paper design, parsed from the 2026–27 SQP: 13 questions, 3 hours, **80 marks**.
Section A Reading **22**, Section B Creative Writing **18**, Section C
Literature **40**. Internal assessment is **20**.

## Video

| What | URL | Result |
|---|---|---|
| Flamingo + Vistas one-shot | `https://www.youtube.com/watch?v=pA2Vv0tcP7k` | `pA2Vv0tcP7k`, Nerdy Side, 11 March 2026, 2:22:39 |
| Chapter-wise course | `https://www.youtube.com/playlist?list=PLR76vHGpX2KZjISy6B9xZ3URF5irwHxyu` | 19 videos, Sunil Panda, December 2025 |

The playlist was checked with `yt-dlp --flat-playlist --dump-single-json`: 19
entries, opening with The Last Lesson and running through the Vistas stories.

## Deliberately not listed

- **2025 and 2024:** the question papers and the marking schemes returned 404 in
  every casing tried (`English_Core`, `ENGLISH_CORE`, `EnglishCore`, both folder
  casings). No pair, no listing.
- **2022:** the marking scheme is 200 but the question paper is 404. A scheme
  without a paper is not usable.
- The page says "Two years of papers" and explains the gap. It does not claim
  five.

## Cover

Source: the user-supplied yellow flat-lay with the "ENGLISH" wordmark, 675×453.

Brief:

- **Must stay whole:** the full "ENGLISH" wordmark, the keyboard and the colour
  swatches.
- **May be cropped:** the outer top papers and the mouse/coffee cup at the
  bottom edge.
- **Safe margin:** the wordmark keeps at least 40 px above and below in the
  exported file.

Export: centre 2:1 crop (y=57 to 395), Lanczos to 1536×768, unsharp mask radius
1.2 / 80% / threshold 3, JPEG quality 92. Saved as
`public/subjects/class-12-english.jpg`. No letter is cut.

## Date sheet

English Core 301 is on **Friday, 5 March 2027, 10:30 AM–1:30 PM**. Read from the
scanned 2027 date sheet, Class XII page 10.

## Checks

- `bun run typecheck` — pass (`tsc --noEmit` clean).
- `bun run lint` — 0 errors, 5 pre-existing warnings in `scripts/` and `skills/`.
- `GET /cbse/class-12/english` — 200.
- Card present on `/subjects` and in `cardsByCourse["cbse-12"]` on `/`.
