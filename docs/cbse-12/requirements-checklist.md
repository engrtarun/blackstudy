# CBSE Class 12 brief: line-by-line checklist

Every requirement from the user brief, with status and evidence. Other agents
should update the status column, not delete rows. Status values: `done`,
`in progress`, `blocked` (waiting on the user), `not started`.

Last updated: 2026-12-05.

| # | Requirement (user's words) | Status | Evidence / where |
| --- | --- | --- | --- |
| 1 | "12th class cbsc ka maal site per daal do" | in progress | Math pilot page; rest after review |
| 2 | Home page BCA Sem 3 ke 5 subject cards "wo hi rahe" | done | `src/app/(site)/page.tsx` untouched for cards |
| 3 | "user select kaha se karega?" (BCA vs Class 12 switcher) | blocked | User said "aabhi me batuga, usko solve mat karna" |
| 4 | "new list of subject 12th cbsc" | in progress | Math first; full list waiting on user review |
| 5 | Understand what a student gets after clicking a subject card | done | `docs/cbse-12/README.md` sections 1-6 |
| 6 | Current syllabus | done | Official 2026–27 syllabus, 200 OK + parsed (80 + 20, 13 chapters, unit marks) |
| 7 | One-shot video | done | `y5bDGjfSMbI`, 8 March 2026, 6 h 10 min, upload date verified |
| 8 | YouTube video playlists | done | Magnet Brains 461 lectures (Apr 2024–Nov 2025); Next Toppers 13 one-shots (Jun–Aug 2025) |
| 9 | Handwritten notes; book if available, else important notes | done | Collegedunia 13 chapter PDFs; NCERT Part 1/2; Teachoo solutions |
| 10 | Important articles | done | GeeksforGeeks 13-chapter notes, 200 OK |
| 11 | Old exam papers, practice papers, tips | done | 2022–2026 QP+MS; 3 SQPs; 2 official practice sets; 7-day plan |
| 12 | "agar exam ho gya toh live exam paper" | done | 2026 paper + MS and official 2027 date sheet |
| 13 | "make sure all exam papers ki answer keys ho" | done | Every QP zip paired with official MS; counts in `maths-sources.md` |
| 14 | "maximum provide karwana hai" | done | All six sections have checked links; nothing empty |
| 15 | Gyaani AI structure (6 sections, 3 questions) | done | `docs/cbse-12/README.md` |
| 16 | Previous 5 years papers with answer keys | done | 2022–2026; 2021 cancelled; 2022 split-year caveat |
| 17 | "research karke lagana hai" | done | `docs/cbse-12/maths-sources.md`, checked 5 Dec 2026 |
| 18 | Save the structure in MD for other agents | done | `docs/cbse-12/README.md` + this file |
| 19 | "sabse pehle math ka banao, me review karuga" | in progress | Math pilot only; no other subject page yet |
| 20 | "baki ka baad me" | done | Scope locked in README |
| 21 | Home switcher: "aabhi me batuga usko solve mat karna" | blocked | Do not touch until the user explains it |
| 22 | "tab tak math ka maal teyar karo" | done | Page built at `/cbse/class-12/maths` |
| 23 | "me math card ki img dunga" | done | Image received: `public/subjects/class-12-maths.jpg` |
| 24 | Math card image "2:1 me use kar lena" | done | Cropped to 1024x512 (2:1), 93 KB |
| 25 | "kaise manu ki prompt ki ek ek line padhi gayi" | done | Checklist + TODO + timebox + `maths-sources.md` + zip PDF counts |
| 26 | Rule: YouTube video 3 saal se purana na ho | done | README section 2; enforced in source checks |
| 27 | Content writing skills | done | `docs/copy.md` rules applied; page copy reviewed for slop |
| 28 | No empty sections; show only real content | done | README rule 4 |
| 29 | One-shot and playlist separate | done | README section 2 |
| 30 | Official marking scheme preferred; teacher-reviewed labeled | done | README section 4 |
| 31 | Solution status: Pending / Available / Verified | done | README section 6 |
| 32 | 3-second UX: identity, value, action | done | README page header |
| 33 | Do not show a paper without solutions | done | README section 4 |
| 34 | "yt video ke niche download btn ho" | done | One **Download video** button below the player. Default opens a two-provider menu (SSYouTube / GENYT) in a new tab. The self-hosted yt-dlp path is opt-in and blocked on datacenter IPs. See `docs/HANDOFF-2026-12-05.md`. |
| 35 | 5-year window update | done | 2022–2026; 2021 exams cancelled; 2022 split year noted in data and source log |
| 36 | "biology for 12cbsc ... math jaisa banao" (user, 5 Dec 2026) | done | `/cbse/class-12/biology` built with the same six sections and row components |
| 37 | Biology 044 syllabus, current session | done | Official 2026–27 syllabus, 200 OK + 15 pages parsed. 70 theory + 30 practical; five units, 13 chapters |
| 38 | Biology papers with answers | done | 2022–2026 QP+MS (all 200, zip type checked; 2023 MS opened); 3 SQPs + 2 official practice sets, both links per row |
| 39 | Biology notes, videos and exam prep | done | Collegedunia notes/recall sheets/solutions; NCERT textbook page; Magnet Brains 226 lectures; NCERT Wallah 13 chapter one-shots; Educart + LearnCBSE questions |
| 40 | Biology card and cover | done | `public/subjects/class-12-biology.jpg`, cropped from the user's link to 1024×512; card added to `/subjects` (count 2) and to the homepage "Class 12 CBSE" card set |
| 41 | Biology links research saved as MD | done | `docs/cbse-12/biology-sources.md`, checked 5 Dec 2026 |
| 42 | Chemistry page, code 043 | done | `/cbse/class-12/chemistry` 200; 043 fixed from 042 in data and card; 27 links verified during build |
| 43 | Chemistry source log | not started | `docs/cbse-12/chemistry-sources.md` still missing |
| 44 | Physics page and card | done | `/cbse/class-12/physics` 200; cover re-cropped bottom-anchored; card on both lists |
| 45 | Physics source log | not started | `docs/cbse-12/physics-sources.md` still missing |
| 46 | Fine Arts page, cover, card | done | `/cbse/class-12/fine-arts` 200; 049–052, 30 + 70; `fine-arts-sources.md` |
| 47 | Computer Science page, cover, card | done | `/cbse/class-12/computer-science` 200; 083, 40 + 10 + 20; `computer-science-sources.md` |
| 48 | English Core page, cover, card | done | `/cbse/class-12/english` 200; 301, 22 + 18 + 40; `english-sources.md` |
| 49 | Cover brief before every crop, written in MD | done | `implementation.md` cover brief section, with Maths/Biology/Chemistry/Physics/Fine Arts/Computer Science/English |
| 50 | Both card lists updated for every subject | done | `/subjects` count 7 and `cardsByCourse["cbse-12"]` has Maths, Biology, Chemistry, Physics, Fine Arts, Computer Science, English |
| 51 | Exams tab must follow the course picked | done | `/exams` is course-aware and uses the same timeline, countdown and embedded PDF as BCA; with `cbse-12` it shows the seven CBSE papers and `public/exams/cbse-xii-2027.pdf`, never the BCA schedule. The home strip switches too. |
| 52 | Exact CBSE dates on every page | done | Date sheet rendered page by page and read: Physics 16 Feb, Fine Arts 24 Feb, Chemistry 27 Feb, English 5 Mar, Maths 9 Mar, Biology 25 Mar, CS 31 Mar 2027. |

