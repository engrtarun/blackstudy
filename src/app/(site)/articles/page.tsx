import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { ArrowRight, Clock, Edit3, PenSquare, Search } from "lucide-react";
import {
  getFeaturedArticle,
  getPublishedArticleSubjects,
  listArticles,
  type PublicArticle,
} from "@/db/article-queries";
import { getSubjectsForSelect } from "@/db/queries";
import { getCurrentUser } from "@/lib/auth";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { ArticleEditorialCard } from "@/components/article/article-card";
import { ArticleActionPills } from "@/components/article/article-action-pills";
import { DiarySection } from "@/components/diary/diary-section";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState, Eyebrow } from "@/components/ui/section";
import { libraryMetadata } from "@/lib/seo/metadata";
import { AuthorBadge } from "@/components/ui/author-badge";
import { AvatarCycle } from "@/components/ui/avatar-cycle";
import { resolveArticleSkin } from "@/lib/article-theme";
import { COURSE_SELECTION_COOKIE, parseCourseId } from "@/lib/course-selection-cookie";
import { matchesSelectedCourse, prioritizeByCourse } from "@/lib/feed-course-order";
import { cn, formatDate, initials, readingTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  return libraryMetadata({
    basePath: "/articles",
    title: "Articles",
    description:
      "Community study guides, notes, tutorials and visual explainers written by students.",
    searchParams: await searchParams,
  });
}

function articlesHref(
  params: Record<string, string | undefined>,
  overrides: Record<string, string | undefined> = {},
) {
  const merged = { ...params, ...overrides };
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value) sp.set(key, value);
  }
  const qs = sp.toString();
  return qs ? `/articles?${qs}` : "/articles";
}

function FeaturedLeadCard({
  article,
  viewerId,
}: {
  article: PublicArticle;
  viewerId?: string | null;
}) {
  const minutes = readingTime(article.content);
  const displayDate = article.publishedAt ?? article.createdAt;
  const coverSrc = article.coverImageUrl
    ? optimizeImageUrl(article.coverImageUrl, { width: 1200 })
    : null;
  const authorAvatar = article.author.avatarUrl
    ? optimizeImageUrl(article.author.avatarUrl, { width: 96, height: 96, face: true })
    : null;
  const isOwner = Boolean(viewerId && viewerId === article.author.id);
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
      className="group grid overflow-hidden rounded-lg border border-line lg:grid-cols-[1.2fr_1fr]"
      style={{ backgroundColor: skin.background }}
    >
      <Link
        href={`/articles/${article.slug}`}
        className="relative block aspect-[16/10] overflow-hidden border-b border-line bg-ink lg:aspect-auto lg:min-h-[340px] lg:border-b-0 lg:border-r"
      >
        {coverSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverSrc}
            alt={article.title}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="dot-grid flex h-full w-full flex-col justify-between bg-ink/80 p-7 md:p-9">
            <div className="flex items-center justify-between">
              <span className="label text-lime">
                {article.subject ? `${article.subject.code} · ${article.subject.name}` : "Featured study guide"}
              </span>
              <span className="h-px w-14 bg-lime/60" aria-hidden />
            </div>
            <p className="font-serif text-2xl leading-tight text-paper/90 md:text-3xl">
              {article.title}
            </p>
          </div>
        )}
      </Link>

      <div className="flex flex-col justify-between p-6 md:p-8">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Eyebrow className="text-lime">Featured guide</Eyebrow>
            <span aria-hidden className="text-line">·</span>
            <Badge tone={article.subject ? "lime" : "neutral"}>
              {article.subject ? article.subject.code : "Community"}
            </Badge>
            <span className="label inline-flex items-center gap-1 text-muted">
              <Clock className="size-3" aria-hidden />
              {minutes} min read
            </span>
          </div>

          <h2 className="mt-4 font-serif text-2xl leading-[1.12] tracking-[-0.02em] text-paper transition-colors group-hover:text-lime md:text-4xl">
            <Link href={`/articles/${article.slug}`}>{article.title}</Link>
          </h2>

          <p className="mt-3.5 text-base leading-relaxed text-muted">
            {article.summary}
          </p>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
          <Link
            href={`/u/${article.author.username}`}
            className="inline-flex items-center gap-3 hover:opacity-90"
          >
            {authorAvatar ? (
              <AvatarCycle
                src={authorAvatar}
                secondarySrc={
                  article.author.verifiedBadge === 1 && article.author.avatarUrlSecondary
                    ? optimizeImageUrl(article.author.avatarUrlSecondary, { width: 96, height: 96, face: true })
                    : null
                }
                alt={article.author.name}
                className="size-10 rounded-full border border-line"
              />
            ) : (
              <span className="flex size-10 items-center justify-center rounded-full border border-line bg-ink font-mono text-xs text-lime">
                {initials(article.author.name)}
              </span>
            )}
            <div>
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-paper">
                <span>{article.author.name}</span>
                <AuthorBadge
                  verified={article.author.verifiedBadge}
                  yellow={article.author.yellowBadge}
                  size="xs"
                />
              </p>
              <p className="label text-muted">
                @{article.author.username} · {formatDate(displayDate)}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-4">
            {isOwner ? (
              <Link
                href={`/write?edit=${article.id}`}
                className="inline-flex items-center gap-1 text-xs text-lime hover:underline"
              >
                <Edit3 className="size-3.5" aria-hidden />
                Edit
              </Link>
            ) : (
              <Link
                href={`/articles/${article.slug}`}
                className="inline-flex items-center gap-1 text-sm font-medium text-lime hover:underline"
              >
                Read guide
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            )}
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
            viewerSignedIn={Boolean(viewerId)}
            pathname="/articles"
            showLabels
            className="mt-4"
          />
        ) : null}
      </div>
    </article>
  );
}

