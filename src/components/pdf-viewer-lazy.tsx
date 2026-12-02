"use client";

import dynamic from "next/dynamic";

/**
 * pdf.js reads `window`/`document` at module evaluation time, which breaks
 * prerendering if the viewer is imported into a Server Component. Loading it
 * with `ssr: false` keeps the /exams page static and hydrates the viewer in
 * the browser only.
 */
export const PdfViewerLazy = dynamic(
  () => import("./pdf-viewer").then((module) => module.PdfViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[540px] items-center justify-center rounded-lg border border-line bg-forest/50">
        <p className="label text-muted" aria-live="polite">
          Loading document…
        </p>
      </div>
    ),
  },
);
