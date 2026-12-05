export type SourceStatus = "Official" | "Verified" | "Available";

export type SourceLink = {
  kind: string;
  title: string;
  description: string;
  href: string;
  source: string;
  meta?: string;
  status?: SourceStatus;
};

export type PaperLink = {
  label: string;
  title: string;
  description: string;
  paperHref: string;
  schemeHref: string;
  status: SourceStatus;
  note?: string;
};

export const maths = {
  name: "Mathematics",
  code: "041",
  board: "CBSE",
  classLabel: "Class 12",
  session: "2026–27",
  examDate: "9 March 2027",
  examDay: "Tuesday",
  examTime: "10:30 AM to 1:30 PM",
  checked: "5 December 2026",
  cover: "/subjects/class-12-maths.jpg",
  description:
    "Relations, functions, calculus, vectors, probability. 13 chapters, 80 marks theory and 20 marks internal.",
  intro:
    "One page for the whole course. Check the syllabus, watch the one-shot, then work through 5 years of papers with the official marking scheme.",
  oneShot: {
    youtubeId: "y5bDGjfSMbI",
    title: "Class 12 Maths Marathon 2026 | Final One Shot Revision",
    channel: "NCERT Wallah",
    uploaded: "8 March 2026",
    href: "https://www.youtube.com/watch?v=y5bDGjfSMbI",
  },
};

export const units = [
  {
    name: "Relations and Functions",
    marks: 8,
    chapters: ["Relations and Functions", "Inverse Trigonometric Functions"],
  },
  {
    name: "Algebra",
    marks: 10,
    chapters: ["Matrices", "Determinants"],
  },
  {
    name: "Calculus",
    marks: 35,
    chapters: [
      "Continuity and Differentiability",
      "Application of Derivatives",
      "Integrals",
      "Application of Integrals",
      "Differential Equations",
    ],
  },
  {
    name: "Vectors and Three-Dimensional Geometry",
    marks: 14,
    chapters: ["Vector Algebra", "Three Dimensional Geometry"],
  },
  {
    name: "Linear Programming",
    marks: 5,
    chapters: ["Linear Programming"],
  },
  {
    name: "Probability",
    marks: 8,
    chapters: ["Probability"],
  },
];

export const startHere: SourceLink[] = [
  {
    kind: "Syllabus",
    title: "Mathematics 041 syllabus, 2026–27",
    description:
      "The full Class 12 syllabus. Unit marks, the 13 chapters and the 20-mark internal assessment.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Maths_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "PDF",
    status: "Official",
  },
  {
    kind: "Video",
    title: "One-shot revision with NCERT Wallah",
    description:
      "The whole course in one revision video. Watch it after your first pass, not before chapter 1.",
    href: "https://www.youtube.com/watch?v=y5bDGjfSMbI",
    source: "YouTube · NCERT Wallah",
    meta: "8 March 2026",
    status: "Verified",
  },
  {
    kind: "Notes",
    title: "Handwritten notes for all 13 chapters",
    description:
      "Chapter-wise notes with formula boxes and diagrams. Use them for the second and third revision passes.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-handwritten-notes-class-12-maths",
    source: "Collegedunia",
    meta: "13 chapters",
    status: "Available",
  },
];

export const learnLinks: SourceLink[] = [
  {
    kind: "Playlist",
    title: "Complete video course",
    description:
      "Every chapter from the first definition to the last exercise. 461 lectures in one playlist.",
    href:
      "https://www.youtube.com/playlist?list=PLVLoWQFkZbhWENNsv70Pwzxb_ddDm8EjM",
    source: "YouTube · Magnet Brains",
    meta: "461 lectures · April 2024 to November 2025",
  },
  {
    kind: "Playlist",
    title: "One-shot for each chapter",
    description:
      "Thirteen videos, one per chapter. Watch the chapter one-shot before you attempt its questions.",
    href:
      "https://www.youtube.com/playlist?list=PLn_a0n7nt5YmTC0hN_pY0rj1-OqWDsPGl",
    source: "YouTube · Next Toppers - 12th Science",
    meta: "13 videos · June to August 2025",
  },
  {
    kind: "Articles",
    title: "Chapter notes for a second read",
    description:
      "Short explanations of every chapter for the days when the NCERT textbook feels heavy.",
    href: "https://www.geeksforgeeks.org/maths/cbse-class-12-maths-notes/",
    source: "GeeksforGeeks",
    meta: "13 chapters",
  },
];

export const notesLinks: SourceLink[] = [
  {
    kind: "Notes",
    title: "Handwritten notes, all 13 chapters",
    description:
      "Neat, chapter-wise notes with formula boxes, graphs and labelled diagrams. Updated for 2026–27.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-handwritten-notes-class-12-maths",
    source: "Collegedunia",
    meta: "PDF · 13 chapters",
    status: "Available",
  },
  {
    kind: "Formula sheet",
    title: "Every formula on one page",
    description:
      "Chapter-wise formulas, integration rules and a topic map. Print it for the last week and the night before.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-formula-sheet-class-12-maths",
    source: "Collegedunia",
    meta: "Web page · 2026–27",
    status: "Available",
  },
  {
    kind: "Book",
    title: "NCERT Mathematics, Part 1",
    description:
      "The official textbook for chapters 1 to 6. Read the chapter before you open any notes.",
    href: "https://ncert.nic.in/textbook/pdf/lemh1ps.pdf",
    source: "NCERT",
    meta: "PDF · Part 1",
    status: "Official",
  },
  {
    kind: "Book",
    title: "NCERT Mathematics, Part 2",
    description:
      "The official textbook for chapters 7 to 13. Every board question starts from these exercises.",
    href: "https://ncert.nic.in/textbook/pdf/lemh2ps.pdf",
    source: "NCERT",
    meta: "PDF · Part 2",
    status: "Official",
  },
  {
    kind: "Solutions",
    title: "NCERT solutions, chapter by chapter",
    description:
      "Worked answers to every NCERT exercise, in the same chapter order as the textbook.",
    href: "https://www.teachoo.com/subjects/cbse-maths/class-12th/",
    source: "Teachoo",
    meta: "13 chapters",
    status: "Available",
  },
];

export const papers: PaperLink[] = [
  {
    label: "2026",
    title: "Board paper, 2026",
    description:
      "The latest Class 12 Maths paper, with the official marking scheme for every question.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Mathematics.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Mathematics.zip",
    status: "Verified",
  },
  {
    label: "2025",
    title: "Board paper, 2025",
    description:
      "The full paper and the marking scheme. Start with this one if you want the current pattern.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2025/XII/MATHEMATICS.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/XII/Math.zip",
    status: "Verified",
  },
  {
    label: "2024",
    title: "Board paper, 2024",
    description:
      "A standard 80-mark paper with the official scheme. Good for a timed attempt.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2024/XII/MATHEMATICS.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/XII/Mathematics.zip",
    status: "Verified",
  },
  {
    label: "2023",
    title: "Board paper, 2023",
    description:
      "The first full paper after the syllabus was rationalised. Check it against the current chapter list.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2023/XII/MATHEMATICS.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/XII/Math_XII.zip",
    status: "Verified",
  },
  {
    label: "2022",
    title: "Board paper, 2022",
    description:
      "The split year: Term 1 was MCQ and Term 2 was subjective. Both terms and all sets are in the paper file.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2022/XII/Math.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2022/XII/Math.zip",
    status: "Verified",
    note: "Term 1 and Term 2. Do not treat it as one 80-mark paper.",
  },
];

