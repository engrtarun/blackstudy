"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ShareProfileButton({
  path,
  label = "Share profile",
  iconOnly = false,
}: {
  path: string;
  label?: string;
  iconOnly?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Link copied to clipboard.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Copy the link from your browser address bar.");
    }
  };

  const icon = copied ? (
    <Check className="size-4 text-lime" aria-hidden />
  ) : (
    <Share2 className="size-4" aria-hidden />
  );

  if (iconOnly) {
    // Instagram-style header slot: a 40px square icon control.
    return (
      <Button
        variant="outline"
        size="md"
        aria-label={copied ? "Link copied" : label}
        title={copied ? "Link copied" : label}
        onClick={() => void handleShare()}
        className="h-10 w-10 shrink-0 px-0"
      >
        {icon}
      </Button>
    );
  }

  return (
    <Button variant="outline" size="sm" onClick={() => void handleShare()}>
      {icon}
      <span>{copied ? "Copied" : label}</span>
    </Button>
  );
}
