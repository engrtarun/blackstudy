import Link from "next/link";
import { Users } from "lucide-react";
import type { ArticleAuthorSummary, ArticleCollaboratorSummary } from "@/db/article-queries";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { FollowButton } from "@/components/profile/follow-button";
import { buttonStyles } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { initials } from "@/lib/utils";
import { AvatarCycle } from "@/components/ui/avatar-cycle";

/**
 * Full-width author / multi-author attribution block at the end of an article.
 * Adapts smoothly from a solo author card to a YouTube-style collaborative grid.
 */
export function ArticleContributorsCard({
  author,
  collaborators,
  isAuthor,
  viewerSignedIn,
  followState,
}: {
  author: ArticleAuthorSummary;
  collaborators: ArticleCollaboratorSummary[];
  isAuthor: boolean;
  viewerSignedIn: boolean;
  followState: { following: boolean; followerCount: number };
}) {
  const authorAvatar = author.avatarUrl
    ? optimizeImageUrl(author.avatarUrl, { width: 160, height: 160, face: true })
    : null;

  if (collaborators.length === 0) {
    return (
      <section
        aria-label="About the author"
        data-article-card-reveal
        className="article-panel flex flex-col gap-5 rounded-xl border p-6 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-4">
          <Link href={`/u/${author.username}`} className="shrink-0">
            {authorAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <AvatarCycle
                src={authorAvatar}
                secondarySrc={author.verifiedBadge === 1 && author.avatarUrlSecondary ? optimizeImageUrl(author.avatarUrlSecondary, { width: 160, height: 160, face: true }) : null}
                alt={author.name}
                className="size-14 rounded-full border border-paper/15"
              />
            ) : (
              <span className="flex size-14 items-center justify-center rounded-full border border-paper/15 bg-ink font-serif text-lg text-lime">
                {initials(author.name)}
              </span>
            )}
          </Link>
          <div className="min-w-0">
            <p className="eyebrow">Written by</p>
            <Link
              href={`/u/${author.username}`}
              className="mt-1 inline-flex items-center gap-1.5 font-serif text-xl text-paper hover:text-[var(--article-accent,var(--color-lime))]"
            >
              <span>{author.name}</span>
              {author.verifiedBadge === 1 ? <VerifiedBadge size="sm" /> : null}
            </Link>
            <p className="label text-muted">@{author.username}</p>
            {author.bio ? (
              <p className="mt-2 text-sm leading-relaxed text-paper/85">{author.bio}</p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {!isAuthor ? (
            <FollowButton
              targetUserId={author.id}
              targetUsername={author.username}
              initialFollowing={followState.following}
              initialFollowerCount={followState.followerCount}
              viewerSignedIn={viewerSignedIn}
            />
          ) : null}
          <Link
            href={`/u/${author.username}`}
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            View profile
          </Link>
          <Link
            href={`/articles?author=${encodeURIComponent(author.username)}`}
            className={buttonStyles({ variant: "ghost", size: "sm" })}
          >
            More articles
          </Link>
        </div>
      </section>
    );
  }

  const contributors = [
    { ...author, isLead: true as const },
    ...collaborators.map((collab) => ({ ...collab, isLead: false as const })),
  ];

  return (
    <section
      aria-label="About the collaborators"
      data-article-card-reveal
      className="article-panel rounded-xl border p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-paper/10 pb-4">
        <div className="flex items-center gap-3">
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-paper/15 bg-ink/40"
            style={{ color: "var(--article-accent, var(--color-lime))" }}
          >
            <Users className="size-4" aria-hidden />
          </span>
          <div>
            <p className="eyebrow" style={{ color: "var(--article-accent, var(--color-lime))" }}>
              Collaborative guide · {contributors.length} contributors
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Co-authored on BlackStudy — open any creator to see their articles and Collab tab.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isAuthor ? (
            <FollowButton
              targetUserId={author.id}
              targetUsername={author.username}
              initialFollowing={followState.following}
              initialFollowerCount={followState.followerCount}
              viewerSignedIn={viewerSignedIn}
            />
          ) : null}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {contributors.map((creator) => {
          const avatar = creator.avatarUrl
            ? optimizeImageUrl(creator.avatarUrl, { width: 144, height: 144, face: true })
            : null;
          return (
            <Link
              key={creator.id}
              href={creator.isLead ? `/u/${creator.username}` : `/u/${creator.username}?tab=collab`}
              className="group flex items-start gap-3.5 rounded-lg border border-paper/10 bg-ink/25 p-3.5 transition-colors hover:border-paper/25 hover:bg-ink/40"
            >
              {avatar ? (
                <AvatarCycle
                  src={avatar}
                  secondarySrc={creator.verifiedBadge === 1 && creator.avatarUrlSecondary ? optimizeImageUrl(creator.avatarUrlSecondary, { width: 144, height: 144, face: true }) : null}
                  alt={creator.name}
                  className="size-11 shrink-0 rounded-full border border-paper/15"
                />
              ) : (
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-paper/15 bg-ink font-mono text-xs text-lime">
                  {initials(creator.name)}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-paper group-hover:text-[var(--article-accent,var(--color-lime))]">
                    <span className="truncate">{creator.name}</span>
                    {creator.verifiedBadge === 1 ? <VerifiedBadge size="xs" /> : null}
                  </p>
                  <span
                    className="shrink-0 rounded-full border border-paper/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em]"
                    style={{
                      color: creator.isLead ? "var(--article-accent, var(--color-lime))" : undefined,
                    }}
                  >
                    {creator.isLead ? "Lead" : "Co-author"}
                  </span>
                </div>
                <p className="label text-muted">@{creator.username}</p>
                {creator.bio ? (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-paper/75">
                    {creator.bio}
                  </p>
                ) : null}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
