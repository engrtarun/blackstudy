"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the digest only. Error messages can contain query text or paths.
    console.error("Page error", error.digest ?? "no-digest");
  }, [error]);

  return (
    <div className="flex min-h-[70vh] items-center px-5 py-16 md:px-10">
      <div className="mx-auto max-w-xl">
        <p className="label text-[#e7b37a]">Something broke</p>
        <h1 className="mt-4 font-serif text-4xl leading-tight tracking-[-0.02em] text-paper md:text-5xl">
          That page failed to load.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted">
          The error was logged without any personal data. Try again, or go back to the library.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button onClick={reset}>Try again</Button>
          <Link href="/library" className="label inline-flex items-center px-2 text-muted hover:text-paper">
            Browse the library
          </Link>
        </div>
      </div>
    </div>
  );
}
