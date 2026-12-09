import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, ExternalLink, FileText } from "lucide-react";
import { JsonLd } from "@/components/seo/json-ld";
import { examDocumentLabel, examDocuments } from "@/data/exams";
import { examDownloadPath, examPreviewPages } from "@/lib/exam-previews";
import { breadcrumbJsonLd, jsonLdGraph, webPageJsonLd } from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";

type Params = Promise<{ id: string }>;

function findPaper(id: string) {
  return examDocuments.find(
    (document) =>
      document.id === id &&
      (document.kind === "question-paper" || document.kind === "answer-key") &&
      Boolean(document.previews),
  );
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const paper = findPaper(id);
  if (!paper) return { title: "Paper not found", robots: { index: false, follow: false } };

  const label = examDocumentLabel(paper);
  const firstPage = examPreviewPages(paper)[0];

  return pageMetadata({
    title: `${label}: ${paper.title}`,
    description: `${paper.source}. ${paper.pages} pages, every original scan readable on one page, free to download.${paper.paperCode ? ` Paper code ${paper.paperCode}.` : ""}`,
    path: `/paper/${paper.id}`,
    image: firstPage?.png,
    imageWidth: 1190,
    imageHeight: 1684,
    imageAlt: `${paper.title}, page 1`,
    ogEyebrow: `${label} · BlackStudy`,
    ogCode: paper.paperCode,
    keywords: [
      paper.title,
      paper.paperCode ? `paper ${paper.paperCode}` : "",
      "BCA question paper",
      "BCA answer key",
    ].filter(Boolean),
  });
}

export default async function PaperPage({ params }: { params: Params }) {
  const { id } = await params;
  const paper = findPaper(id);
  if (!paper) notFound();

  const label = examDocumentLabel(paper);
  const previews = examPreviewPages(paper);
  const attachment = examDownloadPath(paper);
  const related = examDocuments.filter(
    (document) =>
      document.id !== paper.id &&
      document.paperCode === paper.paperCode &&
      Boolean(document.previews),
  );

  const schema = jsonLdGraph([
    webPageJsonLd({
      name: `${paper.title} · ${label}`,
      description: `${paper.source}. Original page scans and a downloadable PDF.`,
      path: `/paper/${paper.id}`,
      about: "Exam paper",
    }),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "Exams", path: "/exams" },
      { name: label, path: `/paper/${paper.id}` },
    ]),
  ]);

  return (
    <>
      <JsonLd data={schema} />

      <section className="border-b border-line px-5 pb-8 pt-6 md:px-10 md:pb-10">
        <div className="mx-auto max-w-5xl">
          <Link
            href="/exams"
            className="inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-paper"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Exam papers
          </Link>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="label text-lime">{label}</span>
            {paper.paperCode ? (
              <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[10px] tracking-[0.06em] text-muted">
                {paper.paperCode}
              </span>
            ) : null}
            {paper.subjectHref ? (
              <Link
                href={paper.subjectHref}
                className="text-xs text-muted underline underline-offset-4 transition hover:text-paper"
              >
                Subject notes
              </Link>
            ) : null}
          </div>

          <h1 className="mt-3 max-w-4xl font-serif text-3xl leading-[1.1] tracking-[-0.015em] text-paper md:text-5xl">
            {paper.title}
          </h1>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
            {paper.source}. {paper.pages} page{paper.pages === 1 ? "" : "s"},{" "}
            {Math.round(paper.bytes / 1024)} KB. These are the original scans, not a re-typed
            copy.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <a
              href={attachment ?? paper.href}
              download
              className="inline-flex min-h-10 items-center gap-2 rounded-sm bg-lime px-4 text-sm font-medium text-ink transition hover:bg-paper"
            >
              <Download className="size-3.5" aria-hidden />
              Download PDF
            </a>
            <a
              href={paper.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-line px-4 text-sm font-medium text-paper transition hover:border-paper/40"
            >
              <FileText className="size-3.5" aria-hidden />
              Open PDF
            </a>
            {related.map((document) => (
              <Link
                key={document.id}
                href={`/paper/${document.id}`}
                className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-lime/40 bg-lime/10 px-4 text-sm font-medium text-lime transition hover:bg-lime hover:text-ink"
              >
                {examDocumentLabel(document)}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {previews.length > 1 ? (
        <nav
          aria-label="Jump to page"
          className="border-b border-line px-5 py-3 md:px-10"
        >
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2">
            <span className="label text-muted">Pages</span>
            {previews.map((preview) => (
              <a
                key={preview.page}
                href={`#page-${preview.page}`}
                className="min-h-8 rounded-sm border border-line px-2.5 py-1 font-mono text-xs text-muted transition hover:border-lime/50 hover:text-lime"
              >
                {String(preview.page).padStart(2, "0")}
              </a>
            ))}
            <span className="ml-auto hidden text-xs text-muted sm:block">
              Scroll for every page
            </span>
          </div>
        </nav>
      ) : null}

      <section className="px-5 py-8 md:px-10 md:py-12">
        <div className="mx-auto max-w-4xl space-y-8 md:space-y-10">
          {previews.map((preview) => (
            <figure
              key={preview.page}
              id={`page-${preview.page}`}
              className="scroll-mt-24"
            >
              <div className="border border-line bg-[#f7f5ec] p-1.5 md:p-2.5">
                <Image
                  src={preview.png}
                  alt={`${paper.title}, page ${preview.page}`}
                  width={1190}
                  height={1684}
                  className="block h-auto w-full bg-white"
                  sizes="(max-width: 896px) 100vw, 896px"
                  priority={preview.page === 1}
                />
              </div>
              <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-muted">
                  Page {preview.page} of {paper.pages}
                </span>
                <a
                  href={preview.png}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-muted underline underline-offset-4 transition hover:text-paper"
                >
                  Open scan
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              </figcaption>
            </figure>
          ))}

          <div className="rounded-sm border border-line bg-paper/[0.03] p-5">
            <p className="label text-lime">Keep both</p>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              Attempt the paper first, then check the{" "}
              {related.length ? (
                <Link
                  href={`/paper/${related[0].id}`}
                  className="text-paper underline underline-offset-4"
                >
                  {examDocumentLabel(related[0]).toLowerCase()}
                </Link>
              ) : (
                "answer key"
              )}
              . The PDF is the same file, so page numbers and marks match.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href={attachment ?? paper.href}
                download
                className="inline-flex min-h-9 items-center gap-1.5 rounded-sm border border-lime/40 bg-lime/10 px-3 text-xs font-medium text-lime transition hover:bg-lime hover:text-ink"
              >
                <Download className="size-3" aria-hidden />
                Save this PDF
              </a>
              {paper.sourceHref ? (
                <a
                  href={paper.sourceHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-sm border border-line px-3 text-xs text-muted transition hover:border-paper/40 hover:text-paper"
                >
                  Official source
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
