"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Forward,
  MessageCircle,
  Repeat2,
} from "lucide-react";
import { toast } from "sonner";
import { toggleArticleRepost } from "@/lib/actions/discussions";
import { isBookmarked, subscribeToShelf, toggleBookmark } from "@/lib/shelf";
import { cn } from "@/lib/utils";

export function ArticleActionPills({
  articleId,
  slug,
  title,
  subjectName,
  subjectCode,
  commentCount = 0,
  repostCount = 0,
  viewerReposted = false,
  viewerSignedIn = false,
  pathname,
  commentsHref,
  showLabels = false,
  className,
}: {
  articleId: string;
  slug: string;
  title: string;
  subjectName: string;
  subjectCode: string;
  commentCount?: number;
  repostCount?: number;
  viewerReposted?: boolean;
  viewerSignedIn?: boolean;
  pathname: string;
  commentsHref?: string;
  showLabels?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [reposted, setReposted] = useState(viewerReposted);
  const [count, setCount] = useState(repostCount);
  const [pendingRepost, startTransition] = useTransition();

  const saved = useSyncExternalStore(
    subscribeToShelf,
    () => isBookmarked(slug),
    () => false,
  );

  const targetCommentsHref = commentsHref ?? `/articles/${slug}#discussion`;
  const pillBase =
    "inline-flex items-center gap-1.5 rounded-full border text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime";
  const pillSizing = showLabels ? "h-9 px-3.5" : "h-8 px-3";
  const pillIdle = "border-line/90 bg-card/85 text-paper/90 hover:border-paper/35 hover:bg-forest";

  function handleRepost() {
    if (!viewerSignedIn) {
      toast("Sign in to repost this article to your profile.", {
        action: {
          label: "Sign in",
          onClick: () => router.push(`/login?next=${encodeURIComponent(pathname)}`),
        },
      });
      return;
    }

    const nextReposted = !reposted;
    const prevReposted = reposted;
    const prevCount = count;
    setReposted(nextReposted);
    setCount(Math.max(0, prevCount + (nextReposted ? 1 : -1)));

    startTransition(async () => {
      const res = await toggleArticleRepost(articleId, pathname);
      if (!res.ok) {
        setReposted(prevReposted);
        setCount(prevCount);
        if (res.authRequired) {
          toast("Sign in to repost articles.", {
            action: {
              label: "Sign in",
              onClick: () => router.push(`/login?next=${encodeURIComponent(pathname)}`),
            },
          });
        } else if (res.message) {
          toast.error(res.message);
        }
        return;
      }

      if (typeof res.reposted === "boolean") setReposted(res.reposted);
      if (typeof res.repostCount === "number") setCount(res.repostCount);
      toast.success(res.reposted ? "Reposted to your profile." : "Removed repost.");
    });
  }

  async function handleShare() {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/articles/${slug}`
        : `/articles/${slug}`;

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // User cancelled or native share unsupported on desktop browser; fall back to clipboard.
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Article link copied.");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Copy the link from your browser address bar.");
    }
  }

  function handleSave() {
    const nowSaved = toggleBookmark({
      slug,
      title,
      kind: "article",
      subjectName,
      subjectCode,
      semester: 0,
    });
    toast.success(nowSaved ? "Saved article to Saved shelf." : "Removed from Saved.");
  }

  return (
    <div
      className={cn("flex flex-wrap items-center gap-2", className)}
      role="group"
      aria-label="Article actions"
    >
      <Link
        href={targetCommentsHref}
        aria-label={`${commentCount} ${commentCount === 1 ? "comment" : "comments"}`}
        className={cn(pillBase, pillSizing, pillIdle)}
      >
        <MessageCircle className="size-3.5 text-muted" aria-hidden />
        <span className="font-mono">{commentCount}</span>
        {showLabels ? <span className="hidden sm:inline">Comments</span> : null}
      </Link>

      <button
        type="button"
        onClick={handleRepost}
        disabled={pendingRepost}
        aria-pressed={reposted}
        aria-label={reposted ? `Undo repost (${count})` : `Repost article (${count})`}
        title={reposted ? "Remove repost" : "Repost to profile"}
        className={cn(
          pillBase,
          pillSizing,
          reposted
            ? "border-lime/55 bg-lime/12 text-lime hover:bg-lime/20"
            : pillIdle,
          pendingRepost && "opacity-75",
        )}
      >
        <Repeat2 className="size-3.5" aria-hidden />
        {count > 0 || showLabels ? (
          <span className={count > 0 ? "font-mono" : ""}>
            {count > 0 ? count : "Repost"}
          </span>
        ) : null}
      </button>

      <button
        type="button"
        onClick={() => void handleShare()}
        aria-label={`Share ${title}`}
        className={cn(pillBase, pillSizing, pillIdle)}
      >
        {copied ? (
          <Check className="size-3.5 text-lime" aria-hidden />
        ) : (
          <Forward className="size-3.5 text-muted" aria-hidden />
        )}
        <span>{copied ? "Copied" : "Share"}</span>
      </button>

      <button
        type="button"
        onClick={handleSave}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${title} from Saved` : `Save ${title} for later`}
        className={cn(
          pillBase,
          pillSizing,
          saved
            ? "border-lime/55 bg-lime/15 text-lime hover:bg-lime/25"
            : pillIdle,
        )}
      >
        {saved ? (
          <BookmarkCheck className="size-3.5" aria-hidden />
        ) : (
          <Bookmark className="size-3.5 text-muted" aria-hidden />
        )}
        <span>{saved ? "Saved" : "Save"}</span>
      </button>
    </div>
  );
}
