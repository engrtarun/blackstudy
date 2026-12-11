"use client";

import { useActionState, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CornerDownRight, Flag, MessageSquare, Minus, Plus, Trash2 } from "lucide-react";
import type { CommentNode, ThreadBundle } from "@/db/discussion-queries";
import {
  deleteOwnComment,
  postCommentOrReply,
  reportDiscussionItem,
} from "@/lib/actions/discussions";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { playPostSuccessSound, primePostAudio } from "@/lib/sound-effects";
import { formatDate, formatRelativeTime, initials } from "@/lib/utils";
import { idleState } from "@/lib/validation";
import { REPORT_REASONS } from "@/lib/validation/discussions";
import { FieldError, FormMessage, Honeypot } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { TurnstileField, useTurnstileResetKey } from "@/components/forms/turnstile-field";
import { AuthorBadge } from "@/components/ui/author-badge";
import { AvatarCycle } from "@/components/ui/avatar-cycle";

export type ThreadViewer = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  avatarUrlSecondary?: string | null;
  verifiedBadge: boolean;
  yellowBadge?: boolean;
} | null;

const subscribeNoop = () => () => {};

function RelativeTime({ date }: { date: string }) {
  const label = useSyncExternalStore(
    subscribeNoop,
    () => formatRelativeTime(date),
    () => formatDate(date, "short"),
  );

  return (
    <time
      dateTime={date}
      title={formatDate(date, "long")}
      className="font-mono text-[11px] text-muted"
    >
      {label}
    </time>
  );
}

export function AvatarCircle({
  name,
  avatarUrl,
  avatarUrlSecondary,
  size = 28,
}: {
  name: string;
  avatarUrl: string | null;
  avatarUrlSecondary?: string | null;
  size?: 24 | 28 | 32 | 36;
}) {
  const src = avatarUrl ? optimizeImageUrl(avatarUrl, { width: size * 3, height: size * 3, face: true }) : null;
  const dimClass =
    size === 24
      ? "size-6 text-[10px]"
      : size === 32
        ? "size-8 text-xs"
        : size === 36
          ? "size-9 text-xs"
          : "size-7 text-[11px]";

  if (src) {
    return (
      <AvatarCycle
        src={src}
        secondarySrc={avatarUrlSecondary ? optimizeImageUrl(avatarUrlSecondary, { width: size * 3, height: size * 3, face: true }) : null}
        alt={name}
        className={`${dimClass} shrink-0 rounded-full border border-line bg-forest`}
      />
    );
  }

  return (
    <span
      className={`${dimClass} inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-forest font-mono font-medium text-lime`}
      aria-hidden
    >
      {initials(name) || "U"}
    </span>
  );
}

