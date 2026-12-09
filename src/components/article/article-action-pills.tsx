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
  Loader2,
  MessageCircle,
  PenLine,
  Repeat2,
  Share2,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { ToggleRepostResult } from "@/lib/reposts";
import { isBookmarked, subscribeToShelf, toggleBookmark } from "@/lib/shelf";
import { cn } from "@/lib/utils";

const subscribeToNothing = () => () => {};
const getBrowserOrigin = () => window.location.origin;
const getServerOrigin = () => "";

const menuItemClass =
  "flex w-full items-start gap-2.5 rounded-sm px-2.5 py-2 text-left text-xs text-paper transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime";

function computePopoverCoords(triggerRect: DOMRect, width: number, height: number) {
  const left = Math.min(
    Math.max(8, triggerRect.left),
    Math.max(8, window.innerWidth - width - 8),
  );
  const top =
    triggerRect.bottom + height + 8 > window.innerHeight
      ? Math.max(8, triggerRect.top - height - 6)
      : triggerRect.bottom + 6;
  return { top, left };
}

export function ArticleActionPills({
  articleId,
  slug,
  title,
  subjectName,
  subjectCode,
  authorName,
  authorUsername,
  commentCount = 0,
  repostCount = 0,
  viewerReposted = false,
  viewerQuoteNote = null,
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
  authorName?: string;
  authorUsername?: string;
  commentCount?: number;
  repostCount?: number;
  viewerReposted?: boolean;
  viewerQuoteNote?: string | null;
  viewerSignedIn?: boolean;
  pathname: string;
  commentsHref?: string;
  showLabels?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [shareMenu, setShareMenu] = useState<{ top: number; left: number } | null>(null);
  const [repostMenu, setRepostMenu] = useState<{ top: number; left: number } | null>(null);
  const [quoteDialogOpen, setQuoteDialogOpen] = useState(false);
  const [reposted, setReposted] = useState(viewerReposted);
  const [quoteNote, setQuoteNote] = useState(viewerQuoteNote ?? "");
  const [quoteDraft, setQuoteDraft] = useState(viewerQuoteNote ?? "");
  const [count, setCount] = useState(repostCount);
  const [pendingRepost, startTransition] = useTransition();

  const shareButtonRef = useRef<HTMLButtonElement>(null);
  const shareMenuRef = useRef<HTMLDivElement>(null);
  const repostButtonRef = useRef<HTMLButtonElement>(null);
  const repostMenuRef = useRef<HTMLDivElement>(null);
  const quoteDialogRef = useRef<HTMLDialogElement>(null);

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

  function promptSignIn(actionCopy: string) {
    toast(actionCopy, {
      action: {
        label: "Sign in",
        onClick: () => router.push(`/login?next=${encodeURIComponent(pathname)}`),
      },
    });
  }

  async function sendRepostRequest(
    payload: { mode: "repost" | "quote" | "remove"; quoteNote?: string },
    rollback: { reposted: boolean; count: number; quoteNote: string },
    successFallback: string,
  ) {
    try {
      const response = await fetch("/api/articles/repost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          articleId,
          pathname,
          mode: payload.mode,
          quoteNote: payload.quoteNote,
        }),
      });
      const res = (await response.json().catch(() => null)) as ToggleRepostResult | null;

      if (!response.ok || !res?.ok) {
        setReposted(rollback.reposted);
        setCount(rollback.count);
        setQuoteNote(rollback.quoteNote);
        if (res?.authRequired) {
          promptSignIn("Sign in to repost articles.");
        } else {
          toast.error(res?.message ?? "Could not update repost right now.");
        }
        return;
      }

      if (typeof res.reposted === "boolean") setReposted(res.reposted);
      if (typeof res.repostCount === "number") setCount(res.repostCount);
      if (typeof res.quoteNote !== "undefined") setQuoteNote(res.quoteNote ?? "");
      toast.success(res.message ?? successFallback);
      router.refresh();
    } catch {
      setReposted(rollback.reposted);
      setCount(rollback.count);
      setQuoteNote(rollback.quoteNote);
      toast.error("Network error while updating repost. Try again.");
    }
  }

  function handleInstantRepost() {
    setRepostMenu(null);
    if (!viewerSignedIn) {
      promptSignIn("Sign in to repost this article to your profile.");
      return;
    }

    const mode = reposted ? "remove" : "repost";
    const nextReposted = mode === "repost";
    const prevReposted = reposted;
    const prevCount = count;
    const prevQuote = quoteNote;
    setReposted(nextReposted);
    setCount(Math.max(0, prevCount + (nextReposted ? 1 : -1)));
    if (!nextReposted) setQuoteNote("");

    startTransition(() => {
      void sendRepostRequest(
        { mode },
        { reposted: prevReposted, count: prevCount, quoteNote: prevQuote },
        nextReposted ? "Reposted to your profile." : "Removed repost.",
      );
    });
  }

  function openQuoteDialog() {
    setRepostMenu(null);
    if (!viewerSignedIn) {
      promptSignIn("Sign in to quote this article on your profile.");
      return;
    }
    setQuoteDraft(quoteNote);
    setQuoteDialogOpen(true);
  }

  function submitQuote(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = quoteDraft.trim();
    if (cleaned.length < 2) {
      toast.error("Write at least a couple of words about why this guide helps.");
      return;
    }

    const prevReposted = reposted;
    const prevCount = count;
    const prevQuote = quoteNote;
    const adding = !reposted;
    setReposted(true);
    setQuoteNote(cleaned);
    if (adding) setCount(prevCount + 1);
    setQuoteDialogOpen(false);

    startTransition(() => {
      void sendRepostRequest(
        { mode: "quote", quoteNote: cleaned },
        { reposted: prevReposted, count: prevCount, quoteNote: prevQuote },
        "Quoted to your profile.",
      );
    });
  }

  function toggleRepostMenu() {
    setShareMenu(null);
    if (repostMenu) {
      setRepostMenu(null);
      return;
    }
    const rect = repostButtonRef.current?.getBoundingClientRect();
    if (!rect) return;
    setRepostMenu(computePopoverCoords(rect, 224, 114));
  }

  function toggleShareMenu() {
    setRepostMenu(null);
    if (shareMenu) {
      setShareMenu(null);
      return;
    }
    const rect = shareButtonRef.current?.getBoundingClientRect();
    if (!rect) return;
    setShareMenu(computePopoverCoords(rect, 216, 224));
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
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copyLink();
  }

  useEffect(() => {
    const dialog = quoteDialogRef.current;
    if (!dialog) return;
    if (quoteDialogOpen && !dialog.open) dialog.showModal();
    else if (!quoteDialogOpen && dialog.open) dialog.close();
  }, [quoteDialogOpen]);

  useEffect(() => {
    if (!repostMenu) return;

    repostMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    const closeOnOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (repostMenuRef.current?.contains(target)) return;
      if (repostButtonRef.current?.contains(target)) return;
      setRepostMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setRepostMenu(null);
      repostButtonRef.current?.focus();
    };
    const close = () => setRepostMenu(null);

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
  }, [repostMenu]);

  useEffect(() => {
    if (!shareMenu) return;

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
        ref={repostButtonRef}
        type="button"
        onClick={toggleRepostMenu}
        disabled={pendingRepost}
        aria-haspopup="menu"
        aria-expanded={Boolean(repostMenu)}
        aria-pressed={reposted}
        aria-label={reposted ? `Repost options (${count})` : `Repost or quote article (${count})`}
        title={reposted ? "Reposted — undo or quote" : "Repost or quote"}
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

      {repostMenu
        ? createPortal(
            <div
              ref={repostMenuRef}
              role="menu"
              aria-label="Repost options"
              className="fixed z-[80] w-[224px] rounded-md border border-line bg-ink p-1.5 shadow-xl shadow-black/50"
              style={{ top: repostMenu.top, left: repostMenu.left }}
            >
              <button
                type="button"
                role="menuitem"
                className={menuItemClass}
                onClick={handleInstantRepost}
              >
                {reposted ? (
                  <Undo2 className="mt-0.5 size-3.5 shrink-0 text-lime" aria-hidden />
                ) : (
                  <Repeat2 className="mt-0.5 size-3.5 shrink-0 text-muted" aria-hidden />
                )}
                <span className="min-w-0">
                  <span className="block font-medium text-paper">
                    {reposted ? "Undo repost" : "Repost"}
                  </span>
                  <span className="block text-[11px] text-muted">
                    {reposted
                      ? "Remove from your Reposts tab"
                      : "Share instantly to your profile"}
                  </span>
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                className={menuItemClass}
                onClick={openQuoteDialog}
              >
                <PenLine className="mt-0.5 size-3.5 shrink-0 text-lime" aria-hidden />
                <span className="min-w-0">
                  <span className="block font-medium text-paper">
                    {reposted && quoteNote ? "Edit quote" : "Quote"}
                  </span>
                  <span className="block text-[11px] text-muted">
                    Add your thoughts with this guide
                  </span>
                </span>
              </button>
            </div>,
            document.body,
          )
        : null}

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
                className={cn(menuItemClass, "items-center text-muted hover:text-paper")}
                onClick={() => void copyLink()}
              >
                <Link2 className="size-3.5 text-muted" aria-hidden />
                Copy link
              </button>
              <button
                type="button"
                role="menuitem"
                className={cn(menuItemClass, "items-center text-muted hover:text-paper")}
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
                className={cn(menuItemClass, "items-center text-muted hover:text-paper")}
                onClick={() => setShareMenu(null)}
              >
                Share on X
              </a>
              <a
                role="menuitem"
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(menuItemClass, "items-center text-muted hover:text-paper")}
                onClick={() => setShareMenu(null)}
              >
                Share on LinkedIn
              </a>
              <a
                role="menuitem"
                href={`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(menuItemClass, "items-center text-muted hover:text-paper")}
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

      {/* Native quote repost composer dialog */}
      <dialog
        ref={quoteDialogRef}
        onCancel={(event) => {
          event.preventDefault();
          setQuoteDialogOpen(false);
        }}
        onClick={(event) => {
          if (event.target === quoteDialogRef.current) setQuoteDialogOpen(false);
        }}
        aria-labelledby={`quote-title-${articleId}`}
        className="m-auto w-[min(92vw,32rem)] rounded-lg border border-line bg-ink p-5 text-paper shadow-2xl backdrop:bg-ink/75 backdrop:backdrop-blur-xs"
      >
        <form onSubmit={submitQuote} className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2
              id={`quote-title-${articleId}`}
              className="font-serif text-xl tracking-[-0.015em] text-paper"
            >
              Quote study guide
            </h2>
            <button
              type="button"
              onClick={() => setQuoteDialogOpen(false)}
              aria-label="Close quote dialog"
              className="inline-flex size-8 items-center justify-center rounded-sm text-muted hover:bg-forest hover:text-paper"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          <div>
            <label htmlFor={`quote-input-${articleId}`} className="sr-only">
              Add your commentary
            </label>
            <textarea
              id={`quote-input-${articleId}`}
              rows={3}
              maxLength={280}
              value={quoteDraft}
              onChange={(event) => setQuoteDraft(event.target.value)}
              placeholder="Share why this helped or what section to focus on..."
              className="field w-full resize-none text-sm leading-relaxed"
              autoFocus
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted">
              <span>Appears above this guide on your profile Reposts tab.</span>
              <span className="font-mono">{quoteDraft.length} / 280</span>
            </div>
          </div>

          {/* Embedded X-style quoted post preview */}
          <div className="rounded-md border border-line bg-forest/65 p-3">
            <p className="label text-lime">{subjectCode}</p>
            <p className="mt-1 line-clamp-2 font-serif text-base text-paper">{title}</p>
            {authorName || authorUsername ? (
              <p className="mt-1 text-xs text-muted">
                {authorName ?? authorUsername}
                {authorUsername ? ` · @${authorUsername}` : ""}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setQuoteDialogOpen(false)}
              className="inline-flex h-9 items-center justify-center rounded-sm border border-line px-4 text-sm text-muted hover:text-paper"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pendingRepost || quoteDraft.trim().length < 2}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-sm bg-lime px-4 text-sm font-medium text-ink transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {pendingRepost ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
              ) : (
                <Repeat2 className="size-3.5" aria-hidden />
              )}
              {reposted && quoteNote ? "Update quote" : "Post quote"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
