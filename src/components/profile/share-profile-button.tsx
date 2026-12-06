"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ShareProfileButton({
  path,
  label = "Share profile",
}: {
  path: string;
  label?: string;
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

  return (
    <Button variant="outline" size="sm" onClick={() => void handleShare()}>
      {copied ? <Check className="size-3.5 text-lime" aria-hidden /> : <Share2 className="size-3.5" aria-hidden />}
      <span>{copied ? "Copied" : label}</span>
    </Button>
  );
}
