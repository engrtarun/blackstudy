# Computer Science 083: sources and checks

Checked on 5 December 2026. Every link below returned 200 and the file type in
brackets. Nothing is listed from a search result alone.

## Official

| What | URL | Result |
|---|---|---|
| Syllabus, 2026–27 | `https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Computer_Science_SecP2_2026-27.pdf` | 200 `application/pdf` |
| Board paper 2026 | `https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Computer_Science.zip` | 200 `application/x-zip-compressed` |
| Marking scheme 2026 | `https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Computer_Science.zip` | 200 `application/x-zip-compressed` |
| Board paper 2024 | `https://www.cbse.gov.in/cbsenew/question-paper/2024/XII/COMPUTER_SCIENCE.zip` | 200 `application/x-zip-compressed` |
| Marking scheme 2024 | `https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/XII/Computer_Science.zip` | 200 `application/x-zip-compressed` |
| Board paper 2022 | `https://www.cbse.gov.in/cbsenew/question-paper/2022/XII/Computer_Science.zip` | 200 `application/x-zip-compressed` |
| Marking scheme 2022 | `https://www.cbse.gov.in/cbsenew/marking-scheme/2022/XII/Computer_Science.zip` | 200 `application/x-zip-compressed` |
| SQP 2026–27 | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/ComputerScience-SQP.pdf` | 200 `application/pdf` |
| SQP 2026–27 MS | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/ComputerScience-MS.pdf` | 200 `application/pdf` |
| SQP 2025–26 | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/ComputerScience-SQP.pdf` | 200 `application/pdf` |
| SQP 2025–26 MS | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/ComputerScience-MS.pdf` | 200 `application/pdf` |
| SQP 2024–25 | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/ComputerScience-SQP.pdf` | 200 `application/pdf` |
| SQP 2024–25 MS | `https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/ComputerScience-MS.pdf` | 200 `application/pdf` |
| Date sheet 2027 | `https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf` | 200 `application/pdf` |

Syllabus marks, parsed from the PDF: Unit 1 Computational Thinking and
Programming – 2 = **40**, Unit 2 Computer Networks = **10**, Unit 3 Database
Management = **20**, theory total **70**; practical **30**.

## Video

| What | URL | Result |
|---|---|---|
| Full-syllabus marathon | `https://www.youtube.com/watch?v=P4_wrP6-Tho` | `P4_wrP6-Tho`, Barkha Mam - App Tech Guru, 16 March 2026, 3:15:45 |
| Complete course | `https://www.youtube.com/playlist?list=PLSjj11_nwh2Y` | 17 videos, Quick Learning, October 2026 |

Checked with `yt-dlp --flat-playlist --dump-single-json`: 17 entries. The
one-shot is inside the three-year window.

## Deliberately not listed

- **2025 paper:** every casing tried returned 404
  (`question-paper/2025/XII/Computer_Science.zip`,
  `COMPUTER_SCIENCE.zip`, marking-scheme variants). CBSE does not have the 2025
  pair on the public server.
- **2023 paper:** the marking scheme is 200 but the question paper is 404 in
  every casing tried. A scheme without a paper is not usable, so the year is
  left out.
- The page says "three years of papers" in the title and explains the gap
  underneath. It does not claim five.

## Cover

Source: `https://pixhost.to/show/5577/692716942_nupiwiljkeo.jpg` (900×771).

Brief:

- **Must stay whole:** the student's face, glasses and the MacBook lid.
- **May be cropped:** the painting at the left edge, the sofa and the table
  below the laptop.
- **Safe margin:** the head already touches the top edge in the source. A 2:1
  crop cannot hold both the full head and the whole laptop, so the frame starts
  50 px down: the face stays whole and the laptop lid plus part of the logo stay
  visible. Cropping from the very top cut the laptop to a white sliver and was
  rejected.

Export: 2:1 crop at y=50, Lanczos to 1536×768, unsharp mask radius 1.6 / 90% /
threshold 3, JPEG quality 92. Saved as
`public/subjects/class-12-computer-science.jpg`.

## Date sheet

Computer Science 083 is on **Wednesday, 31 March 2027, 10:30 AM–1:30 PM**. Read
from the scanned 2027 date sheet, Class XII page 12.

## Checks

- `bun run typecheck` — see the run log.
- `bun run lint` — 0 errors.
- `GET /cbse/class-12/computer-science` — 200.
- Card present on `/subjects` and in `cardsByCourse["cbse-12"]` on `/`.
