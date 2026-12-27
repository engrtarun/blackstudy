import type { CSSProperties } from "react";
import Link from "next/link";
import { Clock, Edit3, Images } from "lucide-react";
import type { PublicArticle } from "@/db/article-queries";
import { parseCoverGalleryJson } from "@/lib/cover-gallery";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { resolveArticleSkin } from "@/lib/article-theme";
import { Badge } from "@/components/ui/badge";
import { AuthorBadge } from "@/components/ui/author-badge";
import { ArticleActionPills } from "@/components/article/article-action-pills";
import { cn, formatDate, initials, readingTime } from "@/lib/utils";
import { AvatarCycle } from "@/components/ui/avatar-cycle";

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
  const covers = parseCoverGalleryJson(
    article.coverGalleryJson,
    article.coverImageUrl,
    article.coverImageCredit,
  );
  const primaryCover = covers[0] ?? null;
  const coverSrc = primaryCover ? optimizeImageUrl(primaryCover.url, { width: compact ? 640 : 840 }) : null;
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
    coverImageUrl: article.coverImageUrl,
    seed: article.slug,
  });

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-lg border border-line bg-forest/50 transition-colors duration-150 hover:border-paper/25 hover:bg-card/85",
        className,
      )}
      style={
        {
          "--card-skin-bg": skin.background,
          // The resolved hex (not the theme keyword): `auto` is not a valid CSS
          // colour, so passing it left every card hairline transparent.
          "--card-skin-accent": skin.accentColor,
        } as CSSProperties
      }
    >
      {/* Subtle per-article editorial hairline instead of loud full-card tint */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[2px] opacity-75 transition-opacity group-hover:opacity-100"
        style={{ backgroundColor: skin.accentColor }}
      />
      <Link
        href={`/articles/${article.slug}`}
        className="relative block aspect-[16/9] overflow-hidden border-b border-line bg-ink"
      >
        {coverSrc ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={coverSrc}
              alt={article.title}
              loading="lazy"
              style={
                primaryCover
                  ? {
                      objectPosition: `${primaryCover.focusX}% ${primaryCover.focusY}%`,
                      transform: primaryCover.zoom > 1.01 ? `scale(${primaryCover.zoom})` : undefined,
                      transformOrigin: `${primaryCover.focusX}% ${primaryCover.focusY}%`,
                    }
                  : undefined
              }
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            />
            {covers.length > 1 ? (
              <span className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-paper/15 bg-ink/75 px-2 py-0.5 font-mono text-[10px] text-paper backdrop-blur-xs">
                <Images className="size-3 text-lime" aria-hidden />
                {covers.length}
              </span>
            ) : null}
          </>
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

      <div className={cn("flex flex-1 flex-col justify-between", compact ? "p-3.5 sm:p-4" : "p-4 sm:p-5")}>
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
              "mt-2.5 font-serif leading-snug text-paper transition-colors group-hover:text-lime sm:mt-3",
              compact ? "line-clamp-2 text-base sm:text-lg" : "line-clamp-2 text-[1.12rem] sm:text-[1.32rem]",
            )}
          >
            <Link href={`/articles/${article.slug}`} className="focus-visible:outline-none">
              {article.title}
            </Link>
          </h3>

          {article.summary ? (
            <p
              className={cn(
                "mt-1.5 text-[13px] leading-relaxed text-muted sm:mt-2 sm:text-sm",
                compact ? "line-clamp-2" : "line-clamp-2 sm:line-clamp-3",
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
              {article.collaborators.length > 0 ? (
                <span className="flex shrink-0 items-center -space-x-2">
                  {[article.author, ...article.collaborators].slice(0, 4).map((creator, idx) => {
                    const src = creator.avatarUrl
                      ? optimizeImageUrl(creator.avatarUrl, { width: 80, height: 80, face: true })
                      : null;
                    return src ? (
                      <AvatarCycle
                        key={creator.id}
                        src={src}
                        secondarySrc={creator.verifiedBadge === 1 && creator.avatarUrlSecondary ? optimizeImageUrl(creator.avatarUrlSecondary, { width: 80, height: 80, face: true }) : null}
                        alt={creator.name}
                        className="size-6 shrink-0 rounded-full ring-2 ring-[var(--card-skin-bg,var(--color-ink))]"
                      />
                    ) : (
                      <span
                        key={creator.id}
                        style={{ zIndex: 5 - idx }}
                        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ink font-mono text-[0.58rem] text-lime ring-2 ring-[var(--card-skin-bg,var(--color-ink))]"
                      >
                        {initials(creator.name)}
                      </span>
                    );
                  })}
                </span>
              ) : authorAvatar ? (
                <AvatarCycle
                  src={authorAvatar}
                  secondarySrc={article.author.verifiedBadge === 1 && article.author.avatarUrlSecondary ? optimizeImageUrl(article.author.avatarUrlSecondary, { width: 80, height: 80, face: true }) : null}
                  alt={article.author.name}
                  className="size-6 shrink-0 rounded-full border border-line"
                />
              ) : (
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-line bg-ink font-mono text-[0.6rem] text-lime">
                  {initials(article.author.name)}
                </span>
              )}
              <span className="truncate font-medium text-paper/90">
                {article.author.name}
                {article.collaborators.length > 0 ? ` + ${article.collaborators.length}` : ""}
              </span>
              <AuthorBadge
                verified={article.author.verifiedBadge}
                yellow={article.author.yellowBadge}
                size="xs"
              />
              {article.collaborators.length === 0 ? (
                <span className="label hidden truncate text-muted sm:inline">
                  @{article.author.username}
                </span>
              ) : null}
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
            authorName={article.author.name}
            authorUsername={article.author.username}
            commentCount={article.commentCount}
            repostCount={article.repostCount}
            viewerReposted={article.viewerReposted}
            viewerQuoteNote={article.viewerQuoteNote}
            viewerSignedIn={signedIn}
            pathname={pathname}
            className="mt-3 pt-1"
          />
        ) : null}
      </div>
    </article>
  );
}