export const practicePapers: PaperLink[] = [
  {
    label: "2027",
    title: "Sample paper, 2026–27",
    description:
      "The official CBSE sample paper for this session, with the marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Maths-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Maths-MS.pdf",
    status: "Official",
    note: "38 questions. 80 marks. 3 hours.",
  },
  {
    label: "2026",
    title: "Sample paper, 2025–26",
    description:
      "Last session's official sample paper, with the marking scheme. Good for a second timed attempt.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/Maths-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/Maths-MS.pdf",
    status: "Official",
    note: "Previous session. Same paper design as 2026–27.",
  },
  {
    label: "2025",
    title: "Sample paper, 2024–25",
    description:
      "Two sessions old, but still official. Use it for extra timed practice.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/Maths-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/Maths-MS.pdf",
    status: "Official",
    note: "Check every question against the current chapter list.",
  },
  {
    label: "Set 1",
    title: "Additional practice questions, 2023–24",
    description:
      "Official extra questions based on the complete syllabus, with a marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Maths-PQ.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Maths-PQMS.pdf",
    status: "Official",
    note: "Older session. Use it after the 2026–27 sample paper.",
  },
  {
    label: "Set 2",
    title: "Additional practice questions, Set 2",
    description:
      "A second official set for extra timed practice, with answers.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Maths-PQ2.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Maths-PQMS2.pdf",
    status: "Official",
    note: "Same session as Set 1.",
  },
];

export const practiceLinks: SourceLink[] = [
  {
    kind: "Playlist",
    title: "Chapter-wise previous year questions",
    description:
      "Chapter-wise PYQs from the last 12 years, plus MCQ and case-study marathons.",
    href:
      "https://www.youtube.com/playlist?list=PLr6TOxpiWwuFlKPwZjfRloO71RuQ4vlon",
    source: "YouTube · cbseclass videos",
    meta: "Started February 2024",
  },
];

export const examLinks: SourceLink[] = [
  {
    kind: "Questions",
    title: "Important questions with worked answers, 2026–27",
    description:
      "Chapter-wise questions with step-by-step solutions. Use it after one full revision.",
    href:
      "https://www.educart.co/cbse/cbse-class-12-maths-important-questions",
    source: "Educart",
    meta: "13 chapters",
    status: "Available",
  },
  {
    kind: "Questions",
    title: "Chapter-wise important questions",
    description:
      "A second set of repeated questions, with answers, when the first set runs out.",
    href:
      "https://www.learncbse.in/important-questions-for-class-12-maths/",
    source: "LearnCBSE",
    meta: "13 chapters",
    status: "Available",
  },
  {
    kind: "Revision",
    title: "Formula sheet for the last week",
    description:
      "Every formula and integration rule on one page. Keep it next to your rough notebook.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-formula-sheet-class-12-maths",
    source: "Collegedunia",
    meta: "2026–27",
    status: "Available",
  },
];

export const updates: PaperLink[] = [
  {
    label: "2026",
    title: "2026 board paper and answer key",
    description:
      "The paper from the last board exam, with the official marking scheme.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Mathematics.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Mathematics.zip",
    status: "Verified",
  },
  {
    label: "SQP",
    title: "Sample paper for 2026–27",
    description:
      "CBSE says the question paper design and assessment pattern are unchanged for this session.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Maths-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Maths-MS.pdf",
    status: "Official",
  },
];

export const dateSheet = {
  kind: "Date sheet",
  title: "CBSE Class 12 date sheet, 2027",
  description:
    "Mathematics 041 is on Tuesday, 9 March 2027, 10:30 AM to 1:30 PM. Applied Mathematics 241 is in the same slot.",
  href:
    "https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf",
  source: "CBSE",
  meta: "Released 6 November 2026",
  status: "Official" as const,
};

export const biology = {
  name: "Biology",
  code: "044",
  board: "CBSE",
  classLabel: "Class 12",
  session: "2026–27",
  examDate: "25 March 2027",
  examDay: "Thursday",
  examTime: "10:30 AM to 1:30 PM",
  checked: "5 December 2026",
  cover: "/subjects/class-12-biology.jpg",
  description:
    "Reproduction, genetics, biotechnology and ecology. 13 chapters, 70 marks theory and 30 marks practical.",
  intro:
    "One page for the whole course. Check the syllabus, watch the one-shot, then work through 5 years of papers with the official marking scheme.",
  oneShot: {
    youtubeId: "9_bPLUwb5cw",
    title: "Class 12 Biology Complete Revision | Final One Shot | CBSE Boards 2026",
    channel: "NCERT Wallah",
    uploaded: "25 March 2026",
    href: "https://www.youtube.com/watch?v=9_bPLUwb5cw",
  },
};

export const biologyUnits = [
  {
    name: "Reproduction",
    marks: 16,
    chapters: [
      "Sexual Reproduction in Flowering Plants",
      "Human Reproduction",
      "Reproductive Health",
    ],
  },
  {
    name: "Genetics and Evolution",
    marks: 20,
    chapters: [
      "Principles of Inheritance and Variation",
      "Molecular Basis of Inheritance",
      "Evolution",
    ],
  },
  {
    name: "Biology and Human Welfare",
    marks: 12,
    chapters: ["Human Health and Diseases", "Microbes in Human Welfare"],
  },
  {
    name: "Biotechnology and its Applications",
    marks: 12,
    chapters: [
      "Biotechnology – Principles and Processes",
      "Biotechnology and its Applications",
    ],
  },
  {
    name: "Ecology and Environment",
    marks: 10,
    chapters: [
      "Organisms and Populations",
      "Ecosystem",
      "Biodiversity and its Conservation",
    ],
  },
];

export const biologyStartHere: SourceLink[] = [
  {
    kind: "Syllabus",
    title: "Biology 044 syllabus, 2026–27",
    description:
      "The full Class 12 syllabus. Five units, 13 chapters and the 30-mark practical assessment.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Biology_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "PDF",
    status: "Official",
  },
  {
    kind: "Video",
    title: "One-shot revision with NCERT Wallah",
    description:
      "The whole course in one revision video. Watch it after your first pass, not before chapter 1.",
    href: "https://www.youtube.com/watch?v=9_bPLUwb5cw",
    source: "YouTube · NCERT Wallah",
    meta: "25 March 2026",
    status: "Verified",
  },
  {
    kind: "Notes",
    title: "Handwritten notes for all 13 chapters",
    description:
      "Chapter-wise notes with labelled diagrams and flowcharts. Use them for the second and third revision passes.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-handwritten-notes-class-12-biology",
    source: "Collegedunia",
    meta: "13 chapters",
    status: "Available",
  },
];

export const biologyLearnLinks: SourceLink[] = [
  {
    kind: "Playlist",
    title: "Complete video course",
    description:
      "Every chapter from the first diagram to the last exercise. 226 lectures in one playlist.",
    href:
      "https://www.youtube.com/playlist?list=PLVLoWQFkZbhXy7if3Grafu9UngDHol9EX",
    source: "YouTube · Magnet Brains",
    meta: "226 lectures · April 2024 to March 2025",
  },
  {
    kind: "Playlist",
    title: "One-shot for each chapter",
    description:
      "Thirteen videos, one per chapter. Watch the chapter one-shot before you attempt its questions.",
    href:
      "https://www.youtube.com/playlist?list=PL2xF3HCNxGM9zIVxr9FautCqxinO-7QzJ",
    source: "YouTube · NCERT Wallah",
    meta: "13 videos · January to February 2026",
  },
  {
    kind: "Articles",
    title: "Chapter notes for a second read",
    description:
      "Short explanations of every chapter for the days when the NCERT textbook feels heavy.",
    href: "https://collegedunia.com/exams/cbse-class-xii/biology",
    source: "Collegedunia",
    meta: "13 chapters",
  },
];

