import { MessageSquare } from "lucide-react";
import type { ThreadBundle } from "@/db/discussion-queries";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import {
  DiscussionComposer,
  ThreadTree,
  type ThreadViewer,
} from "./thread-tree";

export function ArticleDiscussion({
  articleId,
  articleAuthorId,
  thread,
  viewer,
  isAdmin = false,
  pathname,
  siteKey,
}: {
  articleId: string;
  articleAuthorId: string;
  thread: ThreadBundle;
  viewer: ThreadViewer;
  isAdmin?: boolean;
  pathname: string;
  siteKey?: string;
}) {
  return (
    <section
      id="discussion"
      aria-labelledby="discussion-heading"
      className="mt-12 border-t border-line pt-8"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="size-4 text-lime" aria-hidden />
          <h2 id="discussion-heading" className="text-lg font-medium text-paper">
            Discussion
          </h2>
          <span className="rounded-full border border-line bg-card px-2 py-0.5 font-mono text-xs text-muted">
            {thread.totalCount}
          </span>
        </div>

        <p className="inline-flex items-center gap-1.5 text-xs text-muted">
          <VerifiedBadge size="xs" />
          <span>Verified accounts rank at the top · Reply & report enabled</span>
        </p>
      </div>

      <DiscussionComposer
        targetType="article"
        targetId={articleId}
        viewer={viewer}
        pathname={pathname}
        siteKey={siteKey}
        placeholder="Share notes, corrections, or ask the author..."
        submitLabel="Post comment"
      />

      <div className="mt-6">
        <ThreadTree
          thread={thread}
          viewer={viewer}
          isAdmin={isAdmin}
          opUserId={articleAuthorId}
          pathname={pathname}
          siteKey={siteKey}
          emptyText="No comments yet. Be the first student to start a thread."
        />
      </div>
    </section>
  );
}
