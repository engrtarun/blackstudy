"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const subscribeToNothing = () => () => {};
const getBrowserOrigin = () => window.location.origin;
const getServerOrigin = () => "";

export function ArticleShareBar({
  path,
  title,
}: {
  path: string;
  title: string;
}) {
  const [copied, setCopied] = useState(false);
  const origin = useSyncExternalStore(
    subscribeToNothing,
    getBrowserOrigin,
    getServerOrigin,
  );

  const fullUrl = origin ? `${origin}${path}` : path;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      toast.success("Article link copied.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Copy the link from the address bar.");
    }
  };

  const nativeShare = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url: fullUrl });
        return;
      } catch {
        // Ignore user cancel.
      }
    }
    await copyLink();
  };

  const encodedUrl = encodeURIComponent(fullUrl);
  const encodedTitle = encodeURIComponent(title);

  return (
    <section
      aria-label="Share this guide"
      className="rounded-lg border border-line bg-forest/40 p-4"
    >
      <div>
        <p className="eyebrow">Share</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Send this guide to classmates or peers.
        </p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => void copyLink()}
        >
          {copied ? <Check className="size-3.5 text-lime" aria-hidden /> : <Link2 className="size-3.5" aria-hidden />}
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => void nativeShare()}
        >
          <Share2 className="size-3.5" aria-hidden />
          Share
        </Button>
        <a
          href={`https://x.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 items-center justify-center rounded-sm border border-line px-2 text-xs text-muted transition-colors hover:border-paper/40 hover:text-paper"
        >
          X
        </a>
        <a
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 items-center justify-center rounded-sm border border-line px-2 text-xs text-muted transition-colors hover:border-paper/40 hover:text-paper"
        >
          LinkedIn
        </a>
        <a
          href={`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-8 items-center justify-center rounded-sm border border-line px-2 text-xs text-muted transition-colors hover:border-paper/40 hover:text-paper"
        >
          WhatsApp
        </a>
      </div>
    </section>
  );
}