export const biologyNotesLinks: SourceLink[] = [
  {
    kind: "Notes",
    title: "Handwritten notes, all 13 chapters",
    description:
      "Neat, chapter-wise notes with labelled diagrams and process flowcharts. Updated for 2026–27.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-handwritten-notes-class-12-biology",
    source: "Collegedunia",
    meta: "PDF · 13 chapters",
    status: "Available",
  },
  {
    kind: "Revision sheet",
    title: "Every key fact on one page per chapter",
    description:
      "Short chapter sheets for definitions, diagrams and processes. Print them for the last week and the night before.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-formula-sheet-class-12-biology",
    source: "Collegedunia",
    meta: "Web page · 13 chapters",
    status: "Available",
  },
  {
    kind: "Book",
    title: "NCERT Biology, Class 12",
    description:
      "The official textbook. Download the chapter PDFs from the NCERT page and read the chapter before you open any notes.",
    href: "https://ncert.nic.in/textbook.php?lebo1=0-13",
    source: "NCERT",
    meta: "Official · chapter PDFs",
    status: "Official",
  },
  {
    kind: "Solutions",
    title: "NCERT solutions, chapter by chapter",
    description:
      "Worked answers to every NCERT exercise, in the same chapter order as the textbook.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-solutions-class-12-biology",
    source: "Collegedunia",
    meta: "13 chapters",
    status: "Available",
  },
  {
    kind: "Solutions",
    title: "A second set of NCERT answers",
    description:
      "Use this set when an exercise answer is still not clear after the first read.",
    href: "https://www.learncbse.in/ncert-solutions-class-12-biology/",
    source: "LearnCBSE",
    meta: "13 chapters",
    status: "Available",
  },
];

export const biologyPapers: PaperLink[] = [
  {
    label: "2026",
    title: "Board paper, 2026",
    description:
      "The latest Class 12 Biology paper, with the official marking scheme for every question.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Biology.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Biology.zip",
    status: "Verified",
  },
  {
    label: "2025",
    title: "Board paper, 2025",
    description:
      "The full paper and the marking scheme. Start with this one if you want the current pattern.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2025/XII/BIOLOGY.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/XII/Biology.zip",
    status: "Verified",
  },
  {
    label: "2024",
    title: "Board paper, 2024",
    description:
      "A standard 70-mark paper with the official scheme. Good for a timed attempt.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2024/XII/BIOLOGY.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/XII/Biology.zip",
    status: "Verified",
  },
  {
    label: "2023",
    title: "Board paper, 2023",
    description:
      "Check every question against the 2026–27 chapter list. Some older topics are no longer in the syllabus.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2023/XII/BIOLOGY.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/XII/Biology.zip",
    status: "Verified",
    note: "Opened and checked: 10 marking-scheme PDFs, all Biology sets.",
  },
  {
    label: "2022",
    title: "Board paper, 2022",
    description:
      "The split year: Term 1 was MCQ and Term 2 was subjective. Both terms and all sets are in the paper file.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2022/XII/Biology.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2022/XII/Biology.zip",
    status: "Verified",
    note: "Term 1 and Term 2. Do not treat it as one 70-mark paper.",
  },
];

export const biologyPracticePapers: PaperLink[] = [
  {
    label: "2027",
    title: "Sample paper, 2026–27",
    description:
      "The official CBSE sample paper for this session, with the marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Biology-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Biology-MS.pdf",
    status: "Official",
    note: "33 questions. 70 marks. 3 hours. No overall choice.",
  },
  {
    label: "2026",
    title: "Sample paper, 2025–26",
    description:
      "Last session's official sample paper, with the marking scheme. Good for a second timed attempt.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/Biology-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/Biology-MS.pdf",
    status: "Official",
    note: "Previous session. Same paper design as 2026–27.",
  },
  {
    label: "2025",
    title: "Sample paper, 2024–25",
    description:
      "Two sessions old, but still official. Use it for extra timed practice.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/Biology-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/Biology-MS.pdf",
    status: "Official",
    note: "Check every question against the current chapter list.",
  },
  {
    label: "Set 1",
    title: "Additional practice questions, 2023–24",
    description:
      "Official extra questions based on the complete syllabus, with a marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Biology-PQ.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Biology-PQMS.pdf",
    status: "Official",
    note: "Older session. Use it after the 2026–27 sample paper.",
  },
  {
    label: "Set 2",
    title: "Additional practice questions, Set 2",
    description:
      "A second official set for extra timed practice, with answers.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Biology-PQ2.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Biology-PQMS2.pdf",
    status: "Official",
    note: "Same session as Set 1.",
  },
];

export const biologyPracticeLinks: SourceLink[] = [
  {
    kind: "Playlist",
    title: "Chapter-wise previous year questions",
    description:
      "Chapter-wise PYQs from recent board papers. Use them after you finish a chapter's one-shot.",
    href:
      "https://www.youtube.com/playlist?list=PL2xF3HCNxGM-FxjNUGC_ZK6rmJmFYmqX6",
    source: "YouTube · NCERT Wallah",
    meta: "12 videos · January to February 2025",
  },
];

export const biologyExamLinks: SourceLink[] = [
  {
    kind: "Questions",
    title: "Important questions with worked answers, 2026–27",
    description:
      "Chapter-wise questions with step-by-step solutions. Use it after one full revision.",
    href:
      "https://www.educart.co/cbse/cbse-class-12-biology-important-questions",
    source: "Educart",
    meta: "13 chapters",
    status: "Available",
  },
  {
    kind: "Questions",
    title: "Chapter-wise important questions",
    description:
      "A second set of repeated questions, with answers, when the first set runs out.",
    href:
      "https://www.learncbse.in/important-questions-for-class-12-biology/",
    source: "LearnCBSE",
    meta: "13 chapters",
    status: "Available",
  },
  {
    kind: "Revision",
    title: "Recall sheets for the last week",
    description:
      "One short sheet per chapter. Definitions, diagrams and processes you keep forgetting.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-formula-sheet-class-12-biology",
    source: "Collegedunia",
    meta: "13 chapters",
    status: "Available",
  },
];

export const biologyUpdates: PaperLink[] = [
  {
    label: "2026",
    title: "2026 board paper and answer key",
    description:
      "The paper from the last board exam, with the official marking scheme.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Biology.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Biology.zip",
    status: "Verified",
  },
  {
    label: "SQP",
    title: "Sample paper for 2026–27",
    description:
      "CBSE says the question paper design and assessment pattern are unchanged for this session.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Biology-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Biology-MS.pdf",
    status: "Official",
  },
];

export const biologyDateSheet = {
  kind: "Date sheet",
  title: "CBSE Class 12 date sheet, 2027",
  description:
    "Biology 044 is on Thursday, 25 March 2027, 10:30 AM to 1:30 PM.",
  href:
    "https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf",
  source: "CBSE",
  meta: "Released 6 November 2026",
  status: "Official" as const,
};

export const chemistry = {
  name: "Chemistry",
  code: "043",
  board: "CBSE",
  classLabel: "Class 12",
  session: "2026–27",
  examDate: "27 February 2027",
  examDay: "Saturday",
  examTime: "10:30 AM to 1:30 PM",
  checked: "5 December 2026",
  cover: "/subjects/class-12-chemistry.jpg",
  description:
    "Solutions, electrochemistry, kinetics and organic chemistry. 10 units, 70 marks theory and 30 marks practical.",
  intro:
    "One page for the whole course. Check the syllabus, watch the one-shot, then work through 5 years of papers with the official marking scheme.",
  oneShot: {
    youtubeId: "o4W6Y9VbYCk",
    title: "Class 12 Chemistry Marathon 2026 | Final One Shot Revision for CBSE Boards 2026",
    channel: "NCERT Wallah",
    uploaded: "27 February 2026",
    href: "https://www.youtube.com/watch?v=o4W6Y9VbYCk",
  },
};

