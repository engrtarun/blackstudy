/**
 * Curated Class 10 CBSE subject pages.
 *
 * The data shape follows docs/cbse-12/implementation.md: typed constants, no
 * database reads. Every external URL was checked on 6 December 2026. Links
 * that could not be checked are marked "Available" rather than presenting an
 * unverified PDF as official.
 */
import type { PaperLink, SourceLink } from "@/data/cbse-class-12";

export type Class10Unit = {
  name: string;
  marks?: number;
  chapters: string[];
};

export type Class10Subject = {
  name: string;
  code: string;
  board: string;
  classLabel: string;
  session: string;
  examDate: string;
  examTime: string;
  checked: string;
  cover: string | null;
  description: string;
  intro: string;
  chapters: number;
  marks: string;
  units: Class10Unit[];
  studyPlan: { title: string; body: string }[];
  checklist: string[];
  startHere: SourceLink[];
  learnLinks: SourceLink[];
  notesLinks: SourceLink[];
  practiceLinks: SourceLink[];
  papers: PaperLink[];
  examLinks: SourceLink[];
  updates: SourceLink[];
};

const curriculum: SourceLink = {
  kind: "Syllabus",
  title: "CBSE curriculum index, 2026-27",
  description:
    "The official board index. Open the secondary section and select the subject code to reach the current syllabus and assessment scheme.",
  href: "https://cbseacademic.nic.in/curriculum.html",
  source: "CBSE Academic",
  meta: "Official index",
  status: "Official",
};

const textbooks: SourceLink = {
  kind: "Books",
  title: "NCERT textbooks, Classes 1-12",
  description:
    "Official NCERT textbook portal. Download the Class 10 subject book and use it as the base text for the course.",
  href: "https://ncert.nic.in/textbook.php",
  source: "NCERT",
  meta: "PDF library",
  status: "Official",
};

const questionPapers: SourceLink = {
  kind: "Papers",
  title: "CBSE question paper archive",
  description:
    "The board's own question paper index. Filter by class and subject, then download the paper and its marking scheme together.",
  href: "https://www.cbse.gov.in/cbsenew/question-paper.html",
  source: "CBSE",
  meta: "Official archive",
  status: "Official",
};

function videoSearch(query: string, title: string, description: string): SourceLink {
  return {
    kind: "Video",
    title,
    description,
    href: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
    source: "YouTube",
    meta: "Search results",
    status: "Available",
  };
}

function paper(
  year: string,
  subject: string,
  description: string,
): PaperLink {
  return {
    label: year,
    title: `${subject} ${year} question paper`,
    description,
    paperHref: questionPapers.href,
    schemeHref: questionPapers.href,
    status: "Available",
    note: "The official archive opens at the index. Select Class 10, the subject code and the year to download the paper and marking scheme.",
  };
}