export function ReportInlineForm({
  targetType,
  targetId,
  pathname,
  onClose,
}: {
  targetType: "review" | "comment";
  targetId: string;
  pathname: string;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState(reportDiscussionItem, idleState);
  const [startedAt] = useState(() => Date.now());

  useEffect(() => {
    if (state.status === "success") {
      const timer = setTimeout(onClose, 1800);
      return () => clearTimeout(timer);
    }
  }, [state.status, onClose]);

  return (
    <form
      action={action}
      onSubmit={() => primePostAudio()}
      aria-busy={pending}
      className="mt-2.5 rounded-lg border border-line bg-forest/70 p-3 text-xs"
    >
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      <input type="hidden" name="pathname" value={pathname} />
      <input type="hidden" name="startedAt" value={String(startedAt)} />
      <Honeypot />

      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
          Report {targetType}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-muted hover:text-paper"
        >
          Cancel
        </button>
      </div>

      <FormMessage state={state} />

      {state.status !== "success" ? (
        <div className="mt-2 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {REPORT_REASONS.map((r, idx) => (
              <label
                key={r.value}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-card/70 px-2.5 py-1 text-[11px] text-paper has-[:checked]:border-lime/60 has-[:checked]:bg-lime/10 has-[:checked]:text-lime"
              >
                <input
                  type="radio"
                  name="reason"
                  value={r.value}
                  defaultChecked={idx === 0}
                  className="sr-only"
                />
                <span>{r.label}</span>
              </label>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              name="details"
              maxLength={300}
              placeholder="Optional note for moderators..."
              className="field min-w-0 flex-1 py-1.5 text-xs"
            />
            <SubmitButton
              variant="outline"
              size="sm"
              pendingLabel="Sending..."
              className="h-8 px-3 text-xs"
            >
              Submit report
            </SubmitButton>
          </div>
        </div>
      ) : null}
    </form>
  );
}

export function DiscussionComposer({
  targetType,
  targetId,
  parentId = null,
  viewer,
  pathname,
  siteKey,
  placeholder = "Join the discussion...",
  submitLabel = "Post reply",
  compact = false,
  onSuccess,
  onCancel,
}: {
  targetType: "article" | "review";
  targetId: string;
  parentId?: string | null;
  viewer: ThreadViewer;
  pathname: string;
  siteKey?: string;
  placeholder?: string;
  submitLabel?: string;
  compact?: boolean;
  onSuccess?: () => void;
  onCancel?: () => void;
}) {
  const [body, setBody] = useState("");
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [state, action, pending] = useActionState(
    async (prev: typeof idleState, fd: FormData) => {
      const res = await postCommentOrReply(prev, fd);
      if (res.status === "success") {
        setBody("");
        setStartedAt(Date.now());
        playPostSuccessSound("comment");
      }
      return res;
    },
    idleState,
  );
  const turnstileResetKey = useTurnstileResetKey(state);

  useEffect(() => {
    if (state.status === "success" && onSuccess) {
      const timer = setTimeout(onSuccess, 350);
      return () => clearTimeout(timer);
    }
  }, [state.status, onSuccess]);

  if (!viewer) {
    const encodedNext = encodeURIComponent(pathname);
    return (
      <div className="rounded-lg border border-line bg-card/60 p-3.5 text-xs text-muted">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>Sign in with your account to reply or comment in this thread.</span>
          <div className="flex items-center gap-2">
            <Link
              href={`/login?next=${encodedNext}`}
              className="inline-flex h-8 items-center rounded-md border border-line bg-forest px-3 font-medium text-paper transition-colors hover:border-lime/50 hover:text-lime"
            >
              Sign in
            </Link>
            <Link
              href={`/signup?next=${encodedNext}`}
              className="inline-flex h-8 items-center rounded-md bg-lime px-3 font-medium text-ink transition-colors hover:bg-lime-soft"
            >
              Create account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      action={action}
      onSubmit={() => primePostAudio()}
      aria-busy={pending}
      className={
        compact
          ? "mt-2.5 rounded-lg border border-line bg-forest/55 p-3"
          : "rounded-xl border border-line bg-card/70 p-4"
      }
    >
      <input type="hidden" name="targetType" value={targetType} />
      <input type="hidden" name="targetId" value={targetId} />
      {parentId ? <input type="hidden" name="parentId" value={parentId} /> : null}
      <input type="hidden" name="pathname" value={pathname} />
      <input type="hidden" name="startedAt" value={String(startedAt)} />
      <Honeypot />

      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <AvatarCircle name={viewer.name} avatarUrl={viewer.avatarUrl} avatarUrlSecondary={viewer.avatarUrlSecondary} size={24} />
          <span className="font-medium text-paper">@{viewer.username}</span>
          <AuthorBadge verified={viewer.verifiedBadge} yellow={viewer.yellowBadge} size="xs" />
          {viewer.verifiedBadge ? (
            <span className="rounded-full border border-[#1D9BF0]/30 bg-[#1D9BF0]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#7AC7FF]">
              Priority reply
            </span>
          ) : null}
        </div>
        {onCancel ? (
          <button type="button" onClick={onCancel} className="text-xs text-muted hover:text-paper">
            Cancel
          </button>
        ) : null}
      </div>

      <FormMessage state={state} />

      <div className="mt-2">
        <label htmlFor={`reply-body-${targetId}-${parentId ?? "root"}`} className="sr-only">
          Reply message
        </label>
        <textarea
          id={`reply-body-${targetId}-${parentId ?? "root"}`}
          name="body"
          required
          minLength={2}
          maxLength={1200}
          rows={compact ? 2 : 3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={placeholder}
          className="field min-h-[72px] resize-y text-sm"
          aria-invalid={Boolean(state.errors?.body) || undefined}
        />
        <FieldError errors={state.errors} name="body" id={`reply-err-${targetId}-${parentId ?? "root"}`} />
      </div>

      {!compact && !siteKey ? null : !compact ? (
        <TurnstileField siteKey={siteKey ?? null} resetKey={turnstileResetKey} />
      ) : null}

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-muted">{body.length}/1200</span>
        <SubmitButton size="sm" pendingLabel="Posting..." className="h-8 px-3.5 text-xs">
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  );
}

function CommentBranch({
  node,
  depth,
  viewer,
  isAdmin,
  opUserId,
  pathname,
  siteKey,
}: {
  node: CommentNode;
  depth: number;
  viewer: ThreadViewer;
  isAdmin: boolean;
  opUserId?: string | null;
  pathname: string;
  siteKey?: string;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [deleteState, deleteAction, deleting] = useActionState(deleteOwnComment, idleState);

  const isOp = Boolean(opUserId && opUserId === node.author.id);
  const canDelete = Boolean(isAdmin || (viewer && viewer.id === node.author.id));
  const hasChildren = node.replies.length > 0;
  const hiddenCount = node.totalDescendants + 1;

  return (
    <div className="relative" data-comment-id={node.id}>
      <div
        className={
          node.author.verifiedBadge && depth === 0
            ? "rounded-xl border border-[#1D9BF0]/25 bg-card/55 px-3 py-2.5"
            : node.author.yellowBadge && depth === 0
              ? "rounded-xl border border-[#E7B84B]/25 bg-card/55 px-3 py-2.5"
              : "py-1.5"
        }
      >
        <div className="flex items-start gap-2.5">
          <div className="flex shrink-0 flex-col items-center">
            <Link
              href={`/u/${node.author.username}`}
              aria-label={`@${node.author.username} profile`}
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            >
              <AvatarCircle
                name={node.author.name}
                avatarUrl={node.author.avatarUrl}
                avatarUrlSecondary={node.author.avatarUrlSecondary}
                size={28}
              />
            </Link>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
              <Link
                href={`/u/${node.author.username}`}
                className="inline-flex items-center gap-1 font-medium text-paper hover:text-lime"
              >
                <span>@{node.author.username}</span>
                <AuthorBadge verified={node.author.verifiedBadge} yellow={node.author.yellowBadge} size="xs" />
              </Link>

              {isOp ? (
                <span className="rounded-full border border-lime/35 bg-lime/12 px-1.5 py-0.5 font-mono text-[10px] text-lime">
                  OP
                </span>
              ) : null}

              {node.author.verifiedBadge ? (
                <span className="rounded-full border border-[#1D9BF0]/30 bg-[#1D9BF0]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#7AC7FF]">
                  Verified
                </span>
              ) : node.author.yellowBadge ? (
                <span className="rounded-full border border-[#E7B84B]/35 bg-[#E7B84B]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#E7B84B]">
                  Verified
                </span>
              ) : null}

              <span className="text-muted/60" aria-hidden>
                ·
              </span>

              <RelativeTime date={node.createdAt} />

              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                aria-expanded={!collapsed}
                aria-label={collapsed ? "Expand thread" : "Collapse thread"}
                className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] text-muted transition-colors hover:bg-forest hover:text-paper"
              >
                {collapsed ? (
                  <>
                    <Plus className="size-3" aria-hidden />
                    <span>{hiddenCount}</span>
                  </>
                ) : (
                  <Minus className="size-3" aria-hidden />
                )}
              </button>
            </div>

            {!collapsed ? (
              <>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-paper/95">
                  {node.body}
                </p>

                <FormMessage state={deleteState} />

                {/* Deliberately omits upvote/downvote & like/dislike controls: only Reply and Report (plus owner/admin remove). */}
                <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setReplyOpen((v) => !v);
                      setReportOpen(false);
                    }}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-muted transition-colors hover:bg-forest hover:text-paper"
                  >
                    <CornerDownRight className="size-3.5" aria-hidden />
                    <span>Reply</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setReportOpen((v) => !v);
                      setReplyOpen(false);
                    }}
                    className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-muted transition-colors hover:bg-forest hover:text-paper"
                  >
                    <Flag className="size-3.5" aria-hidden />
                    <span>Report</span>
                  </button>

                  {canDelete ? (
                    <form action={deleteAction} className="inline-flex">
                      <input type="hidden" name="commentId" value={node.id} />
                      <input type="hidden" name="pathname" value={pathname} />
                      <button
                        type="submit"
                        disabled={deleting}
                        className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-muted transition-colors hover:bg-forest hover:text-danger disabled:opacity-50"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                        <span>{deleting ? "Removing..." : "Delete"}</span>
                      </button>
                    </form>
                  ) : null}
                </div>

                {replyOpen ? (
                  <DiscussionComposer
                    targetType={node.targetType}
                    targetId={node.targetId}
                    parentId={node.id}
                    viewer={viewer}
                    pathname={pathname}
                    siteKey={siteKey}
                    compact
                    placeholder={`Reply to @${node.author.username}...`}
                    submitLabel="Post reply"
                    onSuccess={() => setReplyOpen(false)}
                    onCancel={() => setReplyOpen(false)}
                  />
                ) : null}

                {reportOpen ? (
                  <ReportInlineForm
                    targetType="comment"
                    targetId={node.id}
                    pathname={pathname}
                    onClose={() => setReportOpen(false)}
                  />
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </div>

      {!collapsed && hasChildren ? (
        <div
          className={
            depth < 4
              ? "relative ml-3.5 mt-1 space-y-1.5 pl-4 sm:pl-5"
              : "relative ml-2 mt-1 space-y-1.5 pl-3"
          }
        >
          {/* Clickable vertical threadline rail like Reddit */}
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            title="Collapse branch"
            aria-label="Collapse branch"
            className="group absolute bottom-1 left-0 top-0 flex w-3 justify-center focus-visible:outline-none"
          >
            <span className="h-full w-px bg-line transition-colors group-hover:w-0.5 group-hover:bg-lime/70" />
          </button>

          {node.replies.map((child) => (
            <div key={child.id} className="relative">
              {/* Curved elbow connector from vertical trunk into child avatar */}
              <span
                aria-hidden
                className="pointer-events-none absolute -left-4 top-0 h-4 w-3.5 rounded-bl-[10px] border-b border-l border-line sm:-left-5 sm:w-4"
              />
              <CommentBranch
                node={child}
                depth={depth + 1}
                viewer={viewer}
                isAdmin={isAdmin}
                opUserId={opUserId}
                pathname={pathname}
                siteKey={siteKey}
              />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ThreadTree({
  thread,
  viewer,
  isAdmin = false,
  opUserId = null,
  pathname,
  siteKey,
  emptyText = "No replies yet. Start the discussion.",
}: {
  thread: ThreadBundle;
  viewer: ThreadViewer;
  isAdmin?: boolean;
  opUserId?: string | null;
  pathname: string;
  siteKey?: string;
  emptyText?: string;
}) {
  if (thread.nodes.length === 0) {
    return (
      <p className="py-2 text-xs text-muted">{emptyText}</p>
    );
  }

  return (
    <div className="space-y-3" data-testid="thread-tree">
      {thread.nodes.map((node) => (
        <CommentBranch
          key={node.id}
          node={node}
          depth={0}
          viewer={viewer}
          isAdmin={isAdmin}
          opUserId={opUserId}
          pathname={pathname}
          siteKey={siteKey}
        />
      ))}
    </div>
  );
}

export function DiscussionCounterPill({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
      <MessageSquare className="size-3.5" aria-hidden />
      <span>{count === 1 ? "1 reply" : `${count} replies`}</span>
    </span>
  );
}