export const chemistryUnits = [
  { name: "Solutions", marks: 7, chapters: ["Solutions"] },
  { name: "Electrochemistry", marks: 9, chapters: ["Electrochemistry"] },
  { name: "Chemical Kinetics", marks: 7, chapters: ["Chemical Kinetics"] },
  {
    name: "d- and f-Block Elements",
    marks: 7,
    chapters: ["d- and f-Block Elements"],
  },
  { name: "Coordination Compounds", marks: 7, chapters: ["Coordination Compounds"] },
  {
    name: "Haloalkanes and Haloarenes",
    marks: 6,
    chapters: ["Haloalkanes and Haloarenes"],
  },
  {
    name: "Alcohols, Phenols and Ethers",
    marks: 6,
    chapters: ["Alcohols, Phenols and Ethers"],
  },
  {
    name: "Aldehydes, Ketones and Carboxylic Acids",
    marks: 8,
    chapters: ["Aldehydes, Ketones and Carboxylic Acids"],
  },
  { name: "Amines", marks: 6, chapters: ["Amines"] },
  { name: "Biomolecules", marks: 7, chapters: ["Biomolecules"] },
];

export const chemistryStartHere: SourceLink[] = [
  {
    kind: "Syllabus",
    title: "Chemistry 042 syllabus, 2026–27",
    description:
      "The full Class 12 syllabus. Ten units, their marks and the 30-mark practical assessment.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Chemistry_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "PDF",
    status: "Official",
  },
  {
    kind: "Video",
    title: "One-shot revision with NCERT Wallah",
    description:
      "The whole course in one revision video. Watch it after your first pass, not before chapter 1.",
    href: "https://www.youtube.com/watch?v=o4W6Y9VbYCk",
    source: "YouTube · NCERT Wallah",
    meta: "27 February 2026",
    status: "Verified",
  },
  {
    kind: "Notes",
    title: "Handwritten notes for all 10 units",
    description:
      "Chapter-wise notes with reaction schemes and labelled diagrams. Use them for the second and third revision passes.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-handwritten-notes-class-12-chemistry",
    source: "Collegedunia",
    meta: "10 units",
    status: "Available",
  },
];

export const chemistryLearnLinks: SourceLink[] = [
  {
    kind: "Playlist",
    title: "Complete revision course",
    description:
      "Every unit from the first concept to the last reaction. Ten one-shots in one playlist.",
    href:
      "https://www.youtube.com/playlist?list=PL2xF3HCNxGM-CPwmiTmk8ys07WM2Na898",
    source: "YouTube · NCERT Wallah",
    meta: "10 videos · January to February 2026",
  },
  {
    kind: "Articles",
    title: "Chapter notes for a second read",
    description:
      "Short explanations of every unit for the days when the NCERT textbook feels heavy.",
    href: "https://collegedunia.com/exams/cbse-class-xii/chemistry",
    source: "Collegedunia",
    meta: "10 units",
  },
];

export const chemistryNotesLinks: SourceLink[] = [
  {
    kind: "Notes",
    title: "Handwritten notes, all 10 units",
    description:
      "Neat, chapter-wise notes with reaction schemes, mechanisms and graphs. Updated for 2026–27.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-handwritten-notes-class-12-chemistry",
    source: "Collegedunia",
    meta: "PDF · 10 units",
    status: "Available",
  },
  {
    kind: "Revision sheet",
    title: "Every reaction and formula on one page",
    description:
      "Short unit sheets for names, formulas and mechanisms. Print them for the last week and the night before.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-formula-sheet-class-12-chemistry",
    source: "Collegedunia",
    meta: "Web page · 10 units",
    status: "Available",
  },
  {
    kind: "Book",
    title: "NCERT Chemistry, Part 1",
    description:
      "The official textbook for solutions, electrochemistry, kinetics and the block elements.",
    href: "https://ncert.nic.in/textbook/pdf/lech1ps.pdf",
    source: "NCERT",
    meta: "PDF · Part 1",
    status: "Official",
  },
  {
    kind: "Book",
    title: "NCERT Chemistry, Part 2",
    description:
      "The official textbook for organic chemistry and biomolecules. Every board question starts from these exercises.",
    href: "https://ncert.nic.in/textbook/pdf/lech2ps.pdf",
    source: "NCERT",
    meta: "PDF · Part 2",
    status: "Official",
  },
  {
    kind: "Solutions",
    title: "NCERT solutions, unit by unit",
    description:
      "Worked answers to every NCERT exercise, in the same order as the textbook.",
    href:
      "https://www.learncbse.in/ncert-solutions-class-12-chemistry/",
    source: "LearnCBSE",
    meta: "10 units",
    status: "Available",
  },
];

export const chemistryPapers: PaperLink[] = [
  {
    label: "2026",
    title: "Board paper, 2026",
    description:
      "The latest Class 12 Chemistry paper, with the official marking scheme for every question.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Chemistry.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Chemistry.zip",
    status: "Verified",
  },
  {
    label: "2025",
    title: "Board paper, 2025",
    description:
      "The full paper and the marking scheme. Start with this one if you want the current pattern.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2025/XII/CHEMISTRY.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/XII/Chemistry.zip",
    status: "Verified",
  },
  {
    label: "2024",
    title: "Board paper, 2024",
    description:
      "A standard 70-mark paper with the official scheme. Good for a timed attempt.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2024/XII/CHEMISTRY.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/XII/Chemistry.zip",
    status: "Verified",
  },
  {
    label: "2023",
    title: "Board paper, 2023",
    description:
      "Check every question against the 2026–27 unit list. Some older topics are no longer in the syllabus.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2023/XII/CHEMISTRY.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/XII/Chemistry.zip",
    status: "Verified",
  },
  {
    label: "2022",
    title: "Board paper, 2022",
    description:
      "The split year: Term 1 was MCQ and Term 2 was subjective. Both terms and all sets are in the paper file.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2022/XII/Chemistry.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2022/XII/Chemistry.zip",
    status: "Verified",
    note: "Term 1 and Term 2. Do not treat it as one 70-mark paper.",
  },
];

export const chemistryPracticePapers: PaperLink[] = [
  {
    label: "2027",
    title: "Sample paper, 2026–27",
    description:
      "The official CBSE sample paper for this session, with the marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Chemistry-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Chemistry-MS.pdf",
    status: "Official",
    note: "70 marks. 3 hours.",
  },
  {
    label: "2026",
    title: "Sample paper, 2025–26",
    description:
      "Last session's official sample paper, with the marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/Chemistry-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/Chemistry-MS.pdf",
    status: "Official",
  },
  {
    label: "2025",
    title: "Sample paper, 2024–25",
    description:
      "Two sessions old, but still official. Use it for extra timed practice.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/Chemistry-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/Chemistry-MS.pdf",
    status: "Official",
  },
  {
    label: "Set 1",
    title: "Additional practice questions, 2023–24",
    description:
      "Official extra questions based on the complete syllabus, with a marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Chemistry-PQ.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Chemistry-PQMS.pdf",
    status: "Official",
  },
  {
    label: "Set 2",
    title: "Additional practice questions, Set 2",
    description:
      "A second official set for extra timed practice, with answers.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Chemistry-PQ2.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Chemistry-PQMS2.pdf",
    status: "Official",
  },
];

export const chemistryPracticeLinks: SourceLink[] = [
  {
    kind: "Playlist",
    title: "Chapter-wise previous year questions",
    description:
      "Unit-wise PYQs from recent board papers. Use them after you finish a unit's one-shot.",
    href:
      "https://www.youtube.com/playlist?list=PL2xF3HCNxGM9QpWKNxatXXsccxLEdoVEj",
    source: "YouTube · NCERT Wallah",
    meta: "10 videos",
  },
];

export const chemistryExamLinks: SourceLink[] = [
  {
    kind: "Questions",
    title: "Important questions with worked answers, 2026–27",
    description:
      "Unit-wise questions with step-by-step solutions. Use it after one full revision.",
    href:
      "https://www.educart.co/cbse/cbse-class-12-chemistry-important-questions",
    source: "Educart",
    meta: "10 units",
    status: "Available",
  },
  {
    kind: "Questions",
    title: "Chapter-wise important questions",
    description:
      "A second set of repeated questions, with answers, when the first set runs out.",
    href:
      "https://www.learncbse.in/important-questions-for-class-12-chemistry/",
    source: "LearnCBSE",
    meta: "10 units",
    status: "Available",
  },
  {
    kind: "Revision",
    title: "Reaction sheets for the last week",
    description:
      "One short sheet per unit. Named reactions, mechanisms and formulas you keep forgetting.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-formula-sheet-class-12-chemistry",
    source: "Collegedunia",
    meta: "10 units",
    status: "Available",
  },
];

