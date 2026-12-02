import { Download } from "lucide-react";
import type { Metadata } from "next";
import { ExamSchedule } from "@/components/exam-schedule";
import { PdfViewerLazy } from "@/components/pdf-viewer-lazy";
import { examDocuments, examSessions } from "@/data/exams";
import { Eyebrow } from "@/components/ui/section";

export const metadata: Metadata = {
  title: "Exam schedule",
  description:
    "BCA III Semester December 2026 date sheet: paper codes, dates, timings, and the official PDF.",
};

export const dynamic = "force-static";

export default function ExamsPage() {
  const session = examSessions[0];
  const document = examDocuments[0];

  return (
    <div className="px-5 py-12 md:px-10 md:py-16">
      <div className="mx-auto max-w-6xl">
        <Eyebrow>Exam schedule</Eyebrow>
        <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-[1.02] tracking-[-0.025em] text-paper md:text-5xl">
          {session.label}
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted md:text-base">
          Five papers, all shift I. Dates below come from the official date sheet; the PDF is the
          source of truth if anything changes.
        </p>

        {/* Schedule first: it is the answer to the question, the PDF is backup */}
        <section className="mt-10" aria-labelledby="schedule-heading">
          <h2 id="schedule-heading" className="label mb-4 text-muted">
            Paper by paper
          </h2>
          <ExamSchedule session={session} documentHref={document.href} />
        </section>

        {/* Official document */}
        <section className="mt-14" aria-labelledby="document-heading">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="document-heading" className="font-serif text-2xl text-paper md:text-3xl">
                Official date sheet
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
                {document.source}, {document.pages} pages. Served from this site — no third-party
                viewer, no tracking.
              </p>
            </div>
            <a
              href={document.href}
              download
              className="label inline-flex items-center gap-2 rounded-sm border border-lime/40 bg-lime/10 px-4 py-2.5 text-lime transition-colors hover:bg-lime hover:text-ink"
            >
              <Download className="size-3.5" aria-hidden />
              Download ({Math.round(document.bytes / 1024)} KB)
            </a>
          </div>

          <div className="mt-6 h-[70vh] min-h-[540px]">
            <PdfViewerLazy
              href={document.href}
              title={document.title}
              sha256={document.sha256}
              declaredPages={document.pages}
            />
          </div>

          {/* No metadata strip here: the download button carries the size,
              the description carries the page count, the schedule footer
              carries the calendar link, and the viewer footer carries the
              hash. Repeating all three was decoration, not information. */}
        </section>

        <section className="mt-14 rounded-lg border border-line p-5 md:p-6" aria-labelledby="note-heading">
          <h2 id="note-heading" className="label text-muted">
            Before you rely on this
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
            <li>
              The schedule updates itself: once a paper&apos;s end time passes it is marked finished
              and the focus moves to the next date.
            </li>
            <li>
              Reporting errors? The date sheet is transcribed from the official PDF — check the PDF
              if a date looks wrong.
            </li>
            <li>No login, no email, no reminder service. The calendar file is yours to import.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