export default async function ArticlesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : undefined;
  const subject = typeof sp.subject === "string" ? sp.subject.trim() : undefined;
  const author = typeof sp.author === "string" ? sp.author.trim() : undefined;
  const mine = sp.mine === "1";
  const view =
    sp.view === "quick" || sp.view === "discussed" ? sp.view : undefined;
  const sort = sp.sort === "oldest" ? "oldest" : "newest";
  const page = typeof sp.page === "string" ? Number.parseInt(sp.page, 10) || 1 : 1;
  const diaryNotice = typeof sp.diary === "string" ? sp.diary : undefined;

  const [user, cookieStore] = await Promise.all([getCurrentUser(), cookies()]);
  const selectedCourse = parseCourseId(cookieStore.get(COURSE_SELECTION_COOKIE)?.value);
  const showFeaturedSpotlight =
    !q && !subject && !author && !(mine && user) && !view && sort === "newest" && page === 1;

  const [featuredCandidate, subjects, activeTopics] = await Promise.all([
    showFeaturedSpotlight ? getFeaturedArticle(user?.id) : Promise.resolve(null),
    getSubjectsForSelect(),
    getPublishedArticleSubjects(),
  ]);

  const data = await listArticles({
    q,
    subject,
    author,
    mineUserId: mine && user ? user.id : undefined,
    viewerUserId: user?.id,
    excludeId: featuredCandidate?.id,
    sort,
    page,
    pageSize: view ? 36 : 12,
  });

  // Course-aware ordering + reading-time / discussion sort views
  const programmeBySlug = new Map(subjects.map((s) => [s.slug, s.programme]));
  let displayItems = prioritizeByCourse(data.items, selectedCourse, (article) =>
    matchesSelectedCourse(
      article.subject ? programmeBySlug.get(article.subject.slug) : undefined,
      selectedCourse,
    ),
  );
  if (view === "quick") {
    displayItems = displayItems.filter((article) => readingTime(article.content) <= 5);
  } else if (view === "discussed") {
    displayItems = [...displayItems].sort(
      (a, b) => (b.commentCount + b.repostCount) - (a.commentCount + a.repostCount),
    );
  }

  const activeParams = {
    q,
    subject,
    author,
    mine: mine && user ? "1" : undefined,
    view,
    sort: sort !== "newest" ? sort : undefined,
  };

  const visibleTotal = data.total + (featuredCandidate ? 1 : 0);

  return (
    <>
      <section className="border-b border-line px-5 py-9 md:px-10 md:py-12">
        <div className="mx-auto max-w-7xl space-y-6">
          <Breadcrumbs items={[{ name: "BlackStudy", href: "/" }, { name: "Articles" }]} />
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-3">
                <Eyebrow>BlackStudy journal</Eyebrow>
                {visibleTotal > 0 ? (
                  <span className="label text-muted">
                    {visibleTotal} published {visibleTotal === 1 ? "guide" : "guides"}
                  </span>
                ) : null}
              </div>
              <h1 className="mt-3 font-serif text-4xl leading-[1.04] tracking-[-0.02em] text-paper md:text-6xl">
                Articles
              </h1>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Visual study guides, code walkthroughs, tables and exam notes written by students.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(["newest", "oldest"] as const).map((option) => {
                const label = option === "newest" ? "Latest" : "Oldest";
                const active = !view && sort === option;
                return (
                  <Link
                    key={option}
                    href={articlesHref(activeParams, {
                      view: undefined,
                      sort: option === "newest" ? undefined : option,
                      page: undefined,
                    })}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "border-lime/40 bg-card text-lime"
                        : "border-line bg-forest/60 text-muted hover:text-paper",
                    )}
                  >
                    {label}
                  </Link>
                );
              })}
              <Link
                href={articlesHref(activeParams, {
                  view: view === "quick" ? undefined : "quick",
                  page: undefined,
                })}
                aria-current={view === "quick" ? "page" : undefined}
                className={cn(
                  "rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors",
                  view === "quick"
                    ? "border-lime/40 bg-card text-lime"
                    : "border-line bg-forest/60 text-muted hover:text-paper",
                )}
              >
                Quick reads (&le;5 min)
              </Link>
              <Link
                href={articlesHref(activeParams, {
                  view: view === "discussed" ? undefined : "discussed",
                  page: undefined,
                })}
                aria-current={view === "discussed" ? "page" : undefined}
                className={cn(
                  "rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors",
                  view === "discussed"
                    ? "border-lime/40 bg-card text-lime"
                    : "border-line bg-forest/60 text-muted hover:text-paper",
                )}
              >
                Most discussed
              </Link>
              {user ? (
                <Link
                  href={articlesHref(activeParams, { mine: mine ? undefined : "1", page: undefined })}
                  aria-current={mine ? "page" : undefined}
                  className={cn(
                    "rounded-sm border px-3 py-1.5 text-xs font-medium transition-colors",
                    mine
                      ? "border-lime/40 bg-card text-lime"
                      : "border-line bg-forest/60 text-muted hover:text-paper",
                  )}
                >
                  {mine ? "Showing mine" : "My drafts & posts"}
                </Link>
              ) : null}
              <Link
                href={user ? "/write" : "/signup?next=/write"}
                className={buttonStyles({ variant: "primary", size: "sm" })}
              >
                <PenSquare className="size-3.5" aria-hidden />
                {user ? "Write" : "Join to publish"}
              </Link>
            </div>
          </div>

          <form
            method="get"
            action="/articles"
            role="search"
            aria-label="Filter articles"
            className="grid gap-3 md:grid-cols-[minmax(0,1fr)_240px_auto]"
          >
            {mine && user ? <input type="hidden" name="mine" value="1" /> : null}
            {sort !== "newest" ? <input type="hidden" name="sort" value={sort} /> : null}
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                type="search"
                name="q"
                defaultValue={q ?? ""}
                maxLength={80}
                placeholder="Search articles, topics, tags or @author…"
                className="field pl-10"
              />
            </div>

            <select
              name="subject"
              defaultValue={subject ?? ""}
              className="field"
              aria-label="Filter by subject"
            >
              <option value="">All subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.slug}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>

            <button type="submit" className={buttonStyles({ variant: "outline", className: "h-11" })}>
              Search
            </button>
          </form>

          {activeTopics.length > 0 ? (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <Link
                href={articlesHref(activeParams, { subject: undefined, page: undefined })}
                className={cn(
                  "label shrink-0 rounded-full border px-3 py-1 transition-colors",
                  !subject
                    ? "border-lime/45 bg-lime/10 text-lime"
                    : "border-line bg-forest/40 text-muted hover:text-paper",
                )}
              >
                All topics
              </Link>
              {activeTopics.map((topic) => {
                const active = subject === topic.slug;
                return (
                  <Link
                    key={topic.id}
                    href={articlesHref(activeParams, {
                      subject: active ? undefined : topic.slug,
                      page: undefined,
                    })}
                    className={cn(
                      "label shrink-0 rounded-full border px-3 py-1 transition-colors",
                      active
                        ? "border-lime/45 bg-lime/10 text-lime"
                        : "border-line bg-forest/40 text-muted hover:text-paper",
                    )}
                  >
                    {topic.code} ({topic.count})
                  </Link>
                );
              })}
            </div>
          ) : null}
        </div>
      </section>

      <section className="px-5 py-8 md:px-10 md:py-12">
        <div className="mx-auto max-w-7xl space-y-10">
          {author ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-forest/40 px-4 py-3 text-sm text-muted">
              <span>
                Showing articles by <span className="font-mono text-paper">@{author}</span>
              </span>
              <Link href="/articles" className="text-lime hover:underline">
                Show all authors
              </Link>
            </div>
          ) : null}

          {featuredCandidate ? (
            <FeaturedLeadCard article={featuredCandidate} viewerId={user?.id} />
          ) : null}

          {displayItems.length > 0 ? (
            <div className="space-y-6">
              {featuredCandidate ? (
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <h2 className="font-serif text-2xl text-paper">More from contributors</h2>
                  <span className="label text-muted">{data.total} more</span>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
                {displayItems.map((article) => (
                  <ArticleEditorialCard
                    key={article.id}
                    article={article}
                    viewerId={user?.id}
                  />
                ))}
              </div>
            </div>
          ) : !featuredCandidate ? (
            <EmptyState
              title={
                view === "quick"
                  ? "No quick reads match this filter"
                  : mine
                    ? "You haven't written any articles yet"
                    : "No articles match that filter"
              }
              description={
                mine
                  ? "Start your first guide or note with images, GIFs and links."
                  : "No published guides match those filters yet. Clear filters or publish the first one."
              }
              action={
                <div className="flex flex-wrap justify-center gap-3">
                  {q || subject || author || view ? (
                    <Link href="/articles" className={buttonStyles({ variant: "outline" })}>
                      Clear filters
                    </Link>
                  ) : null}
                  <Link href="/write" className={buttonStyles({ variant: "primary" })}>
                    <PenSquare className="size-4" aria-hidden />
                    Write an article
                  </Link>
                </div>
              }
            />
          ) : null}

          {/* Moved below the editorial spotlight so featured guides stay above the fold */}
          {user ? (
            <DiarySection
              userId={user.id}
              hasPassword={user.hasPassword}
              notice={diaryNotice}
            />
          ) : null}

          {data.pageCount > 1 ? (
            <nav aria-label="Pagination" className="flex items-center justify-between border-t border-line pt-6">
              <span className="label text-muted">
                Page {data.page} of {data.pageCount}
              </span>
              <div className="flex gap-2">
                {data.page > 1 ? (
                  <Link
                    href={articlesHref(activeParams, { page: data.page - 1 > 1 ? String(data.page - 1) : undefined })}
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    Previous
                  </Link>
                ) : null}
                {data.page < data.pageCount ? (
                  <Link
                    href={articlesHref(activeParams, { page: String(data.page + 1) })}
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    Next
                  </Link>
                ) : null}
              </div>
            </nav>
          ) : null}

          <div className="flex justify-end">
            <Link
              href={user ? "/write" : "/signup?next=/write"}
              className={buttonStyles({ variant: "primary", size: "sm" })}
            >
              <PenSquare className="size-4" aria-hidden />
              {user ? "Start writing" : "Join to publish"}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