export const chemistryUpdates: PaperLink[] = [
  {
    label: "2026",
    title: "2026 board paper and answer key",
    description:
      "The paper from the last board exam, with the official marking scheme.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Chemistry.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Chemistry.zip",
    status: "Verified",
  },
  {
    label: "SQP",
    title: "Sample paper for 2026–27",
    description:
      "The official sample paper and marking scheme for this session.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Chemistry-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Chemistry-MS.pdf",
    status: "Official",
  },
];

export const chemistryDateSheet = {
  kind: "Date sheet",
  title: "CBSE Class 12 date sheet, 2027",
  description:
    "Chemistry 043 is on Saturday, 27 February 2027, 10:30 AM to 1:30 PM.",
  href:
    "https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf",
  source: "CBSE",
  meta: "Released 6 November 2026",
  status: "Official" as const,
};

export const physics = {
  name: "Physics",
  code: "042",
  board: "CBSE",
  classLabel: "Class 12",
  session: "2026–27",
  examDate: "16 February 2027",
  examDay: "Tuesday",
  examTime: "10:30 AM to 1:30 PM",
  checked: "5 December 2026",
  cover: "/subjects/class-12-physics.jpg",
  description:
    "Electrostatics, currents, optics and modern physics. 14 chapters, 70 marks theory and 30 marks practical.",
  intro:
    "One page for the whole course. Check the syllabus, watch the one-shot, then work through 5 years of papers with the official marking scheme.",
  oneShot: {
    youtubeId: "GtN6qRR78A8",
    title: "Class 12 Physics Complete One Shot Revision | Full Board Exam Prep 2026",
    channel: "NCERT Wallah",
    uploaded: "12 February 2026",
    href: "https://www.youtube.com/watch?v=GtN6qRR78A8",
  },
};

export const physicsUnits = [
  {
    name: "Electrostatics and Current Electricity",
    marks: 16,
    chapters: [
      "Electric Charges and Fields",
      "Electrostatic Potential and Capacitance",
      "Current Electricity",
    ],
  },
  {
    name: "Magnetic Effects, Induction and AC",
    marks: 17,
    chapters: [
      "Moving Charges and Magnetism",
      "Magnetism and Matter",
      "Electromagnetic Induction",
      "Alternating Current",
    ],
  },
  {
    name: "Electromagnetic Waves and Optics",
    marks: 18,
    chapters: [
      "Electromagnetic Waves",
      "Ray Optics and Optical Instruments",
      "Wave Optics",
    ],
  },
  {
    name: "Dual Nature, Atoms and Nuclei",
    marks: 12,
    chapters: ["Dual Nature of Radiation and Matter", "Atoms", "Nuclei"],
  },
  {
    name: "Electronic Devices",
    marks: 7,
    chapters: ["Semiconductor Electronics: Materials, Devices and Simple Circuits"],
  },
];

export const physicsStartHere: SourceLink[] = [
  {
    kind: "Syllabus",
    title: "Physics 042 syllabus, 2026–27",
    description:
      "The full Class 12 syllabus. Nine units, 14 chapters and the 30-mark practical assessment.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Physics_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "PDF",
    status: "Official",
  },
  {
    kind: "Video",
    title: "One-shot revision with NCERT Wallah",
    description:
      "The whole course in one revision video. Watch it after your first pass, not before chapter 1.",
    href: "https://www.youtube.com/watch?v=GtN6qRR78A8",
    source: "YouTube · NCERT Wallah",
    meta: "12 February 2026",
    status: "Verified",
  },
  {
    kind: "Notes",
    title: "Handwritten notes for all 14 chapters",
    description:
      "Chapter-wise notes with derivations, diagrams and formula boxes. Use them for the second and third revision passes.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-handwritten-notes-class-12-physics",
    source: "Collegedunia",
    meta: "14 chapters",
    status: "Available",
  },
];

export const physicsLearnLinks: SourceLink[] = [
  {
    kind: "Playlist",
    title: "Complete video course",
    description:
      "Every chapter from the first derivation to the last numerical. Thirteen one-shots in one playlist.",
    href:
      "https://www.youtube.com/playlist?list=PL2xF3HCNxGM8JscWKWvoxY4EGf8C5ur_4",
    source: "YouTube · NCERT Wallah",
    meta: "13 videos · December 2025 to February 2026",
  },
  {
    kind: "Articles",
    title: "Chapter notes for a second read",
    description:
      "Short explanations of every chapter for the days when the NCERT textbook feels heavy.",
    href: "https://collegedunia.com/exams/cbse-class-xii/physics",
    source: "Collegedunia",
    meta: "14 chapters",
  },
];

export const physicsNotesLinks: SourceLink[] = [
  {
    kind: "Notes",
    title: "Handwritten notes, all 14 chapters",
    description:
      "Neat, chapter-wise notes with derivations, circuit diagrams and formula boxes. Updated for 2026–27.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-handwritten-notes-class-12-physics",
    source: "Collegedunia",
    meta: "PDF · 14 chapters",
    status: "Available",
  },
  {
    kind: "Formula sheet",
    title: "Every formula on one page",
    description:
      "Chapter-wise formulas, derivations and constants. Print it for the last week and the night before.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-formula-sheet-class-12-physics",
    source: "Collegedunia",
    meta: "Web page · 14 chapters",
    status: "Available",
  },
  {
    kind: "Book",
    title: "NCERT Physics, Part 1",
    description:
      "The official textbook for electrostatics, currents and magnetism. Read the chapter before you open any notes.",
    href: "https://ncert.nic.in/textbook/pdf/leph1ps.pdf",
    source: "NCERT",
    meta: "PDF · Part 1",
    status: "Official",
  },
  {
    kind: "Book",
    title: "NCERT Physics, Part 2",
    description:
      "The official textbook for optics and modern physics. Every board question starts from these exercises.",
    href: "https://ncert.nic.in/textbook/pdf/leph2ps.pdf",
    source: "NCERT",
    meta: "PDF · Part 2",
    status: "Official",
  },
  {
    kind: "Solutions",
    title: "NCERT solutions, chapter by chapter",
    description:
      "Worked answers to every NCERT exercise, in the same chapter order as the textbook.",
    href: "https://www.learncbse.in/ncert-solutions-class-12-physics/",
    source: "LearnCBSE",
    meta: "14 chapters",
    status: "Available",
  },
];

export const physicsPapers: PaperLink[] = [
  {
    label: "2026",
    title: "Board paper, 2026",
    description:
      "The latest Class 12 Physics paper, with the official marking scheme for every question.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Physics.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Physics.zip",
    status: "Verified",
  },
  {
    label: "2025",
    title: "Board paper, 2025",
    description:
      "The full paper and the marking scheme. Start with this one if you want the current pattern.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2025/XII/PHYSICS.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/XII/Physics.zip",
    status: "Verified",
  },
  {
    label: "2024",
    title: "Board paper, 2024",
    description:
      "A standard 70-mark paper with the official scheme. Good for a timed attempt.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2024/XII/PHYSICS.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/XII/Physics.zip",
    status: "Verified",
  },
  {
    label: "2023",
    title: "Board paper, 2023",
    description:
      "Check every question against the 2026–27 chapter list. Some older topics are no longer in the syllabus.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2023/XII/PHYSICS.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/XII/Physics.zip",
    status: "Verified",
  },
  {
    label: "2022",
    title: "Board paper, 2022",
    description:
      "The split year: Term 1 was MCQ and Term 2 was subjective. Both terms and all sets are in the paper file.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2022/XII/Physics.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2022/XII/Physics.zip",
    status: "Verified",
    note: "Term 1 and Term 2. Do not treat it as one 70-mark paper.",
  },
];

