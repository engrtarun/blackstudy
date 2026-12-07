import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Clock,
  Edit3,
  Layers,
  PenSquare,
} from "lucide-react";
import {
  getArticleBySlug,
  getArticleSeriesParts,
  getFollowStateForAuthor,
  getRelatedArticles,
} from "@/db/article-queries";
import { extractArticleToc } from "@/lib/article-toc";
import { articleStatusMessage } from "@/lib/article-schedule";
import { resolveArticleSkin } from "@/lib/article-theme";
import { articleDescription } from "@/lib/agent-content";
import { getCurrentUser } from "@/lib/auth";
import { getAdminSession, getTurnstileSiteKey } from "@/lib/security";
import { getCommentTree } from "@/db/discussion-queries";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { ArticleEditorialCard } from "@/components/article/article-card";
import { ArticleActionPills } from "@/components/article/article-action-pills";
import { ArticleDiscussion } from "@/components/discussions/article-discussion";
import type { ThreadViewer } from "@/components/discussions/thread-tree";
import { ArticleToc } from "@/components/article/article-toc";
import { ReadingProgress } from "@/components/article/reading-progress";
import { FollowButton } from "@/components/profile/follow-button";
import { TiptapRenderer } from "@/components/tiptap-renderer";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { cn, formatDate, initials, readingTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) return { title: "Article not found" };

  const title = article.seoTitle || article.title;
  const description = articleDescription(article, 160);
  const canonical = article.canonicalUrl || `/articles/${article.slug}`;

  return {
    title,
    description,
    alternates: {
      canonical,
      // Advertise the plain-Markdown edition next to the canonical HTML URL.
      types: {
        "text/markdown": `/articles/${article.slug}/index.md`,
      },
    },
    openGraph: {
      title,
      description: description.slice(0, 200),
      type: "article",
      ...(article.coverImageUrl ? { images: [article.coverImageUrl] } : {}),
    },
  };
}

