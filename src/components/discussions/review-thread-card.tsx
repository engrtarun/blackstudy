"use client";

import { useState } from "react";
import Link from "next/link";
import { CornerDownRight, Flag, MessageSquare } from "lucide-react";
import type { ThreadBundle } from "@/db/discussion-queries";
import type { EnrichedReview } from "@/db/queries";
import { formatDate } from "@/lib/utils";
import { Stars } from "@/components/stars";
import { AuthorBadge } from "@/components/ui/author-badge";
import {
  AvatarCircle,
  DiscussionComposer,
  ReportInlineForm,
  ThreadTree,
  type ThreadViewer,
} from "./thread-tree";

type ReviewItem = EnrichedReview & {
  resourceTitle?: string | null;
  resourceSlug?: string | null;
};

export function ReviewThreadCard({
  review,
  thread,
  viewer,
  isAdmin = false,
  pathname,
  siteKey,
  showResource = true,
}: {
  review: ReviewItem;
  thread: ThreadBundle;
  viewer: ThreadViewer;
  isAdmin?: boolean;
  pathname: string;
  siteKey?: string;
  showResource?: boolean;
}) {
  const [replyOpen, setReplyOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const hasReplies = thread.nodes.length > 0;

  return (
    <article
      className={
        review.authorVerified
          ? "rounded-xl border border-[#1D9BF0]/30 bg-card/90 p-5 transition-colors"
          : review.authorYellow
            ? "rounded-xl border border-[#E7B84B]/30 bg-card/90 p-5 transition-colors"
            : "rounded-xl border border-line bg-card/80 p-5 transition-colors"
      }
      data-review-id={review.id}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {review.authorUsername ? (
            <Link
              href={`/u/${review.authorUsername}`}
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              <AvatarCircle
                name={review.name}
                avatarUrl={review.resolvedAvatarUrl}
                avatarUrlSecondary={review.resolvedAvatarUrlSecondary}
                size={36}
              />
            </Link>
          ) : (
            <AvatarCircle
              name={review.name}
              avatarUrl={review.resolvedAvatarUrl}
              avatarUrlSecondary={review.resolvedAvatarUrlSecondary}
              size={36}
            />
          )}

          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              {review.authorUsername ? (
                <Link
                  href={`/u/${review.authorUsername}`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-paper hover:text-lime"
                >
                  <span>{review.name}</span>
                  <AuthorBadge verified={review.authorVerified} yellow={review.authorYellow} size="xs" />
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1 text-sm font-medium text-paper">
                  <span>{review.name}</span>
                  <AuthorBadge verified={review.authorVerified} yellow={review.authorYellow} size="xs" />
                </span>
              )}

              {review.authorVerified ? (
                <span className="rounded-full border border-[#1D9BF0]/30 bg-[#1D9BF0]/10 px-2 py-0.5 font-mono text-[10px] text-[#7AC7FF]">
                  Top verified
                </span>
              ) : review.authorYellow ? (
                <span className="rounded-full border border-[#E7B84B]/35 bg-[#E7B84B]/10 px-2 py-0.5 font-mono text-[10px] text-[#E7B84B]">
                  Top verified
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
              {review.authorUsername ? <span>@{review.authorUsername}</span> : null}
              {review.course ? <span>· {review.course}</span> : null}
              <span>· {formatDate(review.createdAt)}</span>
            </div>
          </div>
        </div>

        <Stars rating={review.rating} />
      </div>

      {showResource && review.resourceSlug && review.resourceTitle ? (
        <Link
          href={`/library/${review.resourceSlug}`}
          className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-forest/70 px-2.5 py-0.5 font-mono text-[11px] text-lime hover:border-lime/40"
        >
          {review.resourceTitle}
        </Link>
      ) : null}

      <p className="mt-3 text-sm leading-relaxed text-paper/95">{review.body}</p>

      {/* No upvote/downvote or like/dislike buttons — strictly Reply & Report */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line/60 pt-3 text-xs">
        <button
          type="button"
          onClick={() => {
            setReplyOpen((v) => !v);
            setReportOpen(false);
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line/70 bg-forest/50 px-2.5 text-muted transition-colors hover:border-lime/40 hover:text-paper"
        >
          <CornerDownRight className="size-3.5" aria-hidden />
          <span>{replyOpen ? "Close reply" : "Reply"}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setReportOpen((v) => !v);
            setReplyOpen(false);
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-muted transition-colors hover:bg-forest/50 hover:text-paper"
        >
          <Flag className="size-3.5" aria-hidden />
          <span>Report</span>
        </button>

        {hasReplies ? (
          <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-[11px] text-muted">
            <MessageSquare className="size-3.5" aria-hidden />
            <span>
              {thread.totalCount} {thread.totalCount === 1 ? "reply" : "replies"}
            </span>
          </span>
        ) : null}
      </div>

      {replyOpen ? (
        <DiscussionComposer
          targetType="review"
          targetId={review.id}
          viewer={viewer}
          pathname={pathname}
          siteKey={siteKey}
          compact
          placeholder={`Reply to ${review.name}...`}
          submitLabel="Post reply"
          onSuccess={() => setReplyOpen(false)}
          onCancel={() => setReplyOpen(false)}
        />
      ) : null}

      {reportOpen ? (
        <ReportInlineForm
          targetType="review"
          targetId={review.id}
          pathname={pathname}
          onClose={() => setReportOpen(false)}
        />
      ) : null}

      {hasReplies ? (
        <div className="mt-4 border-l border-line/80 pl-3 sm:pl-4">
          <ThreadTree
            thread={thread}
            viewer={viewer}
            isAdmin={isAdmin}
            opUserId={review.userId ?? null}
            pathname={pathname}
            siteKey={siteKey}
          />
        </div>
      ) : null}
    </article>
  );
}