export const physicsPracticePapers: PaperLink[] = [
  {
    label: "2027",
    title: "Sample paper, 2026–27",
    description:
      "The official CBSE sample paper for this session, with the marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Physics-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Physics-MS.pdf",
    status: "Official",
    note: "70 marks. 3 hours.",
  },
  {
    label: "2026",
    title: "Sample paper, 2025–26",
    description:
      "Last session's official sample paper, with the marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/Physics-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/Physics-MS.pdf",
    status: "Official",
  },
  {
    label: "2025",
    title: "Sample paper, 2024–25",
    description:
      "Two sessions old, but still official. Use it for extra timed practice.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/Physics-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/Physics-MS.pdf",
    status: "Official",
  },
  {
    label: "Set 1",
    title: "Additional practice questions, 2023–24",
    description:
      "Official extra questions based on the complete syllabus, with a marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Physics-PQ.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Physics-PQMS.pdf",
    status: "Official",
  },
  {
    label: "Set 2",
    title: "Additional practice questions, Set 2",
    description:
      "A second official set for extra timed practice, with answers.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Physics-PQ2.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2023_24/Physics-PQMS2.pdf",
    status: "Official",
  },
];

export const physicsPracticeLinks: SourceLink[] = [
  {
    kind: "Playlist",
    title: "Chapter-wise previous year questions",
    description:
      "Chapter-wise PYQs from recent board papers. Use them after you finish a chapter's one-shot.",
    href:
      "https://www.youtube.com/playlist?list=PL2xF3HCNxGM_cnO4o7x-aRPzcC8Rx60P9",
    source: "YouTube · NCERT Wallah",
    meta: "9 videos",
  },
];

export const physicsExamLinks: SourceLink[] = [
  {
    kind: "Questions",
    title: "Important questions with worked answers, 2026–27",
    description:
      "Chapter-wise questions with step-by-step solutions. Use it after one full revision.",
    href:
      "https://www.educart.co/cbse/cbse-class-12-physics-important-questions",
    source: "Educart",
    meta: "14 chapters",
    status: "Available",
  },
  {
    kind: "Questions",
    title: "Chapter-wise important questions",
    description:
      "A second set of repeated questions, with answers, when the first set runs out.",
    href:
      "https://www.learncbse.in/important-questions-for-class-12-physics/",
    source: "LearnCBSE",
    meta: "14 chapters",
    status: "Available",
  },
  {
    kind: "Revision",
    title: "Formula sheet for the last week",
    description:
      "Every formula and derivation on one page. Keep it next to your rough notebook.",
    href:
      "https://collegedunia.com/articles/e-1731-ncert-formula-sheet-class-12-physics",
    source: "Collegedunia",
    meta: "14 chapters",
    status: "Available",
  },
];

export const physicsUpdates: PaperLink[] = [
  {
    label: "2026",
    title: "2026 board paper and answer key",
    description:
      "The paper from the last board exam, with the official marking scheme.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Physics.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Physics.zip",
    status: "Verified",
  },
  {
    label: "SQP",
    title: "Sample paper for 2026–27",
    description:
      "The official sample paper and marking scheme for this session.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Physics-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/Physics-MS.pdf",
    status: "Official",
  },
];

export const physicsDateSheet = {
  kind: "Date sheet",
  title: "CBSE Class 12 date sheet, 2027",
  description:
    "Physics 042 is on Tuesday, 16 February 2027, 10:30 AM to 1:30 PM.",
  href:
    "https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf",
  source: "CBSE",
  meta: "Released 6 November 2026",
  status: "Official" as const,
};

export const fineArts = {
  name: "Fine Arts",
  code: "049–052",
  board: "CBSE",
  classLabel: "Class 12",
  session: "2026–27",
  examDate: "24 February 2027",
  examDay: "Wednesday",
  examTime: "10:30 AM to 12:30 PM",
  checked: "5 December 2026",
  cover: "/subjects/class-12-fine-arts.jpg",
  description:
    "History of Indian art for the 30-mark theory paper, and studio work for the 70-mark practical. Painting, graphics, sculpture and applied art.",
  intro:
    "One page for the whole course. Read the syllabus, watch the full-syllabus revision, then work through the one official theory paper that CBSE published with its marking scheme.",
  oneShot: {
    youtubeId: "RoNnl4ZNHcw",
    title:
      "CBSE Class 12 Fine Arts COMPLETE One Shot 2025–26 | Full Syllabus",
    channel: "Priyanka Sharma Art Studio",
    uploaded: "24 February 2026",
    href: "https://www.youtube.com/watch?v=RoNnl4ZNHcw",
  },
};

export const fineArtsUnits = [
  {
    name: "History of Indian Art",
    chapters: [
      "Rajasthani School",
      "Pahari School",
      "Mughal School",
      "Deccan School",
      "Bengal School",
      "Modern trends",
    ],
  },
];

export const fineArtsStartHere: SourceLink[] = [
  {
    kind: "Syllabus",
    title: "Fine Arts 049–052 syllabus, 2026–27",
    description:
      "The official syllabus for all four specialisations. Theory is 30 marks; the practical and portfolio carry 70.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Fine_Arts_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "PDF · 34 pages",
    status: "Official",
  },
  {
    kind: "Video",
    title: "The full theory syllabus in one revision",
    description:
      "Every school of painting and the modern trends, in one sitting. Watch it after you have read the syllabus once.",
    href: "https://www.youtube.com/watch?v=RoNnl4ZNHcw",
    source: "YouTube · Priyanka Sharma Art Studio",
    meta: "3 hr 2 min · 24 February 2026",
    status: "Verified",
  },
  {
    kind: "Paper",
    title: "2026 theory paper with the official scheme",
    description:
      "The latest Fine Arts paper CBSE published. Use it for a timed attempt only after the first revision.",
    href:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Painting.zip",
    source: "CBSE",
    meta: "ZIP · paper and scheme",
    status: "Verified",
  },
];

export const fineArtsLearnLinks: SourceLink[] = [
  {
    kind: "Playlist",
    title: "Full-syllabus revision in one video",
    description:
      "CBSE does not publish a chapter-wise video course for Fine Arts. This one-shot covers the whole theory syllabus; the syllabus PDF is the chapter list.",
    href: "https://www.youtube.com/watch?v=RoNnl4ZNHcw",
    source: "YouTube · Priyanka Sharma Art Studio",
    meta: "3 hr 2 min · February 2026",
  },
];

export const fineArtsNotesLinks: SourceLink[] = [
  {
    kind: "Syllabus",
    title: "The syllabus is the textbook",
    description:
      "The names, periods and works are listed here first. Learn one painting and one sculpture for each school.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Fine_Arts_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "PDF · theory and practical",
    status: "Official",
  },
  {
    kind: "Marking scheme",
    title: "How the 30-mark theory paper is marked",
    description:
      "The 2026 scheme shows what a full answer needs: identification, description and a reasoned judgement.",
    href:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Painting.zip",
    source: "CBSE",
    meta: "ZIP · 2026",
    status: "Official",
  },
];

export const fineArtsPapers: PaperLink[] = [
  {
    label: "2026",
    title: "Theory paper, 2026",
    description:
      "The most recent Fine Arts paper with the official marking scheme. One hour is enough for the 30-mark theory paper.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Painting.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Painting.zip",
    status: "Verified",
    note: "Theory only. The practical is assessed in school.",
  },
];

export const fineArtsPracticePapers: PaperLink[] = [];

export const fineArtsPracticeLinks: SourceLink[] = [];

