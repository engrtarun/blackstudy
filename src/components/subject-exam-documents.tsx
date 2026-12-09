"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, Maximize2 } from "lucide-react";
import { PdfViewerLazy } from "@/components/pdf-viewer-lazy";
import { examDocumentLabel, type ExamDocument } from "@/data/exams";
import { cn } from "@/lib/utils";

/**
 * The subject page shows this year's paper and its answer key inline, using
 * the same viewer as /exams. Keeping the documents in code (not a second D1
 * copy) means the subject page and the exam page can never disagree about a
 * file, page count or hash.
 */
export function SubjectExamDocuments({ documents }: { documents: ExamDocument[] }) {
  const [activeId, setActiveId] = useState(documents[0]?.id ?? "");
  const active = documents.find((document) => document.id === activeId) ?? documents[0];

  if (!active) return null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {documents.length > 1 ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Exam documents">
            {documents.map((item) => {
              const selected = item.id === active.id;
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
        ) : (
          <p className="label text-lime">{examDocumentLabel(active)}</p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/paper/${active.id}`}
            className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-line px-4 text-sm font-medium text-paper transition-colors hover:border-paper/40"
          >
            <Maximize2 className="size-3.5" aria-hidden />
            All pages
          </Link>
          <a
            href={active.href}
            download
            className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-lime/40 bg-lime/10 px-4 text-sm font-medium text-lime transition-colors hover:bg-lime hover:text-ink"
          >
            <Download className="size-3.5" aria-hidden />
            Download ({Math.round(active.bytes / 1024)} KB)
          </a>
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-muted">
        {active.source}. {active.pages} pages. Opens here, no third-party viewer and no
        tracking.
        {active.sourceHref ? (
          <>
            {" "}
            <a
              href={active.sourceHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-lime underline underline-offset-4"
            >
              Official source
              <ExternalLink className="size-3" aria-hidden />
            </a>
          </>
        ) : null}
      </p>

      <div className="mt-5 h-[75svh] min-h-[420px] md:h-[70vh] md:min-h-[540px]">
        <PdfViewerLazy
          key={active.id}
          href={active.href}
          title={active.title}
          declaredPages={active.pages}
        />
      </div>
    </div>
  );
}
