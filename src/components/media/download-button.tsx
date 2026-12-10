"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Download, ExternalLink, Loader2 } from "lucide-react";
import posthog from "posthog-js";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Phase = "idle" | "preparing" | "slow" | "failed";

export type DownloadButtonProps = {
  /** Same-origin API route, e.g. `/api/videos/<id>/download`. */
  href: string;
  /** Optional escape hatch shown while waiting or after a failure. */
  watchHref?: string;
  label?: string;
  preparingLabel?: string;
  slowLabel?: string;
  failedLabel?: string;
  hint?: string;
  preparingHint?: string;
  slowHint?: string;
  failedHint?: string;
  /** When to admit the wait is long. */
  slowAfterMs?: number;
  /** Reset the button if the browser never reports a download. */
  resetAfterMs?: number;
  className?: string;
};

/**
 * A normal `<a download>` with visible waiting states. The server prepares the
 * whole file before it answers, so the click would otherwise look dead for a
 * minute on a long video.
 *
 * The download runs in a hidden iframe. A plain link would navigate the page to
 * the downloader when the API answers with a cross-origin redirect, and an
 * error (busy, expired link) would replace the lesson with raw JSON. The iframe
 * keeps the page, and its `load` event tells us when the response was a
 * document (an error) instead of an attachment.
 *
 * No JS: the same element is still a working `<a download>`.
 */
export function DownloadButton({
  href,
  watchHref,
  label = "Download video",
  preparingLabel = "Preparing video…",
  slowLabel = "Still preparing…",
  failedLabel = "Try again",
  hint = "MP4, up to 480p",
  preparingHint = "Starting the download…",
  slowHint = "Long videos take a few minutes.",
  failedHint = "The download didn't start.",
  slowAfterMs = 7_000,
  resetAfterMs = 12 * 60_000,
  className,
}: DownloadButtonProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  const frames = useRef<HTMLIFrameElement[]>([]);

  useEffect(() => {
    const currentTimers = timers.current;
    const currentFrames = frames.current;
    return () => {
      for (const timer of currentTimers) window.clearTimeout(timer);
      for (const frame of currentFrames) frame.remove();
    };
  }, []);

  function clearTimers() {
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];
  }

  function reset() {
    busy.current = false;
    setPhase("idle");
    clearTimers();
    // The response may still be preparing. Keep the frame alive so a slow
    // download is not cancelled; it is removed when the component unmounts.
  }

  function fail(frame: HTMLIFrameElement) {
    if (!busy.current) return;
    busy.current = false;
    setPhase("failed");
    clearTimers();
    frame.remove();
    frames.current = frames.current.filter((item) => item !== frame);
  }

  function start() {
    if (busy.current) return;
    busy.current = true;
    setPhase("preparing");
    clearTimers();
    posthog.capture("video_download_started", { download_path: href });

    const frame = document.createElement("iframe");
    frame.hidden = true;
    frame.title = "Video download";

    frame.onload = () => {
      let loaded: string | null = null;
      try {
        loaded = frame.contentWindow?.location.href ?? null;
      } catch {
        // A cross-origin document loaded. An attachment never gets here.
        fail(frame);
        return;
      }

      // The first load is the empty iframe itself. Ignore only that.
      if (loaded === "about:blank") return;
      fail(frame);
    };

    frame.src = href;
    document.body.appendChild(frame);
    frames.current.push(frame);

    timers.current.push(window.setTimeout(() => setPhase("slow"), slowAfterMs));
    timers.current.push(window.setTimeout(reset, resetAfterMs));
  }

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (busy.current) {
      event.preventDefault();
      return;
    }
    // Let modified clicks open the raw API route in a new tab.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    start();
  }

  const active = phase === "preparing" || phase === "slow";

  const status =
    phase === "idle"
      ? hint
      : phase === "preparing"
        ? preparingHint
        : phase === "slow"
          ? slowHint
          : failedHint;

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
      <a
        href={href}
        download
        onClick={onClick}
        aria-disabled={active}
        aria-busy={active}
        className={cn(
          buttonStyles({
            variant: "outline",
            size: "sm",
            className: "min-h-10",
          }),
          active && "pointer-events-none opacity-60",
          className,
        )}
      >
        {active ? (
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
        ) : (
          <Download className="size-3.5" aria-hidden />
        )}
        {phase === "idle"
          ? label
          : phase === "preparing"
            ? preparingLabel
            : phase === "slow"
              ? slowLabel
              : failedLabel}
      </a>

      <span className="text-xs text-muted" aria-live="polite">
        {status}
        {watchHref && phase !== "idle" ? (
          <>
            {" "}
            <a
              href={watchHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 underline underline-offset-2 hover:text-paper"
            >
              Watch on YouTube
              <ExternalLink className="size-3" aria-hidden />
            </a>
          </>
        ) : null}
      </span>

      {active ? (
        <span
          className="relative block h-0.5 w-full overflow-hidden rounded-full bg-line/60"
          aria-hidden
        >
          <span className="download-sweep absolute inset-y-0 left-0 w-1/3 rounded-full bg-lime" />
        </span>
      ) : null}
    </div>
  );
}
