"use client";

import { Download, ExternalLink } from "lucide-react";
import { CourseSelect } from "@/components/course-select";
import { ExamSchedule } from "@/components/exam-schedule";
import { PdfViewerLazy } from "@/components/pdf-viewer-lazy";
import { Eyebrow } from "@/components/ui/section";
import {
  cbseExamDocument,
  cbseExamSession,
  type ExamDocument,
  type ExamSession,
} from "@/data/exams";
import { useCourseSelection } from "@/lib/course-selection";

/**
 * One layout for both courses. BCA and CBSE differ only in the session and the
 * document, so the timeline, countdown, PDF viewer and notes stay identical.
 */
function SchedulePage({
  session,
  document,
  intro,
  notes,
  calendarHref,
}: {
  session: ExamSession;
  document: ExamDocument;
  intro: string;
  notes: string[];
  calendarHref?: string;
}) {
  return (
    <div className="px-5 py-12 md:px-10 md:py-16">
      <div className="mx-auto max-w-6xl">
        <Eyebrow>Exam dates</Eyebrow>
        <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-paper md:text-5xl">
          {session.label}
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">{intro}</p>

        <section className="mt-10" aria-labelledby="schedule-heading">
          <h2 id="schedule-heading" className="eyebrow mb-4">
            Paper by paper
          </h2>
          <ExamSchedule
            session={session}
            documentHref={document.href}
            documentSourceHref={document.sourceHref}
            calendarHref={calendarHref}
          />
        </section>

        <section className="mt-14" aria-labelledby="document-heading">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="document-heading" className="font-serif text-2xl text-paper md:text-3xl">
                Official date sheet
              </h2>
              <p className="mt-2 max-w-xl text-base leading-relaxed text-muted">
                {document.source}. {document.pages} pages. Opens here, with no third-party viewer
                and no tracking.
              </p>
              {document.sourceHref ? (
                <a
                  href={document.sourceHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="label mt-2 inline-flex items-center gap-1.5 text-muted underline underline-offset-4 transition-colors hover:text-paper"
                >
                  Official source
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              ) : null}
            </div>
            <a
              href={document.href}
              download
              className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-lime/40 bg-lime/10 px-4 text-sm font-medium text-lime transition-colors hover:bg-lime hover:text-ink"
            >
              <Download className="size-3.5" aria-hidden />
              Download ({Math.round(document.bytes / 1024)} KB)
            </a>
          </div>

          <div className="mt-6 h-[75svh] min-h-[420px] md:h-[70vh] md:min-h-[540px]">
            <PdfViewerLazy
              href={document.href}
              title={document.title}
              declaredPages={document.pages}
            />
          </div>
        </section>

        <section
          className="mt-14 rounded-lg border border-line p-5 md:p-6"
          aria-labelledby="note-heading"
        >
          <h2 id="note-heading" className="eyebrow">
            Check before you rely on this
          </h2>
          <ul className="mt-3 space-y-2 text-base leading-relaxed text-muted">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

const bcaNotes = [
  "This page updates itself. When a paper ends, it is marked finished and the next date comes up.",
  "Wrong date? This page is typed from the official PDF. Check the PDF if something looks off.",
  "No login, no email reminders. Download the calendar file and import it yourself.",
];

const cbseNotes = [
  "Dates were read from the CBSE date sheet released on 6 November 2026. The PDF is the final word.",
  "Fine Arts is a two-hour paper; the other six run for three hours. Practicals are held in school.",
  "The countdown follows IST, the exam centre's time zone.",
  "No login, no email reminders. Download the calendar file and import it yourself.",
];

export function ExamsPageView({
  sessions,
  documents,
}: {
  sessions: ExamSession[];
  documents: ExamDocument[];
}) {
  const course = useCourseSelection();

  // Before a course is picked the page keeps the BCA schedule it has always
  // shown. Once Class 12 is picked, only CBSE data may reach this layout.
  if (course === "cbse-12") {
    return (
      <SchedulePage
        session={cbseExamSession}
        document={cbseExamDocument}
        intro="Seven papers, all in the morning shift. Dates come from the official CBSE date sheet. Fine Arts is a two-hour paper; the rest are three hours. If something changes, the PDF is the final word."
        notes={cbseNotes}
        calendarHref="/exams/calendar?course=cbse-12"
      />
    );
  }

  if (course === "cbse-10") {
    const class10 = sessions.find((item) => item.programme === "Class 10 CBSE");
    if (class10) {
      return (
        <SchedulePage
          session={class10}
          document={cbseExamDocument}
          intro="Class 10 CBSE Mathematics (041): 80 marks, three hours. Kya/kaise/kyon wala study plan subject page par hai; exam ka final word official date sheet hai."
          notes={[
            "Mathematics paper 041: 80 marks, 3 hours.",
            "Kya: number systems se probability tak poora syllabus.",
            "Kaise: formula sheet, daily 20 questions, weekly previous-year paper.",
          ]}
          calendarHref="/exams/calendar?course=cbse-10"
        />
      );
    }
  }

  if (course !== "bca") {
    return (
      <div className="px-5 py-12 md:px-10 md:py-16">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>Exam dates</Eyebrow>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-paper md:text-5xl">
            {course ? "No schedule published for this course yet." : "Choose a course"}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
            {course
              ? "Try another course to see its exam dates and official date sheet."
              : "Choose your course to see the relevant exam dates and official date sheet."}
          </p>
          <div className="mt-6 max-w-sm">
            <CourseSelect variant="row" />
          </div>
        </div>
      </div>
    );
  }

  // Do not use sessions[0]: the Class 10 session can sort first by semester.
  const bca = sessions.find((item) => item.programme === "BCA");
  const bcaDocument = bca
    ? documents.find((item) => item.id === bca.id) ?? documents[0]
    : undefined;

  if (!bca || !bcaDocument) {
    return (
      <div className="px-5 py-12 md:px-10 md:py-16">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>Exam dates</Eyebrow>
          <h1 className="mt-4 font-serif text-4xl text-paper">Exam dates</h1>
          <p className="mt-4 text-base text-muted">No exam session published yet.</p>
        </div>
      </div>
    );
  }

  return (
    <SchedulePage
      session={bca}
      document={bcaDocument}
      intro="Five papers, all in the morning shift. Dates come from the official date sheet. If something changes, the PDF is the final word."
      notes={bcaNotes}
    />
  );
}
