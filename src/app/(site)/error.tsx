"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Home } from "lucide-react";
import posthog from "posthog-js";
import { ErrorRobotScreen } from "@/components/error-robot-scene";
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
    // Error boundaries swallow the error before autocapture sees it, so report it here.
    posthog.captureException(error);
  }, [error]);

  return (
    <ErrorRobotScreen
      eyebrow="Something broke"
      title="That page failed to load."
      description="The error was logged without any personal data. Try again, or go back home."
      primaryAction={<Button onClick={reset}>Try again</Button>}
      secondaryAction={
        <Link href="/" className={buttonStyles({ variant: "outline" })}>
          <Home className="size-4" aria-hidden />
          Go home
        </Link>
      }
    />
  );
}