export const fineArtsExamLinks: SourceLink[] = [
  {
    kind: "Marking scheme",
    title: "Answer like the scheme, not like a summary",
    description:
      "The scheme rewards the school, the artist, the title, and one clear reason. Write those four before the description.",
    href:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Painting.zip",
    source: "CBSE",
    meta: "2026",
    status: "Official",
  },
  {
    kind: "Practical",
    title: "Practical and portfolio requirements",
    description:
      "The syllabus states the 70-mark practical: composition, portfolio and project work. Check it with your school before the last week.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Fine_Arts_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "See the practical section",
    status: "Official",
  },
];

export const fineArtsUpdates: PaperLink[] = [
  {
    label: "2026",
    title: "2026 theory paper and answer key",
    description:
      "The paper from the last board exam, with the official marking scheme.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Painting.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Painting.zip",
    status: "Verified",
  },
];

export const fineArtsDateSheet = {
  kind: "Date sheet",
  title: "CBSE Class 12 date sheet, 2027",
  description:
    "Fine Arts theory (049–052) is on Wednesday, 24 February 2027, 10:30 AM to 12:30 PM. The practical is assessed in school.",
  href:
    "https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf",
  source: "CBSE",
  meta: "Released 6 November 2026",
  status: "Official" as const,
};

export const computerScience = {
  name: "Computer Science",
  code: "083",
  board: "CBSE",
  classLabel: "Class 12",
  session: "2026–27",
  examDate: "31 March 2027",
  examDay: "Wednesday",
  examTime: "10:30 AM to 1:30 PM",
  checked: "5 December 2026",
  cover: "/subjects/class-12-computer-science.jpg",
  description:
    "Python, file handling, stacks, computer networks and MySQL. Three units, 70 marks theory and 30 marks practical.",
  intro:
    "One page for the whole course. Check the syllabus, watch the full revision, then work through every board paper CBSE published with its marking scheme.",
  oneShot: {
    youtubeId: "P4_wrP6-Tho",
    title: "Class 12 CS 083 Boards 2026 Complete Marathon Score Booster",
    channel: "Barkha Mam - App Tech Guru",
    uploaded: "16 March 2026",
    href: "https://www.youtube.com/watch?v=P4_wrP6-Tho",
  },
};

export const computerScienceUnits = [
  {
    name: "Computational Thinking and Programming – 2",
    marks: 40,
    chapters: [
      "Python revision",
      "Functions and scope",
      "Exception handling",
      "File handling: text, binary, CSV",
      "Stack",
    ],
  },
  {
    name: "Computer Networks",
    marks: 10,
    chapters: [
      "Topologies and devices",
      "Protocols and web services",
      "Network security",
    ],
  },
  {
    name: "Database Management",
    marks: 20,
    chapters: ["DBMS and keys", "SQL queries", "Aggregate functions and joins"],
  },
];

export const computerScienceStartHere: SourceLink[] = [
  {
    kind: "Syllabus",
    title: "Computer Science 083 syllabus, 2026–27",
    description:
      "Three units, 70 marks theory and the 30-mark practical list. Read the practical list before you plan the last month.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Computer_Science_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "PDF",
    status: "Official",
  },
  {
    kind: "Video",
    title: "The whole syllabus in one marathon",
    description:
      "Python, files, stacks, networks and MySQL in one revision. Watch it after your first pass through the units.",
    href: "https://www.youtube.com/watch?v=P4_wrP6-Tho",
    source: "YouTube · Barkha Mam",
    meta: "3 hr 16 min · 16 March 2026",
    status: "Verified",
  },
  {
    kind: "Paper",
    title: "2026 board paper with the official scheme",
    description:
      "The latest paper CBSE published, paired with the marking scheme. Do it in three hours, then mark every code answer.",
    href:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Computer_Science.zip",
    source: "CBSE",
    meta: "ZIP · paper and scheme",
    status: "Verified",
  },
];

export const computerScienceLearnLinks: SourceLink[] = [
  {
    kind: "Playlist",
    title: "Complete course, episode by episode",
    description:
      "Seventeen episodes from the paper pattern to MySQL. Use it for the first pass, one episode per sitting.",
    href: "https://www.youtube.com/playlist?list=PLSjj11_nwh2Y",
    source: "YouTube · Quick Learning",
    meta: "17 videos · October 2026",
  },
  {
    kind: "Playlist",
    title: "Full-syllabus marathon",
    description:
      "A second, longer pass for revision week. It covers the same three units without the chapter breaks.",
    href: "https://www.youtube.com/watch?v=P4_wrP6-Tho",
    source: "YouTube · Barkha Mam",
    meta: "3 hr 16 min · March 2026",
  },
];

export const computerScienceNotesLinks: SourceLink[] = [
  {
    kind: "Syllabus",
    title: "The unit list and the practical list",
    description:
      "Every topic CBSE can ask from, in the board's own words. Tick each line once you can write the code without help.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Computer_Science_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "PDF · theory and practical",
    status: "Official",
  },
  {
    kind: "Sample paper",
    title: "Sample paper, 2026–27",
    description:
      "The best question bank for this subject: every section, the marks and the official scheme in one file.",
    href:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/ComputerScience-SQP.pdf",
    source: "CBSE",
    meta: "PDF · with scheme",
    status: "Official",
  },
  {
    kind: "Marking scheme",
    title: "How code answers are marked",
    description:
      "The 2026 scheme shows where syntax marks stop and logic marks begin. Read it before your first timed paper.",
    href:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Computer_Science.zip",
    source: "CBSE",
    meta: "ZIP · 2026",
    status: "Official",
  },
];

export const computerSciencePapers: PaperLink[] = [
  {
    label: "2026",
    title: "Board paper, 2026",
    description:
      "The latest paper with the official marking scheme. Attempt it only after one full revision.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Computer_Science.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Computer_Science.zip",
    status: "Verified",
  },
  {
    label: "2024",
    title: "Board paper, 2024",
    description:
      "A standard 70-mark paper with the scheme. Good for a timed attempt once you finish MySQL.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2024/XII/COMPUTER_SCIENCE.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/XII/Computer_Science.zip",
    status: "Verified",
  },
  {
    label: "2022",
    title: "Board paper, 2022",
    description:
      "The split year: Term 1 was MCQ and Term 2 was descriptive. Both terms are in the paper file.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2022/XII/Computer_Science.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2022/XII/Computer_Science.zip",
    status: "Verified",
    note: "Term 1 and Term 2. Do not treat it as one 70-mark paper.",
  },
];

export const computerSciencePracticePapers: PaperLink[] = [
  {
    label: "2027",
    title: "Sample paper, 2026–27",
    description:
      "The official sample paper for this session, with the marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/ComputerScience-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/ComputerScience-MS.pdf",
    status: "Official",
    note: "70 marks. 3 hours.",
  },
  {
    label: "2026",
    title: "Sample paper, 2025–26",
    description: "Last session's official sample paper, with the marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/ComputerScience-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/ComputerScience-MS.pdf",
    status: "Official",
  },
  {
    label: "2025",
    title: "Sample paper, 2024–25",
    description:
      "Two sessions old, still official. Use it for extra timed practice.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/ComputerScience-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/ComputerScience-MS.pdf",
    status: "Official",
  },
];

export const computerSciencePracticeLinks: SourceLink[] = [];

export const computerScienceExamLinks: SourceLink[] = [
  {
    kind: "Marking scheme",
    title: "Mark a code answer the way CBSE does",
    description:
      "Logic, syntax and output each carry marks. The scheme shows how a half-correct function still scores.",
    href:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Computer_Science.zip",
    source: "CBSE",
    meta: "2026",
    status: "Official",
  },
  {
    kind: "Practical",
    title: "The 30-mark practical list",
    description:
      "Python programs, SQL queries and the viva. Check the list with your teacher before the last week.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Computer_Science_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "See the practical section",
    status: "Official",
  },
];

export const computerScienceUpdates: PaperLink[] = [
  {
    label: "2026",
    title: "2026 board paper and answer key",
    description:
      "The paper from the last board exam, with the official marking scheme.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/Computer_Science.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/Computer_Science.zip",
    status: "Verified",
  },
  {
    label: "SQP",
    title: "Sample paper for 2026–27",
    description:
      "The official sample paper and marking scheme for this session.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/ComputerScience-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/ComputerScience-MS.pdf",
    status: "Official",
  },
];

