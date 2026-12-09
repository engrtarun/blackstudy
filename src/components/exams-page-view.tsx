"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, Maximize2 } from "lucide-react";
import { CourseSelect } from "@/components/course-select";
import { ExamSchedule } from "@/components/exam-schedule";
import { PdfViewerLazy } from "@/components/pdf-viewer-lazy";
import { Eyebrow } from "@/components/ui/section";
import {
  cbseExamDocument,
  cbseExamSession,
  examDocumentLabel,
  type ExamDocument,
  type ExamSession,
} from "@/data/exams";
import { useCourseSelection } from "@/lib/course-selection";
import { cn } from "@/lib/utils";

/**
 * One layout for both courses. BCA and CBSE differ only in the session and the
 * document, so the timeline, countdown, PDF viewer and notes stay identical.
 */
function SchedulePage({
  session,
  documents,
  intro,
  notes,
  calendarHref,
}: {
  session: ExamSession;
  documents: ExamDocument[];
  intro: string;
  notes: string[];
  calendarHref?: string;
}) {
  const [activeId, setActiveId] = useState(documents[0]?.id ?? "");
  const activeDocument =
    documents.find((item) => item.id === activeId) ?? documents[0];
  const dateSheet = documents[0];

  if (!activeDocument || !dateSheet) return null;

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
            documentHref={dateSheet.href}
            documentSourceHref={dateSheet.sourceHref}
            calendarHref={calendarHref}
          />
        </section>

        <section className="mt-14" aria-labelledby="document-heading">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="document-heading" className="font-serif text-2xl text-paper md:text-3xl">
                {documents.length > 1 ? "Official documents" : "Official date sheet"}
              </h2>
              <p className="mt-2 max-w-xl text-base leading-relaxed text-muted">
                {activeDocument.source}. {activeDocument.pages} pages. Opens here, with no
                third-party viewer and no tracking.
              </p>
              {activeDocument.sourceHref ? (
                <a
                  href={activeDocument.sourceHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="label mt-2 inline-flex items-center gap-1.5 text-muted underline underline-offset-4 transition-colors hover:text-paper"
                >
                  Official source
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {activeDocument.previews ? (
                <Link
                  href={`/paper/${activeDocument.id}`}
                  className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-line px-4 text-sm font-medium text-paper transition-colors hover:border-paper/40"
                >
                  <Maximize2 className="size-3.5" aria-hidden />
                  All pages
                </Link>
              ) : null}
              <a
                href={activeDocument.href}
                download
                className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-lime/40 bg-lime/10 px-4 text-sm font-medium text-lime transition-colors hover:bg-lime hover:text-ink"
              >
                <Download className="size-3.5" aria-hidden />
                Download ({Math.round(activeDocument.bytes / 1024)} KB)
              </a>
            </div>
          </div>

          {documents.length > 1 ? (
            <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Exam documents">
              {documents.map((item) => {
                const selected = item.id === activeDocument.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveId(item.id)}
                    className={cn(
                      "min-h-10 rounded-sm border px-3 text-sm font-medium transition-colors",
                      selected
                        ? "border-lime/50 bg-lime/10 text-lime"
                        : "border-line text-muted hover:border-paper/40 hover:text-paper",
                    )}
                  >
                    {examDocumentLabel(item)}
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="mt-6 h-[75svh] min-h-[420px] md:h-[70vh] md:min-h-[540px]">
            <PdfViewerLazy
              key={activeDocument.id}
              href={activeDocument.href}
              title={activeDocument.title}
              declaredPages={activeDocument.pages}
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
        key={cbseExamSession.id}
        session={cbseExamSession}
        documents={[cbseExamDocument]}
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
          key={class10.id}
          session={class10}
          documents={[cbseExamDocument]}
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
      key={bca.id}
      session={bca}
      documents={[
        bcaDocument,
        ...documents.filter(
          (item) =>
            item.paperCode !== undefined &&
            bca.papers.some((paper) => paper.code === item.paperCode),
        ),
      ]}
      intro="Five papers, all in the morning shift. Dates come from the official date sheet. If something changes, the PDF is the final word."
      notes={bcaNotes}
    />
  );
}
