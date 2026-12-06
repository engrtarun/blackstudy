"use client";

import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ArticleShareBar({
  path,
  title,
}: {
  path: string;
  title: string;
}) {
  const [copied, setCopied] = useState(false);
  const fullUrl =
    typeof window !== "undefined" ? `${window.location.origin}${path}` : path;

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
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-forest/40 px-5 py-4">
      <div>
        <p className="eyebrow">Share this guide</p>
        <p className="mt-0.5 text-sm text-muted">Send the direct study link to classmates or peers.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => void copyLink()}>
          {copied ? <Check className="size-3.5 text-lime" aria-hidden /> : <Link2 className="size-3.5" aria-hidden />}
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => void nativeShare()}>
          <Share2 className="size-3.5" aria-hidden />
          Share
        </Button>
        <a
          href={`https://x.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center rounded-sm border border-line px-3 text-xs text-muted transition-colors hover:border-paper/40 hover:text-paper"
        >
          X
        </a>
        <a
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center rounded-sm border border-line px-3 text-xs text-muted transition-colors hover:border-paper/40 hover:text-paper"
        >
          LinkedIn
        </a>
        <a
          href={`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center rounded-sm border border-line px-3 text-xs text-muted transition-colors hover:border-paper/40 hover:text-paper"
        >
          WhatsApp
        </a>
      </div>
    </div>
  );
}
