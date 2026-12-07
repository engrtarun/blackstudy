"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  BookmarkCheck,
  Forward,
  Link2,
  MessageCircle,
  Repeat2,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { toggleArticleRepost } from "@/lib/actions/discussions";
import { isBookmarked, subscribeToShelf, toggleBookmark } from "@/lib/shelf";
import { cn } from "@/lib/utils";

const subscribeToNothing = () => () => {};
const getBrowserOrigin = () => window.location.origin;
const getServerOrigin = () => "";

const shareItemClass =
  "flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-xs text-muted transition-colors hover:bg-card hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime";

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
  const [shareMenu, setShareMenu] = useState<{ top: number; left: number } | null>(null);
  const [reposted, setReposted] = useState(viewerReposted);
  const [count, setCount] = useState(repostCount);
  const [pendingRepost, startTransition] = useTransition();
  const shareButtonRef = useRef<HTMLButtonElement>(null);
  const shareMenuRef = useRef<HTMLDivElement>(null);

  const origin = useSyncExternalStore(
    subscribeToNothing,
    getBrowserOrigin,
    getServerOrigin,
  );
  const fullUrl = `${origin || ""}/articles/${slug}`;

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

  function toggleShareMenu() {
    if (shareMenu) {
      setShareMenu(null);
      return;
    }
    const rect = shareButtonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuWidth = 216;
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - menuWidth - 8),
    );
    const menuHeight = 224;
    const top =
      rect.bottom + menuHeight + 8 > window.innerHeight
        ? Math.max(8, rect.top - menuHeight - 6)
        : rect.bottom + 6;
    setShareMenu({ top, left });
  }

  async function copyLink() {
    setShareMenu(null);
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success("Article link copied.");
    } catch {
      toast.error("Copy the link from your browser address bar.");
    }
  }

  async function nativeShare() {
    setShareMenu(null);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url: fullUrl });
        return;
      } catch (error) {
        // A cancelled sheet is not a failure; anything else falls back to copy.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copyLink();
  }

  useEffect(() => {
    if (!shareMenu) return;

    // Move focus into the menu so a keyboard user is not stranded on the pill.
    shareMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    const closeOnOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (shareMenuRef.current?.contains(target)) return;
      if (shareButtonRef.current?.contains(target)) return;
      setShareMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setShareMenu(null);
      shareButtonRef.current?.focus();
    };
    const close = () => setShareMenu(null);

    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [shareMenu]);

  const encodedUrl = encodeURIComponent(fullUrl);
  const encodedTitle = encodeURIComponent(title);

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
        ref={shareButtonRef}
        type="button"
        onClick={toggleShareMenu}
        aria-label={`Share ${title}`}
        aria-haspopup="menu"
        aria-expanded={Boolean(shareMenu)}
        className={cn(pillBase, pillSizing, pillIdle)}
      >
        <Forward className="size-3.5 text-muted" aria-hidden />
        <span>Share</span>
      </button>

      {shareMenu
        ? createPortal(
            <div
              ref={shareMenuRef}
              role="menu"
              aria-label="Share options"
              className="fixed z-[80] w-[216px] rounded-md border border-line bg-ink p-1.5 shadow-xl shadow-black/50"
              style={{ top: shareMenu.top, left: shareMenu.left }}
            >
              <button
                type="button"
                role="menuitem"
                className={shareItemClass}
                onClick={() => void copyLink()}
              >
                <Link2 className="size-3.5 text-muted" aria-hidden />
                Copy link
              </button>
              <button
                type="button"
                role="menuitem"
                className={shareItemClass}
                onClick={() => void nativeShare()}
              >
                <Share2 className="size-3.5 text-muted" aria-hidden />
                Share via device
              </button>
              <div className="my-1 h-px bg-line" />
              <a
                role="menuitem"
                href={`https://x.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className={shareItemClass}
                onClick={() => setShareMenu(null)}
              >
                Share on X
              </a>
              <a
                role="menuitem"
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className={shareItemClass}
                onClick={() => setShareMenu(null)}
              >
                Share on LinkedIn
              </a>
              <a
                role="menuitem"
                href={`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className={shareItemClass}
                onClick={() => setShareMenu(null)}
              >
                Share on WhatsApp
              </a>
            </div>,
            document.body,
          )
        : null}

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