export default async function ArticleDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const article = await getArticleBySlug(slug, user?.id);
  if (!article) notFound();

  const isAuthor = Boolean(user && user.id === article.author.id);

  const [related, followState, seriesParts, commentThread, isAdmin, siteKey] = await Promise.all([
    getRelatedArticles(article.id, article.subjectId, 3),
    getFollowStateForAuthor(article.author.id, user?.id),
    article.seriesSlug
      ? getArticleSeriesParts(article.author.id, article.seriesSlug, user?.id)
      : Promise.resolve([]),
    getCommentTree({ targetType: "article", targetId: article.id }),
    getAdminSession(),
    getTurnstileSiteKey(),
  ]);

  const viewer: ThreadViewer = user
    ? {
        id: user.id,
        name: user.name,
        username: user.username,
        avatarUrl: user.avatarUrl,
        verifiedBadge: user.verifiedBadge,
      }
    : null;
  const currentSeriesIndex = seriesParts.findIndex((p) => p.id === article.id);
  const prevPart = currentSeriesIndex > 0 ? seriesParts[currentSeriesIndex - 1] : null;
  const nextPart =
    currentSeriesIndex >= 0 && currentSeriesIndex < seriesParts.length - 1
      ? seriesParts[currentSeriesIndex + 1]
      : null;
  const minutes = readingTime(article.content);
  const displayDate = article.publishedAt ?? article.createdAt;
  const { headings } = extractArticleToc(article.contentJson, article.content);
  const hasToc = headings.length >= 2;
  const skin = resolveArticleSkin({
    theme: article.theme,
    accent: article.accent,
    themeHex: article.themeHex,
    accentHex: article.accentHex,
    coverColor: article.coverColor,
    seed: article.slug,
  });
  const statusMessage = articleStatusMessage({
    status: article.status,
    scheduledFor: article.scheduledFor,
    rejectionReason: article.rejectionReason,
  });

  const siteBase = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const articleUrl = `${siteBase}/articles/${article.slug}`;
  const authorProfileUrl = `${siteBase}/u/${article.author.username}`;

  const coverSrc = article.coverImageUrl
    ? optimizeImageUrl(article.coverImageUrl, { width: 1360 })
    : null;
  const authorAvatar = article.author.avatarUrl
    ? optimizeImageUrl(article.author.avatarUrl, { width: 160, height: 160, face: true })
    : null;

  const articleJsonLd =
    article.status === "published"
      ? {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: (article.seoTitle || article.title).slice(0, 110),
          description: articleDescription(article),
          datePublished: article.publishedAt ?? article.createdAt,
          dateModified: article.updatedAt,
          mainEntityOfPage: articleUrl,
          url: articleUrl,
          inLanguage: "en-IN",
          isAccessibleForFree: true,
          ...(article.subject ? { articleSection: article.subject.name } : {}),
          ...(article.tags.length > 0 ? { keywords: article.tags.join(", ") } : {}),
          author: {
            "@type": "Person",
            name: article.author.name,
            url: authorProfileUrl,
            ...(authorAvatar
              ? { image: authorAvatar.startsWith("/") ? `${siteBase}${authorAvatar}` : authorAvatar }
              : {}),
          },
          publisher: {
            "@type": "Organization",
            name: "BlackStudy",
            url: `${siteBase}/`,
          },
          ...(coverSrc
            ? {
                image: coverSrc.startsWith("/") ? `${siteBase}${coverSrc}` : coverSrc,
              }
            : {}),
        }
      : null;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${siteBase}/` },
      { "@type": "ListItem", position: 2, name: "Articles", item: `${siteBase}/articles` },
      ...(article.subject
        ? [
            {
              "@type": "ListItem",
              position: 3,
              name: article.subject.name,
              item: `${siteBase}/subjects/${article.subject.slug}`,
            },
            { "@type": "ListItem", position: 4, name: article.title, item: articleUrl },
          ]
        : [{ "@type": "ListItem", position: 3, name: article.title, item: articleUrl }]),
    ],
  };

  return (
    <div className="relative px-5 py-8 md:px-10 md:py-12">
      <ReadingProgress targetId="article-reading-root" />

      {articleJsonLd ? (
        <script type="application/ld+json">
          {JSON.stringify(articleJsonLd).replace(/</g, "\\u003c")}
        </script>
      ) : null}
      <script type="application/ld+json">
        {JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c")}
      </script>

      <div className="mx-auto max-w-5xl">
        <nav aria-label="Breadcrumb" className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/articles"
              className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-paper"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              All articles
            </Link>
            {article.subject ? (
              <>
                <span aria-hidden className="text-line">
                  /
                </span>
                <Link
                  href={`/subjects/${article.subject.slug}`}
                  className="inline-flex min-h-10 items-center text-sm text-muted hover:text-paper"
                >
                  {article.subject.code} · {article.subject.name}
                </Link>
              </>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAuthor ? (
              <Link
                href={`/write?edit=${article.id}`}
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                <Edit3 className="size-3.5" aria-hidden />
                Edit article
              </Link>
            ) : null}
          </div>
        </nav>

        {statusMessage ? (
          <div className="mx-auto mt-6 max-w-3xl rounded-sm border border-[#6d4a25] bg-[#2b1f12] px-4 py-3 text-sm text-[#e7b37a]">
            {statusMessage}
          </div>
        ) : null}

        <article
          id="article-reading-root"
          className="article-skin -mx-5 mt-8 border-y border-line/70 px-5 py-8 md:-mx-10 md:px-10"
          style={
            {
              "--article-bg": skin.background,
              "--article-accent": skin.accentColor,
            } as CSSProperties
          }
        >
          <header className="mx-auto max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              {article.status !== "published" ? (
                <Badge tone="warning">{article.status}</Badge>
              ) : null}
              {article.subject ? (
                <Link href={`/subjects/${article.subject.slug}`}>
                  <Badge tone="lime">{article.subject.code}</Badge>
                </Link>
              ) : (
                <Badge>Study guide</Badge>
              )}
              {article.seriesTitle ? (
                <Badge tone="quiet">
                  <Layers className="size-3" aria-hidden />
                  {article.seriesTitle} · Part {article.seriesOrder ?? 1}
                </Badge>
              ) : null}
              {article.tags.map((tag) => (
                <Badge key={tag} tone="quiet">
                  #{tag}
                </Badge>
              ))}
            </div>

            <h1 className="mt-5 font-serif text-3xl leading-[1.06] tracking-[-0.025em] text-paper sm:text-5xl md:text-[3.25rem]">
              {article.title}
            </h1>

            {article.summary ? (
              <p className="mt-4 text-lg leading-relaxed text-muted md:text-xl">
                {article.summary}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-y border-line py-3">
              <Link
                href={`/u/${article.author.username}`}
                className="group flex items-center gap-3.5"
              >
                {authorAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={authorAvatar}
                    alt={article.author.name}
                    referrerPolicy="no-referrer"
                    className="size-11 rounded-full border border-line object-cover"
                  />
                ) : (
                  <span className="flex size-11 items-center justify-center rounded-full border border-line bg-forest font-mono text-xs text-lime">
                    {initials(article.author.name)}
                  </span>
                )}
                <div>
                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-paper group-hover:text-lime">
                    <span>{article.author.name}</span>
                    {article.author.verifiedBadge === 1 ? <VerifiedBadge size="xs" /> : null}
                  </p>
                  <p className="label text-muted">@{article.author.username}</p>
                </div>
              </Link>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
                <span className="label inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" aria-hidden />
                  {formatDate(displayDate, "long")}
                </span>
                <span className="label inline-flex items-center gap-1.5">
                  <Clock className="size-3.5" aria-hidden />
                  {minutes} min read
                </span>
                {!isAuthor ? (
                  <FollowButton
                    targetUserId={article.author.id}
                    targetUsername={article.author.username}
                    initialFollowing={followState.following}
                    initialFollowerCount={followState.followerCount}
                    viewerSignedIn={Boolean(user)}
                  />
                ) : null}
              </div>
            </div>

          </header>

          {seriesParts.length > 0 && article.seriesTitle ? (
            <section aria-label="Article series navigation" className="mx-auto mt-5 max-w-3xl">
              <details className="group rounded-sm border border-line bg-forest/45 px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm marker:hidden">
                  <span className="flex min-w-0 items-center gap-2">
                    <Layers className="size-4 shrink-0 text-lime" aria-hidden />
                    <span className="truncate text-paper">
                      Series · {article.seriesTitle}
                    </span>
                  </span>
                  <span className="label shrink-0 text-muted">
                    Part {currentSeriesIndex >= 0 ? currentSeriesIndex + 1 : article.seriesOrder ?? 1} of {seriesParts.length}
                  </span>
                  <ChevronDown
                    className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <ol className="mt-3 space-y-1.5 border-t border-line pt-3">
                  {seriesParts.map((part, idx) => {
                    const current = part.id === article.id;
                    return (
                      <li key={part.id}>
                        <Link
                          href={`/articles/${part.slug}`}
                          aria-current={current ? "page" : undefined}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-sm px-3 py-2 text-sm transition-colors",
                            current
                              ? "bg-card font-medium text-lime"
                              : "text-paper/85 hover:bg-card/50 hover:text-paper",
                          )}
                        >
                          <span className="truncate">
                            <span className="label mr-2 text-muted">
                              Part {part.seriesOrder ?? idx + 1}
                            </span>
                            {part.title}
                          </span>
                          {current ? (
                            <span className="label shrink-0 text-lime">Reading</span>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </details>
            </section>
          ) : null}

          {coverSrc ? (
            <figure className="mx-auto mt-6 max-w-3xl overflow-hidden rounded-lg border border-line bg-forest/45">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverSrc}
                alt={article.title}
                className="max-h-72 w-full bg-ink/40 object-contain"
              />
              {article.coverImageCredit ? (
                <figcaption className="border-t border-line px-4 py-2 text-center text-xs text-muted">
                  Cover: {article.coverImageCredit}
                </figcaption>
              ) : null}
            </figure>
          ) : null}

          <div
            className={cn(
              "mx-auto mt-8",
              hasToc
                ? "max-w-3xl xl:grid xl:max-w-5xl xl:grid-cols-[minmax(0,720px)_240px] xl:justify-between xl:gap-12"
                : "max-w-3xl",
            )}
          >
            <div className="min-w-0">
              {hasToc ? <ArticleToc headings={headings} variant="mobile" /> : null}
              <TiptapRenderer contentJson={article.contentJson} fallbackMarkdown={article.content} />
              {article.status === "published" ? (
                <ArticleActionPills
                  articleId={article.id}
                  slug={article.slug}
                  title={article.title}
                  subjectName={article.subject?.name ?? "Study Guide"}
                  subjectCode={article.subject?.code ?? "General"}
                  commentCount={commentThread.totalCount}
                  repostCount={article.repostCount}
                  viewerReposted={article.viewerReposted}
                  viewerSignedIn={Boolean(user)}
                  pathname={`/articles/${article.slug}`}
                  commentsHref="#discussion"
                  showLabels
                  className="mt-8 border-t border-line pt-5"
                />
              ) : null}
            </div>

            {hasToc ? (
              <div className="mt-8 min-w-0 xl:mt-0 xl:self-start">
                <div className="space-y-6 xl:sticky xl:top-24">
                  <ArticleToc headings={headings} variant="desktop" />
                </div>
              </div>
            ) : null}
          </div>
        </article>

        <div className="mx-auto mt-12 max-w-3xl space-y-6">
          {prevPart || nextPart ? (
            <nav aria-label="Series parts" className="grid gap-3 sm:grid-cols-2">
              {prevPart ? (
                <Link
                  href={`/articles/${prevPart.slug}`}
                  className="group rounded-lg border border-line bg-forest/40 p-4 transition-colors hover:border-paper/40 hover:bg-card/50"
                >
                  <p className="label inline-flex items-center gap-1.5 text-muted">
                    <ArrowLeft className="size-3.5" aria-hidden />
                    Previous part
                  </p>
                  <p className="mt-1 line-clamp-1 font-serif text-lg text-paper group-hover:text-lime">
                    {prevPart.title}
                  </p>
                </Link>
              ) : (
                <div />
              )}
              {nextPart ? (
                <Link
                  href={`/articles/${nextPart.slug}`}
                  className="group rounded-lg border border-line bg-forest/40 p-4 text-right transition-colors hover:border-paper/40 hover:bg-card/50"
                >
                  <p className="label inline-flex items-center gap-1.5 text-muted">
                    Next part
                    <ArrowRight className="size-3.5" aria-hidden />
                  </p>
                  <p className="mt-1 line-clamp-1 font-serif text-lg text-paper group-hover:text-lime">
                    {nextPart.title}
                  </p>
                </Link>
              ) : null}
            </nav>
          ) : null}

          <section
            aria-label="About the author"
            className="flex flex-col gap-5 rounded-lg border border-line bg-forest/45 p-6 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-4">
              <Link href={`/u/${article.author.username}`} className="shrink-0">
                {authorAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={authorAvatar}
                    alt={article.author.name}
                    referrerPolicy="no-referrer"
                    className="size-14 rounded-full border border-line object-cover"
                  />
                ) : (
                  <span className="flex size-14 items-center justify-center rounded-full border border-line bg-ink font-serif text-lg text-lime">
                    {initials(article.author.name)}
                  </span>
                )}
              </Link>
              <div className="min-w-0">
                <p className="eyebrow">Written by</p>
                <Link
                  href={`/u/${article.author.username}`}
                  className="mt-1 inline-flex items-center gap-1.5 font-serif text-xl text-paper hover:text-lime"
                >
                  <span>{article.author.name}</span>
                  {article.author.verifiedBadge === 1 ? <VerifiedBadge size="sm" /> : null}
                </Link>
                <p className="label text-muted">@{article.author.username}</p>
                {article.author.bio ? (
                  <p className="mt-2 text-sm leading-relaxed text-paper/85">
                    {article.author.bio}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              {!isAuthor ? (
                <FollowButton
                  targetUserId={article.author.id}
                  targetUsername={article.author.username}
                  initialFollowing={followState.following}
                  initialFollowerCount={followState.followerCount}
                  viewerSignedIn={Boolean(user)}
                />
              ) : null}
              <Link
                href={`/u/${article.author.username}`}
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                View profile
              </Link>
              <Link
                href={`/articles?author=${encodeURIComponent(article.author.username)}`}
                className={buttonStyles({ variant: "ghost", size: "sm" })}
              >
                More articles
              </Link>
            </div>
          </section>

          {article.subject ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-forest/35 p-5">
              <div className="flex items-center gap-3">
                <BookOpen className="size-5 shrink-0 text-lime" aria-hidden />
                <div>
                  <p className="label text-muted">Related subject library</p>
                  <p className="font-serif text-lg text-paper">
                    {article.subject.code} · {article.subject.name}
                  </p>
                </div>
              </div>
              <Link
                href={`/subjects/${article.subject.slug}`}
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                Open subject notes
              </Link>
            </div>
          ) : null}
        </div>

        <ArticleDiscussion
          articleId={article.id}
          articleAuthorId={article.author.id}
          thread={commentThread}
          viewer={viewer}
          isAdmin={isAdmin}
          pathname={`/articles/${article.slug}`}
          siteKey={siteKey ?? undefined}
        />

        {related.length > 0 ? (
          <section className="mt-14 border-t border-line pt-10">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <p className="eyebrow">Keep reading</p>
                <h2 className="mt-1 font-serif text-2xl text-paper md:text-3xl">
                  More from contributors
                </h2>
              </div>
              <Link href="/articles" className="text-sm text-lime hover:underline">
                All articles →
              </Link>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <ArticleEditorialCard
                  key={item.id}
                  article={item}
                  viewerId={user?.id}
                  compact
                />
              ))}
            </div>
          </section>
        ) : null}

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-8">
          <Link href="/articles" className={buttonStyles({ variant: "outline" })}>
            <ArrowLeft className="size-4" aria-hidden />
            Back to articles
          </Link>
          <Link href="/write" className={buttonStyles({ variant: "primary" })}>
            <PenSquare className="size-4" aria-hidden />
            Write your own article
          </Link>
        </div>
      </div>
    </div>
  );
}