export const computerScienceDateSheet = {
  kind: "Date sheet",
  title: "CBSE Class 12 date sheet, 2027",
  description:
    "Computer Science 083 is on Wednesday, 31 March 2027, 10:30 AM to 1:30 PM.",
  href:
    "https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf",
  source: "CBSE",
  meta: "Released 6 November 2026",
  status: "Official" as const,
};

export const english = {
  name: "English Core",
  code: "301",
  board: "CBSE",
  classLabel: "Class 12",
  session: "2026–27",
  examDate: "5 March 2027",
  examDay: "Friday",
  examTime: "10:30 AM to 1:30 PM",
  checked: "5 December 2026",
  cover: "/subjects/class-12-english.jpg",
  description:
    "Reading, writing and literature. Three sections, 80 marks theory and 20 marks internal. Flamingo and Vistas.",
  intro:
    "One page for the whole course. Read the syllabus, watch the full revision, then work through every board paper CBSE published with its marking scheme.",
  oneShot: {
    youtubeId: "pA2Vv0tcP7k",
    title: "Complete Class 12 English in One Shot | Flamingo + Vistas",
    channel: "Nerdy Side",
    uploaded: "11 March 2026",
    href: "https://www.youtube.com/watch?v=pA2Vv0tcP7k",
  },
};

export const englishUnits = [
  {
    name: "Section A: Reading",
    marks: 22,
    chapters: ["Unseen passages", "Note-making and summarising"],
  },
  {
    name: "Section B: Writing",
    marks: 18,
    chapters: ["Notice and invitation", "Letters", "Article and report"],
  },
  {
    name: "Section C: Literature",
    marks: 40,
    chapters: ["Flamingo: prose and poetry", "Vistas: supplementary"],
  },
];

export const englishStartHere: SourceLink[] = [
  {
    kind: "Syllabus",
    title: "English Core 301 syllabus, 2026–27",
    description:
      "The three sections, the text list and the 20-mark internal assessment. Read it before you buy any guide.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/English_core_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "PDF",
    status: "Official",
  },
  {
    kind: "Video",
    title: "Flamingo and Vistas in one revision",
    description:
      "The whole literature section in one sitting, plus the writing formats. Watch it after you have read the chapters once.",
    href: "https://www.youtube.com/watch?v=pA2Vv0tcP7k",
    source: "YouTube · Nerdy Side",
    meta: "2 hr 23 min · 11 March 2026",
    status: "Verified",
  },
  {
    kind: "Paper",
    title: "2026 board paper with the official scheme",
    description:
      "The latest paper CBSE published, paired with the marking scheme. Do it in three hours and mark the writing section strictly.",
    href:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/English_Core.zip",
    source: "CBSE",
    meta: "ZIP · paper and scheme",
    status: "Verified",
  },
];

export const englishLearnLinks: SourceLink[] = [
  {
    kind: "Playlist",
    title: "Flamingo and Vistas, chapter by chapter",
    description:
      "Nineteen chapter videos with notes, from The Last Lesson to the Vistas stories. Use one video per chapter on the first pass.",
    href: "https://www.youtube.com/playlist?list=PLR76vHGpX2KZjISy6B9xZ3URF5irwHxyu",
    source: "YouTube · Sunil Panda",
    meta: "19 videos · December 2025",
  },
  {
    kind: "Revision",
    title: "The whole paper in one revision",
    description:
      "A second, faster pass for revision week. It covers Flamingo, Vistas and the writing formats together.",
    href: "https://www.youtube.com/watch?v=pA2Vv0tcP7k",
    source: "YouTube · Nerdy Side",
    meta: "2 hr 23 min · March 2026",
  },
];

export const englishNotesLinks: SourceLink[] = [
  {
    kind: "Book",
    title: "Flamingo, the official textbook",
    description:
      "Prose and poetry. Read the chapter first; the board answers come from these lines, not from a guide.",
    href: "https://ncert.nic.in/textbook/pdf/lefl1ps.pdf",
    source: "NCERT",
    meta: "PDF · Flamingo",
    status: "Official",
  },
  {
    kind: "Book",
    title: "Vistas, the supplementary reader",
    description:
      "The six supplementary chapters. Shorter than Flamingo, and easy marks if you know the endings.",
    href: "https://ncert.nic.in/textbook/pdf/levt1ps.pdf",
    source: "NCERT",
    meta: "PDF · Vistas",
    status: "Official",
  },
  {
    kind: "Syllabus",
    title: "The text list and the writing formats",
    description:
      "The syllabus names every text and the formats the writing section can ask for. Use it as your checklist.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/English_core_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "PDF",
    status: "Official",
  },
];

export const englishPapers: PaperLink[] = [
  {
    label: "2026",
    title: "Board paper, 2026",
    description:
      "The latest paper with the official marking scheme. Attempt it only after one full revision.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/English_Core.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/English_Core.zip",
    status: "Verified",
  },
  {
    label: "2023",
    title: "Board paper, 2023",
    description:
      "A standard 80-mark paper with the scheme. Good for a second timed attempt.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2023/XII/ENGLISH_CORE.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/XII/English_Core.zip",
    status: "Verified",
  },
];

export const englishPracticePapers: PaperLink[] = [
  {
    label: "2027",
    title: "Sample paper, 2026–27",
    description:
      "The official sample paper for this session, with the marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/EnglishCore-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/EnglishCore-MS.pdf",
    status: "Official",
    note: "80 marks. 3 hours.",
  },
  {
    label: "2026",
    title: "Sample paper, 2025–26",
    description: "Last session's official sample paper, with the marking scheme.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/EnglishCore-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2025_26/EnglishCore-MS.pdf",
    status: "Official",
  },
  {
    label: "2025",
    title: "Sample paper, 2024–25",
    description:
      "Two sessions old, still official. Use it for extra timed practice.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/EnglishCore-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2024_25/EnglishCore-MS.pdf",
    status: "Official",
  },
];

export const englishPracticeLinks: SourceLink[] = [];

export const englishExamLinks: SourceLink[] = [
  {
    kind: "Marking scheme",
    title: "Mark the writing section like an examiner",
    description:
      "Format, content and expression carry separate marks. The scheme shows where a long answer loses marks.",
    href:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/English_Core.zip",
    source: "CBSE",
    meta: "2026",
    status: "Official",
  },
  {
    kind: "Syllabus",
    title: "The text list, in the board's words",
    description:
      "Every chapter and poem that can appear, plus the internal assessment. Tick each one after you can summarise it.",
    href:
      "https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/English_core_SecP2_2026-27.pdf",
    source: "CBSE",
    meta: "PDF",
    status: "Official",
  },
];

export const englishUpdates: PaperLink[] = [
  {
    label: "2026",
    title: "2026 board paper and answer key",
    description:
      "The paper from the last board exam, with the official marking scheme.",
    paperHref:
      "https://www.cbse.gov.in/cbsenew/question-paper/2026/XII/English_Core.zip",
    schemeHref:
      "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/XII/English_Core.zip",
    status: "Verified",
  },
  {
    label: "SQP",
    title: "Sample paper for 2026–27",
    description:
      "The official sample paper and marking scheme for this session.",
    paperHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/EnglishCore-SQP.pdf",
    schemeHref:
      "https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/EnglishCore-MS.pdf",
    status: "Official",
  },
];

export const englishDateSheet = {
  kind: "Date sheet",
  title: "CBSE Class 12 date sheet, 2027",
  description:
    "English Core 301 is on Friday, 5 March 2027, 10:30 AM to 1:30 PM.",
  href:
    "https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf",
  source: "CBSE",
  meta: "Released 6 November 2026",
  status: "Official" as const,
};