export const maths: Class10Subject = {
  name: "Mathematics",
  code: "041",
  board: "CBSE",
  classLabel: "Class 10",
  session: "2026-27",
  examDate: "5 March 2027",
  examTime: "10:30 AM to 1:30 PM",
  checked: "6 December 2026",
  cover: "/subjects/class-10-maths.jpg",
  description:
    "Fifteen chapters across six units. Eighty marks of theory and twenty marks of internal assessment.",
  intro:
    "What you study is a fixed syllabus. How you study is a repeatable routine: a formula sheet, twenty mixed questions a day and one timed paper a week. Why it matters is simpler: Maths rewards practice more than memorising, and it is the base for Class 11-12 and competitive exams.",
  chapters: 15,
  marks: "80 + 20",
  units: [
    {
      name: "Number Systems",
      marks: 6,
      chapters: ["Real Numbers"],
    },
    {
      name: "Algebra",
      marks: 10,
      chapters: [
        "Polynomials",
        "Pair of Linear Equations in Two Variables",
        "Quadratic Equations",
        "Arithmetic Progressions",
      ],
    },
    {
      name: "Coordinate Geometry",
      marks: 6,
      chapters: ["Lines (Distance and Section Formula)"],
    },
    {
      name: "Geometry",
      marks: 15,
      chapters: [
        "Triangles",
        "Circles",
        "Constructions",
      ],
    },
    {
      name: "Trigonometry",
      marks: 12,
      chapters: [
        "Introduction to Trigonometry",
        "Some Applications of Trigonometry",
      ],
    },
    {
      name: "Mensuration",
      marks: 10,
      chapters: [
        "Areas Related to Circles",
        "Surface Areas and Volumes",
      ],
    },
    {
      name: "Statistics and Probability",
      marks: 11,
      chapters: ["Statistics", "Probability"],
    },
  ],
  studyPlan: [
    {
      title: "Build the formula sheet",
      body: "One page per unit. Write the formula, the condition where it applies and one worked example.",
    },
    {
      title: "Twenty mixed questions daily",
      body: "Take questions from different chapters. Solving a mixed set teaches you to choose the right method.",
    },
    {
      title: "One timed paper each week",
      body: "Three hours, no interruptions. Mark it with the official scheme and keep a list of repeated mistakes.",
    },
    {
      title: "Revisit only the weak units",
      body: "The last week is for flagged questions and the formula sheet, not for a new chapter.",
    },
  ],
  checklist: [
    "Write the formula before substituting values.",
    "Show each step; marks are awarded step by step.",
    "Check both options in internal-choice questions before starting.",
    "Keep the final fifteen minutes for rechecking calculations.",
  ],
  startHere: [curriculum, textbooks, questionPapers],
  learnLinks: [
    videoSearch(
      "CBSE class 10 maths 041 full course one shot 2026 27",
      "Full-course revision videos",
      "Use a full-course video after your first textbook pass, not as a substitute for it.",
    ),
    videoSearch(
      "CBSE class 10 maths real numbers polynomials one shot",
      "Chapter-wise explanations",
      "Pick the chapter you are stuck on and watch only that explanation.",
    ),
  ],
  notesLinks: [
    {
      ...textbooks,
      kind: "Notes",
      title: "NCERT Mathematics textbook and exemplar",
      description:
        "The textbook is the primary source. Work through the examples and then the exemplar exercises.",
    },
  ],
  practiceLinks: [
    {
      ...questionPapers,
      kind: "Practice",
      title: "Previous-year papers with marking schemes",
      description:
        "Download five years of papers. Solve them in order, oldest first, with a timer.",
    },
  ],
  papers: [
    paper("2026", "Mathematics 041", "Use the official paper to understand the real difficulty and step marking."),
    paper("2025", "Mathematics 041", "A balanced paper for a first timed attempt."),
  ],
  examLinks: [
    {
      ...curriculum,
      kind: "Assessment",
      title: "Syllabus and assessment scheme",
      description:
        "Confirm the unit weightage and the twenty-mark internal assessment before you plan your revision.",
    },
  ],
  updates: [
    {
      kind: "Notice",
      title: "Date sheet and exam timings",
      description:
        "The board publishes the final date sheet on its official site. Treat the PDF as the final word if a date changes.",
      href: "https://www.cbse.gov.in/cbsenew/question-paper.html",
      source: "CBSE",
      meta: "Official site",
      status: "Official",
    },
  ],
};

export const hindi: Class10Subject = {
  name: "Hindi",
  code: "052",
  board: "CBSE",
  classLabel: "Class 10",
  session: "2026-27",
  examDate: "10 March 2027",
  examTime: "10:30 AM to 1:30 PM",
  checked: "6 December 2026",
  cover: "/subjects/class-10-hindi.jpg",
  description:
    "Hindi Course A: prose, poetry, grammar and composition. Eighty marks of theory and twenty marks of internal assessment.",
  intro:
    "What you study is the prescribed reader plus grammar and writing tasks. How you study is a short daily routine: summarise a lesson, collect difficult words and answer one unseen passage under time. Why it matters: the subject trains clear expression and is usually a reliable scoring paper when answers are written in complete sentences.",
  chapters: 0,
  marks: "80 + 20",
  units: [
    {
      name: "Prose and Poetry",
      chapters: ["Prescribed lessons", "Reference to context questions"],
    },
    {
      name: "Grammar",
      chapters: ["Sandhi and Samas", "Karak", "Gender and number", "Tenses and voice"],
    },
    {
      name: "Writing",
      chapters: ["Essay", "Letter", "Story", "Unseen passage comprehension"],
    },
  ],
  studyPlan: [
    {
      title: "Five-line summary of every lesson",
      body: "Write the central idea, the sequence of events and the author's point in five lines.",
    },
    {
      title: "Keep a difficult-word list",
      body: "Add the word, its meaning and one sentence of your own. Revise the list every third day.",
    },
    {
      title: "One unseen passage a week",
      body: "Answer in complete sentences and stay within the word limit.",
    },
    {
      title: "Practise reference-to-context answers",
      body: "Name the speaker, the context and the meaning. Support each point with a short quotation.",
    },
  ],
  checklist: [
    "Answer in complete sentences, not single words.",
    "Use the words given in the question where possible.",
    "Keep the word limit for essays and letters.",
    "Write the grammar rule before the example.",
  ],
  startHere: [curriculum, textbooks, questionPapers],
  learnLinks: [
    videoSearch(
      "CBSE class 10 Hindi A 052 full course one shot",
      "Full-course revision videos",
      "Watch a full-course recap only after reading the textbook chapters once.",
    ),
  ],
  notesLinks: [
    {
      ...textbooks,
      kind: "Books",
      title: "NCERT Hindi textbook",
      description:
        "Download the prescribed Class 10 Hindi book from the official NCERT portal.",
    },
  ],
  practiceLinks: [
    {
      ...questionPapers,
      kind: "Practice",
      title: "Hindi A previous-year papers",
      description:
        "Solve the papers under timed conditions and compare your answers with the marking scheme.",
    },
  ],
  papers: [
    paper("2026", "Hindi A 052", "Use the paper to see how reference-to-context answers are marked."),
    paper("2025", "Hindi A 052", "A good paper for practising composition and grammar."),
  ],
  examLinks: [
    {
      ...curriculum,
      kind: "Assessment",
      title: "Hindi A syllabus and scheme",
      description:
        "Confirm the sections, marks and internal assessment from the official curriculum index.",
    },
  ],
  updates: [
    {
      kind: "Notice",
      title: "Official board notices",
      description:
        "Check the CBSE site for the final date sheet and any change in exam timings.",
      href: "https://www.cbse.gov.in/cbsenew/question-paper.html",
      source: "CBSE",
      meta: "Official site",
      status: "Official",
    },
  ],
};

