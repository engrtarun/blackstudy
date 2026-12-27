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
import { isHexColor } from "@/lib/article-color";
import { resolveArticleSkin } from "@/lib/article-theme";
import { articleDescription } from "@/lib/agent-content";
import { getCurrentUser } from "@/lib/auth";
import { getAdminSession, getTurnstileSiteKey } from "@/lib/security";
import { getCommentTree } from "@/db/discussion-queries";
import { parseCoverGalleryJson } from "@/lib/cover-gallery";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { ArticleEditorialCard } from "@/components/article/article-card";
import { ArticleActionPills } from "@/components/article/article-action-pills";
import { ArticleCollaboratorsByline } from "@/components/article/article-collaborators";
import { ArticleContributorsCard } from "@/components/article/article-contributors-card";
import { ArticleCoverGallery } from "@/components/article/article-cover-gallery";
import { ArticleMotionLayer } from "@/components/article/article-gsap-layer";
import { SummaryWithLinkPills } from "@/components/article/link-pill";
import { ArticleDiscussion } from "@/components/discussions/article-discussion";
import type { ThreadViewer } from "@/components/discussions/thread-tree";
import { ArticleToc } from "@/components/article/article-toc";
import { ReadingProgress } from "@/components/article/reading-progress";
import { FollowButton } from "@/components/profile/follow-button";
import { TiptapRenderer } from "@/components/tiptap-renderer";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { MAX_ARTICLE_TAGS } from "@/lib/validation/articles";
import { cn, formatDate, readingTime } from "@/lib/utils";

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
        avatarUrlSecondary: user.verifiedBadge ? user.avatarUrlSecondary : null,
        verifiedBadge: user.verifiedBadge,
        yellowBadge: user.yellowBadge,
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
    coverImageUrl: article.coverImageUrl,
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

  const covers = parseCoverGalleryJson(
    article.coverGalleryJson,
    article.coverImageUrl,
    article.coverImageCredit,
  );
  const primaryCoverUrl = covers[0]?.url ?? article.coverImageUrl;
  const coverSrc = primaryCoverUrl
    ? optimizeImageUrl(primaryCoverUrl, { width: 1360 })
    : null;
  const authorAvatar = article.author.avatarUrl
    ? optimizeImageUrl(article.author.avatarUrl, { width: 160, height: 160, face: true })
    : null;

  const visibleTags = article.tags.slice(0, MAX_ARTICLE_TAGS);
  const contributors = [article.author, ...article.collaborators];
  const safeBg = isHexColor(skin.background) ? skin.background : "#101512";
  const safeSidebarBg = isHexColor(skin.sidebarBackground) ? skin.sidebarBackground : "#0f1411";
  const safeAccent = isHexColor(skin.accentColor) ? skin.accentColor : "#c8f169";
  const safeWordmarkTop = isHexColor(skin.wordmarkTop) ? skin.wordmarkTop : "#dcfa86";
  const safeWordmarkMid = isHexColor(skin.wordmarkMid) ? skin.wordmarkMid : "#a7d34a";
  const safeWordmarkBot = isHexColor(skin.wordmarkBot) ? skin.wordmarkBot : "#6d8f29";
  const safeWordmarkGlow = /^rgba\(\d{1,3},\s*\d{1,3},\s*\d{1,3},\s*0?\.\d+\)$/.test(skin.wordmarkGlow)
    ? skin.wordmarkGlow
    : "rgba(200, 241, 105, 0.24)";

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
          ...(visibleTags.length > 0 ? { keywords: visibleTags.join(", ") } : {}),
          author:
            contributors.length > 1
              ? contributors.map((creator) => ({
                  "@type": "Person",
                  name: creator.name,
                  url: `${siteBase}/u/${creator.username}`,
                }))
              : {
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
    <div
      id="article-page-root"
      className="article-skin relative min-h-[calc(100dvh-3.5rem)] w-full overflow-x-clip px-5 py-8 transition-colors duration-300 md:px-10 md:py-12"
      style={
        {
          "--article-bg": skin.background,
          "--article-accent": skin.accentColor,
        } as CSSProperties
      }
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[32rem]"
        style={{
          background:
            "radial-gradient(ellipse 75% 60% at 50% 0%, color-mix(in oklab, var(--article-accent, var(--color-lime)) 10%, transparent), transparent 72%)",
        }}
      />
      <style>{`[data-site-root]:has(#article-page-root){--article-bg:${safeBg};--article-sidebar-bg:${safeSidebarBg};--article-accent:${safeAccent};--article-wordmark-top:${safeWordmarkTop};--article-wordmark-mid:${safeWordmarkMid};--article-wordmark-bot:${safeWordmarkBot};--article-wordmark-glow:${safeWordmarkGlow};--color-forest:color-mix(in oklab,${safeBg} 84%,#f1f0e8 5%);--color-card:color-mix(in oklab,${safeBg} 76%,#f1f0e8 7%);--color-line:color-mix(in oklab,${safeBg} 68%,#f1f0e8 16%);background-color:${safeBg};}[data-site-root]:has(#article-page-root) aside.site-sidebar-rail{background-color:${safeSidebarBg};border-color:var(--color-line);}[data-site-root]:has(#article-page-root) aside.site-sidebar-rail [aria-current="page"]{background-color:var(--color-card);}[data-site-root]:has(#article-page-root) aside.site-sidebar-rail .text-lime,[data-site-root]:has(#article-page-root) aside.site-sidebar-rail [aria-current="page"] svg{color:${safeAccent};}[data-site-root]:has(#article-page-root) aside.site-sidebar-rail .bg-lime,[data-site-root]:has(#article-page-root) aside.site-sidebar-rail [aria-current="page"] .bg-lime{background-color:${safeAccent};}[data-site-root]:has(#article-page-root) aside.site-sidebar-rail .border-lime{border-color:${safeAccent};}[data-site-root]:has(#article-page-root) footer.site-footer-surface{background-color:${safeBg};}[data-site-root]:has(#article-page-root) footer.site-footer-surface .giant-wordmark{background-image:linear-gradient(180deg,${safeWordmarkTop} 0%,${safeWordmarkMid} 55%,${safeWordmarkBot} 100%);filter:drop-shadow(0 12px 26px ${safeWordmarkGlow});}`}</style>
      <ReadingProgress targetId="article-reading-root" />
      <ArticleMotionLayer key={article.slug} rootId="article-page-root" accentColor={safeAccent} />

      {articleJsonLd ? (
        <script type="application/ld+json">
          {JSON.stringify(articleJsonLd).replace(/</g, "\\u003c")}
        </script>
      ) : null}
      <script type="application/ld+json">
        {JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c")}
      </script>

      <div className="relative z-10 mx-auto max-w-5xl">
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
          <div
            className={
              article.status === "draft"
                ? "mx-auto mt-6 max-w-3xl rounded-sm border border-lime/40 bg-lime/10 px-4 py-3 text-sm text-paper"
                : "mx-auto mt-6 max-w-3xl rounded-sm border border-[#6d4a25] bg-[#2b1f12] px-4 py-3 text-sm text-[#e7b37a]"
            }
          >
            {statusMessage}
          </div>
        ) : null}

        <article id="article-reading-root" className="mt-7">
          <header className="mx-auto max-w-3xl">
            <div data-article-hero-el className="flex flex-wrap items-center gap-2">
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
            </div>

            {visibleTags.length > 0 ? (
              <div data-article-hero-el className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
                {visibleTags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/articles?q=${encodeURIComponent(tag)}`}
                    className="article-tag-link inline-flex items-baseline opacity-90 transition-opacity hover:underline hover:opacity-100"
                  >
                    <span className="mr-0.5 font-normal opacity-50" aria-hidden>
                      #
                    </span>
                    <span>{tag}</span>
                  </Link>
                ))}
              </div>
            ) : null}

            <h1
              data-article-hero-el
              className="mt-4 font-serif text-3xl leading-[1.06] tracking-[-0.025em] text-paper sm:text-5xl md:text-[3.25rem]"
            >
              {article.title}
            </h1>

            {article.summary ? (
              <p data-article-hero-el className="mt-4 text-lg leading-relaxed text-muted md:text-xl">
                <SummaryWithLinkPills text={article.summary} />
              </p>
            ) : null}

            <div
              data-article-hero-el
              className="mt-6 flex flex-wrap items-center justify-between gap-4 border-y border-paper/12 py-3.5"
            >
              <ArticleCollaboratorsByline
                author={article.author}
                collaborators={article.collaborators}
              />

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
              <details className="article-panel group rounded-lg border px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm marker:hidden">
                  <span className="flex min-w-0 items-center gap-2">
                    <Layers
                      className="size-4 shrink-0"
                      style={{ color: "var(--article-accent, var(--color-lime))" }}
                      aria-hidden
                    />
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
                <ol className="mt-3 space-y-1.5 border-t border-paper/10 pt-3">
                  {seriesParts.map((part, idx) => {
                    const current = part.id === article.id;
                    return (
                      <li key={part.id}>
                        <Link
                          href={`/articles/${part.slug}`}
                          aria-current={current ? "page" : undefined}
                          style={current ? { color: "var(--article-accent, var(--color-lime))" } : undefined}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-sm px-3 py-2 text-sm transition-colors",
                            current
                              ? "bg-paper/10 font-medium"
                              : "text-paper/85 hover:bg-paper/5 hover:text-paper",
                          )}
                        >
                          <span className="truncate">
                            <span className="label mr-2 text-muted">
                              Part {part.seriesOrder ?? idx + 1}
                            </span>
                            {part.title}
                          </span>
                          {current ? (
                            <span className="label shrink-0">Reading</span>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </details>
            </section>
          ) : null}

          <ArticleCoverGallery covers={covers} title={article.title} />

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
                  authorName={article.author.name}
                  authorUsername={article.author.username}
                  commentCount={commentThread.totalCount}
                  repostCount={article.repostCount}
                  viewerReposted={article.viewerReposted}
                  viewerQuoteNote={article.viewerQuoteNote}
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
            <nav aria-label="Series parts" data-article-card-reveal className="grid gap-3 sm:grid-cols-2">
              {prevPart ? (
                <Link
                  href={`/articles/${prevPart.slug}`}
                  className="article-panel group rounded-lg border p-4 transition-colors hover:border-paper/40"
                >
                  <p className="label inline-flex items-center gap-1.5 text-muted">
                    <ArrowLeft className="size-3.5" aria-hidden />
                    Previous part
                  </p>
                  <p className="mt-1 line-clamp-1 font-serif text-lg text-paper group-hover:text-[var(--article-accent,var(--color-lime))]">
                    {prevPart.title}
                  </p>
                </Link>
              ) : (
                <div />
              )}
              {nextPart ? (
                <Link
                  href={`/articles/${nextPart.slug}`}
                  className="article-panel group rounded-lg border p-4 text-right transition-colors hover:border-paper/40"
                >
                  <p className="label inline-flex items-center gap-1.5 text-muted">
                    Next part
                    <ArrowRight className="size-3.5" aria-hidden />
                  </p>
                  <p className="mt-1 line-clamp-1 font-serif text-lg text-paper group-hover:text-[var(--article-accent,var(--color-lime))]">
                    {nextPart.title}
                  </p>
                </Link>
              ) : null}
            </nav>
          ) : null}

          <ArticleContributorsCard
            author={article.author}
            collaborators={article.collaborators}
            isAuthor={isAuthor}
            viewerSignedIn={Boolean(user)}
            followState={followState}
          />

          {article.subject ? (
            <div
              data-article-card-reveal
              className="article-panel-subtle flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5"
            >
              <div className="flex items-center gap-3">
                <BookOpen
                  className="size-5 shrink-0"
                  style={{ color: "var(--article-accent, var(--color-lime))" }}
                  aria-hidden
                />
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
          <section data-article-card-reveal className="mt-14 border-t border-paper/12 pt-10">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <p className="eyebrow">Keep reading</p>
                <h2 className="mt-1 font-serif text-2xl text-paper md:text-3xl">
                  More from contributors
                </h2>
              </div>
              <Link
                href="/articles"
                style={{ color: "var(--article-accent, var(--color-lime))" }}
                className="text-sm hover:underline"
              >
                All articles →
              </Link>
            </div>
            <div data-article-related-grid className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-paper/12 pt-8">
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