## Evidence log

Append one line per check. Use IST timestamps.

- 2026-12-05: TODO read, timebox started (`cbse12-math`, 90m soft, deadline 17:28 IST).
- 2026-12-05: vault searched for content-writing skills; `writing-shape` reviewed.
- 2026-12-05: Math card downloaded from the user's URL and cropped to 1024x512.
- 2026-12-05: structure saved in `docs/cbse-12/README.md`.
- 2026-12-05 16:10: Class XII Maths 041 found in the official 2027 date sheet: 9 March 2027, 10:30–13:30.
- 2026-12-05 16:20: all 10 official zips downloaded and opened. QP/MS PDF counts: 2026 16/16, 2025 19/20, 2024 19/16 (16 unique papers), 2023 16/16, 2022 16/17.
- 2026-12-05 16:24: one-shot `y5bDGjfSMbI` metadata: 8 March 2026, 6 h 10 min. Magnet Brains playlist: 461 lectures, 5 Apr 2024–20 Nov 2025, all 13 chapters. Next Toppers: 13 one-shots, Jun–Aug 2025.
- 2026-12-05 16:27: SQP 2026–27, 2025–26 and 2024–25 all 200 OK with marking schemes.
- 2026-12-05 16:31: page `/cbse/class-12/maths` returns 200; Download button renders locally and points at `/api/videos/y5bDGjfSMbI/download`.
- 2026-12-05 16:33: `maths-sources.md` and `implementation.md` written; checklist updated.
- 2026-12-05: Biology 044 found in the official 2027 date sheet: 25 March 2027, 10:30–13:30 (Class XII Delhi scheme, page 11).
- 2026-12-05: Biology 2026–27 syllabus downloaded and parsed: 70 theory + 30 practical, five units, 13 chapters.
- 2026-12-05: all 10 official Biology QP/MS URLs checked 200 with zip content type; 2023 MS zip opened (10 Biology PDFs).
- 2026-12-05: SQP 2026–27 opened: 33 questions, 70 marks, 3 hours, no overall choice. All five SQP/practice paper pairs 200 OK.
- 2026-12-05: one-shot `9_bPLUwb5cw` metadata: 25 March 2026, 5 h 41 min, full-syllabus description. Magnet Brains playlist: 226 lectures, 5 Apr 2024–19 Mar 2025. NCERT Wallah 13 chapter one-shots, Jan–Feb 2026.
- 2026-12-05: `/cbse/class-12/biology` built; user's cover link cropped to 1024×512; `biology-sources.md`, README, implementation note and checklist updated.
- 2026-12-05: user selected "Class 12 CBSE" on `/` and saw only Math. Cause: homepage `cardsByCourse["cbse-12"]` held one card. Biology card added there; rule written into `implementation.md` (check both card lists).