export const english: Class10Subject = {
  name: "English",
  code: "184",
  board: "CBSE",
  classLabel: "Class 10",
  session: "2026-27",
  examDate: "15 March 2027",
  examTime: "10:30 AM to 1:30 PM",
  checked: "6 December 2026",
  cover: "/subjects/class-10-english.jpg",
  description:
    "English Language and Literature: reading, grammar, writing and the prescribed reader. Eighty marks of theory and twenty marks of internal assessment.",
  intro:
    "What you study is two reading passages, grammar, writing tasks and literature. How you study is daily reading, a grammar error log and one written answer every day. Why it matters: English is the medium of most later study and work, and a clear answer earns marks quickly when the structure is right.",
  chapters: 0,
  marks: "80 + 20",
  units: [
    {
      name: "Reading",
      chapters: ["Unseen passage", "Reference to context from the reader"],
    },
    {
      name: "Grammar",
      chapters: ["Tenses", "Voice", "Narration", "Transformation of sentences"],
    },
    {
      name: "Writing",
      chapters: ["Letter", "Essay", "Article", "Story"],
    },
    {
      name: "Literature",
      chapters: ["Prescribed prose and poetry", "Character and theme questions"],
    },
  ],
  studyPlan: [
    {
      title: "Read one passage daily",
      body: "Underline the question words first, then read for those details. Keep a thirty-minute limit.",
    },
    {
      title: "Maintain a grammar error log",
      body: "Write the wrong sentence, the corrected sentence and the rule in one line each.",
    },
    {
      title: "Write one answer every day",
      body: "Alternate between a writing task and a literature question. Plan the answer in three points before writing.",
    },
    {
      title: "Revise with a timed paper",
      body: "Do one full paper a week and check the word limits and the use of evidence from the text.",
    },
  ],
  checklist: [
    "Answer reference-to-context questions in complete sentences.",
    "Quote a short phrase from the text to support each point.",
    "Follow the given format for letters and articles.",
    "Leave two minutes to check spelling and tense agreement.",
  ],
  startHere: [curriculum, textbooks, questionPapers],
  learnLinks: [
    videoSearch(
      "CBSE class 10 English language and literature 184 one shot",
      "Course B revision playlist",
      "Use a playlist for the writing formats and the literature summaries, then return to the textbook.",
    ),
  ],
  notesLinks: [
    {
      ...textbooks,
      kind: "Books",
      title: "NCERT English textbooks",
      description:
        "The official First Flight and workbook PDFs are available through the NCERT textbook portal.",
    },
  ],
  practiceLinks: [
    {
      ...questionPapers,
      kind: "Practice",
      title: "English 184 previous-year papers",
      description:
        "Practise the reading and writing sections with real papers and the official marking scheme.",
    },
  ],
  papers: [
    paper("2026", "English 184", "Study the expected length of reading and writing answers."),
    paper("2025", "English 184", "A balanced paper for a first timed attempt."),
  ],
  examLinks: [
    {
      ...curriculum,
      kind: "Assessment",
      title: "English syllabus and assessment scheme",
      description:
        "Confirm the sections and marks from the official curriculum index before starting revision.",
    },
  ],
  updates: [
    {
      kind: "Notice",
      title: "Official board notices",
      description:
        "Use the CBSE site for the final date sheet and any change in exam timings.",
      href: "https://www.cbse.gov.in/cbsenew/question-paper.html",
      source: "CBSE",
      meta: "Official site",
      status: "Official",
    },
  ],
};

export const class10Subjects = { maths, hindi, english } as const;
export type Class10SubjectKey = keyof typeof class10Subjects;
