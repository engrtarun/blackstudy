import Link from "next/link";
import { Clock, Edit3 } from "lucide-react";
import type { PublicArticle } from "@/db/article-queries";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { resolveArticleSkin } from "@/lib/article-theme";
import { Badge } from "@/components/ui/badge";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { ArticleActionPills } from "@/components/article/article-action-pills";
import { cn, formatDate, initials, readingTime } from "@/lib/utils";

/**
 * Shared visual article card used on `/articles`, `/u/[username]`, and related
 * reading shelves without nesting anchor elements.
 */
export function ArticleEditorialCard({
  article,
  viewerId,
  viewerSignedIn,
  pathname = "/articles",
  showAuthor = true,
  compact = false,
  className,
}: {
  article: PublicArticle;
  viewerId?: string | null;
  viewerSignedIn?: boolean;
  pathname?: string;
  showAuthor?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const signedIn = viewerSignedIn ?? Boolean(viewerId);
  const minutes = readingTime(article.content);
  const displayDate = article.publishedAt ?? article.createdAt;
  const coverSrc = article.coverImageUrl
    ? optimizeImageUrl(article.coverImageUrl, { width: compact ? 640 : 840 })
    : null;
  const authorAvatar = article.author.avatarUrl
    ? optimizeImageUrl(article.author.avatarUrl, { width: 80, height: 80, face: true })
    : null;
  const isOwner = Boolean(viewerId && viewerId === article.author.id);
  // Each card takes its own cover's tint, the way a video page colours the
  // panel under the thumbnail. `auto` falls back to the slug skin when the
  // cover colour is missing, so old rows still render.
  const skin = resolveArticleSkin({
    theme: article.theme,
    accent: article.accent,
    themeHex: article.themeHex,
    accentHex: article.accentHex,
    coverColor: article.coverColor,
    seed: article.slug,
  });

  return (
    <article
      className={cn(
        "group flex flex-col overflow-hidden rounded-lg border border-line transition-colors duration-150 hover:border-paper/30",
        className,
      )}
      style={{ backgroundColor: skin.background }}
    >
      <Link
        href={`/articles/${article.slug}`}
        className="relative block aspect-[16/9] overflow-hidden border-b border-line bg-ink"
      >
        {coverSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverSrc}
            alt={article.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="dot-grid flex h-full w-full flex-col justify-between bg-forest/70 p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="label text-lime">
                {article.subject ? article.subject.code : "Study Guide"}
              </span>
              <span className="h-px w-10 bg-lime/50" aria-hidden />
            </div>
            <p className="line-clamp-3 font-serif text-xl leading-snug text-paper/85">
              {article.title}
            </p>
          </div>
        )}
      </Link>

      <div className={cn("flex flex-1 flex-col justify-between", compact ? "p-4" : "p-5")}>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {article.status !== "published" ? (
              <Badge tone="warning">{article.status}</Badge>
            ) : null}
            <Badge tone={article.subject ? "lime" : "neutral"}>
              {article.subject ? article.subject.code : "General"}
            </Badge>
            {article.seriesTitle ? (
              <Badge tone="quiet">
                Part {article.seriesOrder ?? 1} · {article.seriesTitle}
              </Badge>
            ) : null}
            <span className="label inline-flex items-center gap-1 text-muted">
              <Clock className="size-3" aria-hidden />
              {minutes} min read
            </span>
          </div>

          <h3
            className={cn(
              "mt-3 font-serif leading-snug text-paper transition-colors group-hover:text-lime",
              compact ? "line-clamp-2 text-lg" : "line-clamp-2 text-[1.35rem]",
            )}
          >
            <Link href={`/articles/${article.slug}`} className="focus-visible:outline-none">
              {article.title}
            </Link>
          </h3>

          {article.summary ? (
            <p
              className={cn(
                "mt-2 text-sm leading-relaxed text-muted",
                compact ? "line-clamp-2" : "line-clamp-3",
              )}
            >
              {article.summary}
            </p>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5 text-xs text-muted">
          {showAuthor ? (
            <Link
              href={`/u/${article.author.username}`}
              className="inline-flex min-w-0 items-center gap-2 hover:text-paper"
            >
              {authorAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={authorAvatar}
                  alt={article.author.name}
                  referrerPolicy="no-referrer"
                  className="size-6 shrink-0 rounded-full border border-line object-cover"
                />
              ) : (
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-line bg-ink font-mono text-[0.6rem] text-lime">
                  {initials(article.author.name)}
                </span>
              )}
              <span className="truncate font-medium text-paper/90">
                {article.author.name}
              </span>
              {article.author.verifiedBadge === 1 ? <VerifiedBadge size="xs" /> : null}
              <span className="label hidden truncate text-muted sm:inline">
                @{article.author.username}
              </span>
            </Link>
          ) : (
            <span className="label">{formatDate(displayDate)}</span>
          )}

          <div className="flex items-center gap-3">
            {showAuthor ? (
              <span className="label">{formatDate(displayDate)}</span>
            ) : null}
            {isOwner ? (
              <Link href={`/write?edit=${article.id}`} className="inline-flex items-center gap-1 text-lime hover:underline">
                <Edit3 className="size-3" aria-hidden />
                Edit
              </Link>
            ) : null}
          </div>
        </div>

        {article.status === "published" ? (
          <ArticleActionPills
            articleId={article.id}
            slug={article.slug}
            title={article.title}
            subjectName={article.subject?.name ?? "Study Guide"}
            subjectCode={article.subject?.code ?? "General"}
            commentCount={article.commentCount}
            repostCount={article.repostCount}
            viewerReposted={article.viewerReposted}
            viewerSignedIn={signedIn}
            pathname={pathname}
            className="mt-3 pt-1"
          />
        ) : null}
      </div>
    </article>
  );
}
