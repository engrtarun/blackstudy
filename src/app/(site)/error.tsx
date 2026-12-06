"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Home } from "lucide-react";
import { ErrorRobotScene } from "@/components/error-robot-scene";
import { Button, buttonStyles } from "@/components/ui/button";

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
    <div className="flex min-h-[72vh] items-center px-5 py-12 md:px-10 md:py-16">
      <div className="mx-auto grid w-full max-w-5xl items-center gap-8 md:grid-cols-[1.05fr_0.95fr] lg:gap-12">
        <div className="max-w-lg">
          <p className="label text-[#e7b37a]">Something broke</p>
          <h1 className="mt-4 font-serif text-4xl leading-tight tracking-[-0.02em] text-paper md:text-5xl">
            That page failed to load.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted md:text-base">
            The error was logged without any personal data. Try again, or go back home.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button onClick={reset}>Try again</Button>
            <Link href="/" className={buttonStyles({ variant: "outline" })}>
              <Home className="size-4" aria-hidden />
              Go home
            </Link>
          </div>
        </div>

        <ErrorRobotScene />
      </div>
    </div>
  );
}
