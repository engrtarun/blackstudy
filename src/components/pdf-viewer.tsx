"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Minus,
  Plus,
  Printer,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Same-origin worker from node_modules: no CDN under our CSP, and the version
// is pinned with the library.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

const MIN_SCALE = 0.5;
const MAX_SCALE = 3;
const SCALE_STEP = 0.25;
/** Render only this many pages around the current one; a 9-page file is fine
 *  either way, but this keeps the component correct for longer documents. */
const WINDOW = 2;

type Props = {
  href: string;
  title: string;
  /** Pages the document declares; used for the initial "of N" label. */
  declaredPages?: number;
};

export function PdfViewer({ href, title, declaredPages }: Props) {
  const [numPages, setNumPages] = useState<number>(declaredPages ?? 0);
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1);
  const [fitMode, setFitMode] = useState(true);
  // The jump field shows the live page number, but stays editable: `draft`
  // holds what the reader is typing and is cleared whenever navigation
  // happens (goTo), so no effect needs to push state back into the input.
  const [draft, setDraft] = useState<string | null>(null);
  const jumpValue = draft ?? String(page);
  const [thumbsOpen, setThumbsOpen] = useState(false);
  const [containerWidth, setContainerWidth] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const jumpRef = useRef<HTMLInputElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const lastPageRef = useRef(1);

  // Measure the reading column so fit-width can compute an exact scale.
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      setContainerWidth(width);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const pageCount = numPages || declaredPages || 0;
  const effectiveScale = useMemo(() => {
    if (!fitMode || !containerWidth) return scale;
    // A4 at 96dpi is 794px wide; pad 32px for the canvas border + gutter.
    // No MIN_SCALE clamp here: on a 390px phone the true fit is ~0.44 and
    // clamping to 0.5 would render the page wider than its column.
    return Math.min(MAX_SCALE, Math.max(0.1, (containerWidth - 32) / 794));
  }, [fitMode, containerWidth, scale]);

  const goTo = useCallback(
    (next: number) => {
      if (!pageCount) return;
      setDraft(null);
      setPage(Math.min(pageCount, Math.max(1, next)));
    },
    [pageCount],
  );

  // Page navigation lives in the URL hash so a reader can share a deep link;
  // read it after hydration, deferred a frame so the initial setState is not
  // synchronous inside the effect.
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const hash = window.location.hash.replace("#page=", "");
      const parsed = Number.parseInt(hash, 10);
      if (Number.isFinite(parsed) && parsed > 0) goTo(parsed);
    });
    return () => window.cancelAnimationFrame(frame);
    // Only on mount: later hash changes would fight the reader's own nav.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!pageCount) return;
    const next = `#page=${page}`;
    if (window.location.hash !== next) {
      window.history.replaceState(null, "", next);
    }

    // On first render the reader is already on page 1. Calling
    // scrollIntoView there would also scroll the window down to the viewer
    // (the exams page mounts its PDF below the schedule). Only move the
    // reading column when the page actually changes.
    if (lastPageRef.current === page) return;
    lastPageRef.current = page;

    const container = scrollRef.current;
    const node = container?.querySelector<HTMLElement>(`[data-page="${page}"]`);
    if (!container || !node) return;
    const top =
      node.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop;
    container.scrollTo({ top, behavior: "smooth" });
  }, [page, pageCount]);

  const zoomIn = () => {
    setFitMode(false);
    setScale((value) => Math.min(MAX_SCALE, value + SCALE_STEP));
  };
  const zoomOut = () => {
    setFitMode(false);
    setScale((value) => Math.max(MIN_SCALE, value - SCALE_STEP));
  };

  const toggleFullscreen = async () => {
    const node = viewerRef.current;
    if (!node) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await node.requestFullscreen();
    } catch {
      // iOS Safari rejects requestFullscreen on non-video elements: fall
      // back silently, the viewer already fills its column.
    }
  };

  // Keyboard: arrows page, +/- zoom, f fullscreen — only when the viewer
  // itself has focus, so we never hijack the page's global shortcuts.
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowLeft" || event.key === "PageUp") {
      event.preventDefault();
      goTo(page - 1);
    } else if (event.key === "ArrowRight" || event.key === "PageDown") {
      event.preventDefault();
      goTo(page + 1);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomIn();
    } else if (event.key === "-") {
      event.preventDefault();
      zoomOut();
    } else if (event.key === "f") {
      event.preventDefault();
      void toggleFullscreen();
    }
  };

  const submitJump = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = Number.parseInt(jumpValue, 10);
    if (Number.isFinite(parsed)) goTo(parsed);
    else setDraft(null); // not a number: snap back to the real page
  };

  const iconButton =
    "inline-flex size-9 items-center justify-center rounded-sm border border-line text-muted transition-colors hover:border-paper/40 hover:text-paper disabled:opacity-40";
  // Text-bearing buttons need width, not a square: keep the 40px touch height.
  const textButton =
    "inline-flex h-10 items-center justify-center gap-1.5 rounded-sm border border-line px-3 text-muted transition-colors hover:border-paper/40 hover:text-paper disabled:opacity-40";

  return (
    <div
      ref={viewerRef}
      role="region"
      aria-label={`Document viewer: ${title}`}
      className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-line bg-forest/50"
      onKeyDown={onKeyDown}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
        <div className="flex items-center gap-1">
          <button type="button" className={iconButton} onClick={() => goTo(page - 1)} disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <form onSubmit={submitJump} className="flex items-center gap-1.5">
            <label htmlFor="pdf-page" className="sr-only">
              Page number
            </label>
            <input
              id="pdf-page"
              ref={jumpRef}
              type="text"
              inputMode="numeric"
              value={jumpValue}
              onChange={(event) => setDraft(event.target.value)}
              className="h-9 w-12 rounded-sm border border-line bg-ink px-2 text-center font-mono text-sm text-paper outline-none focus:border-lime"
            />
            <span className="font-mono text-sm text-muted">/ {pageCount || "–"}</span>
          </form>
          <button type="button" className={iconButton} onClick={() => goTo(page + 1)} disabled={page >= pageCount} aria-label="Next page">
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <button type="button" className={iconButton} onClick={zoomOut} disabled={effectiveScale <= MIN_SCALE} aria-label="Zoom out">
            <Minus className="size-4" aria-hidden />
          </button>
          <span className="w-14 text-center font-mono text-xs text-muted" aria-live="polite">
            {Math.round(effectiveScale * 100)}%
          </span>
          <button type="button" className={iconButton} onClick={zoomIn} disabled={effectiveScale >= MAX_SCALE} aria-label="Zoom in">
            <Plus className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            className={cn(textButton, fitMode && "border-lime/50 text-lime")}
            onClick={() => setFitMode((value) => !value)}
            aria-pressed={fitMode}
            aria-label="Fit to width"
          >
            <span className="label">Fit</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            className={cn(textButton, thumbsOpen && "border-lime/50 text-lime")}
            onClick={() => setThumbsOpen((value) => !value)}
            aria-pressed={thumbsOpen}
            aria-label="Toggle page thumbnails"
          >
            <span className="label">Pages</span>
          </button>
          <a className={textButton} href={href} download aria-label="Download this PDF" title="Download">
            <Download className="size-4" aria-hidden />
            <span className="label hidden sm:inline">Open</span>
          </a>
          {/* Print/fullscreen are desktop habits; on a phone the browser's
              own reader already handles both. */}
          <button type="button" className={cn(iconButton, "hidden sm:inline-flex")} onClick={() => window.print()} aria-label="Print">
            <Printer className="size-4" aria-hidden />
          </button>
          <button type="button" className={cn(iconButton, "hidden sm:inline-flex")} onClick={() => void toggleFullscreen()} aria-label="Fullscreen">
            <Maximize2 className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {/* Body: thumbnails (lg+) or drawer (mobile) + reading column */}
      <div className="flex min-h-0 flex-1">
        {thumbsOpen ? (
          <aside
            className={cn(
              "absolute inset-0 z-10 flex lg:static lg:z-auto lg:w-44 lg:shrink-0 lg:border-r lg:border-line",
              "bg-ink/95 lg:bg-transparent",
            )}
            aria-label="Page thumbnails"
          >
            <div className="flex w-full flex-col lg:w-auto">
              <div className="flex items-center justify-between border-b border-line px-3 py-2">
                <span className="label text-muted">Pages</span>
                <button type="button" className="text-muted hover:text-paper lg:hidden" onClick={() => setThumbsOpen(false)} aria-label="Close page list">
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <ol className="flex gap-3 overflow-auto p-3 lg:flex-col">
                {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
                  <li key={number} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        goTo(number);
                        setThumbsOpen(false);
                      }}
                      className={cn(
                        "block w-20 rounded-sm border p-1 lg:w-full",
                        number === page ? "border-lime" : "border-line hover:border-paper/40",
                      )}
                      aria-current={number === page ? "true" : undefined}
                    >
                      <span className="mb-1 block font-mono text-[0.6875rem] text-muted">{number}</span>
                      <span className="block aspect-[1/1.414] overflow-hidden rounded-[2px] bg-ink">
                        <Page
                          pageNumber={number}
                          width={90}
                          renderAnnotationLayer={false}
                          renderTextLayer={false}
                          loading={<span className="block h-full w-full animate-pulse bg-card" />}
                        />
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        ) : null}

        <div ref={scrollRef} className="min-w-0 flex-1 overflow-auto overscroll-contain px-4 py-6">
          <Document
            file={href}
            options={{
              // Hardening: pdf.js v6 only enables embedded script execution
              // when `enableScripting === true` is passed explicitly, so it
              // stays off here (the option is no longer in the public type).
              // `isEvalSupported` was removed in v6 — there is no eval to
              // disable. XFA stays off: these are scanned date sheets.
              enableXfa: false,
            }}
            onLoadSuccess={(pdf) => setNumPages(pdf.numPages)}
            loading={
              <div className="mx-auto max-w-2xl space-y-3" aria-live="polite">
                <p className="label text-muted">Loading document…</p>
                <div className="aspect-[1/1.414] animate-pulse rounded-sm bg-card" />
              </div>
            }
            error={
              <div className="mx-auto max-w-2xl rounded-sm border border-line p-6 text-center" role="alert">
                <p className="text-sm text-paper">The PDF could not be loaded.</p>
                <p className="mt-2 text-sm text-muted">
                  Check your connection, or{" "}
                  <a href={href} download className="text-lime underline underline-offset-4">
                    download the file
                  </a>{" "}
                  and open it in your own reader.
                </p>
              </div>
            }
          >
            <div className="mx-auto flex flex-col items-center gap-4" style={{ width: "fit-content" }}>
              {Array.from({ length: pageCount }, (_, index) => index + 1)
                .filter((number) => Math.abs(number - page) <= WINDOW || number === 1 || number === pageCount)
                .map((number) => (
                  <div
                    key={number}
                    data-page={number}
                    className={cn(
                      "rounded-[2px] bg-white shadow-[0_2px_18px_rgba(0,0,0,0.45)]",
                      number === page && "outline outline-2 outline-lime",
                    )}
                  >
                    <Page
                      pageNumber={number}
                      scale={effectiveScale}
                      renderAnnotationLayer={false}
                      renderTextLayer={false}
                    />
                  </div>
                ))}
            </div>
          </Document>
        </div>
      </div>
    </div>
  );
}
