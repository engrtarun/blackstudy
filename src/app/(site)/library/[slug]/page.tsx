import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Clock3,
  ExternalLink,
  Flag,
  GraduationCap,
  Link2,
  ShieldCheck,
} from "lucide-react";
import {
  getPaperSolutionsForResource,
} from "@/db/catalog-queries";
import {
  getRelatedResources,
  getResourceBySlug,
  getResourceRating,
  getResourceReviews,
} from "@/db/queries";
import { getAdminSession, getTurnstileSiteKey } from "@/lib/security";
import { getCurrentUser } from "@/lib/auth";
import { getCommentTreesForTargets } from "@/db/discussion-queries";
import { ReviewThreadCard } from "@/components/discussions/review-thread-card";
import type { ThreadViewer } from "@/components/discussions/thread-tree";
import { getDownloadEnv } from "@/lib/download-env";
import { getDownloadTargets } from "@/lib/video-download";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { SourceCitation } from "@/components/ui/source-citation";
import { JsonLd } from "@/components/seo/json-ld";
import {
  breadcrumbJsonLd,
  jsonLdGraph,
  learningResourceJsonLd,
  videoObjectJsonLd,
  webPageJsonLd,
} from "@/lib/seo/json-ld";
import { pageMetadata } from "@/lib/seo/metadata";
import { DownloadActions } from "@/components/media/download-actions";
import { RatingLine } from "@/components/stars";
import { BookmarkButton } from "@/components/bookmark-button";
import { savedFrom } from "@/components/resource-row";
import { TrackVisit } from "@/components/track-visit";
import { ReviewForm } from "@/components/forms/review-form";
import { buttonStyles } from "@/components/ui/button";
import { formatDate, kindLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

/**
 * Short, honest status words. "Pending" means nothing has been checked yet;
 * it is not a soft way of saying verified.
 */
const VERIFICATION_LABELS: Record<string, string> = {
  pending: "Not verified yet",
  link_verified: "Link checked",
  source_verified: "Source checked",
  academically_verified: "Source and paper checked",
  needs_review: "Flagged for review",
  broken: "Source unavailable",
  archived: "Archived",
};

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const resource = await getResourceBySlug(slug);
  if (!resource) {
    return { title: "Resource not found", robots: { index: false, follow: false } };
  }
  return pageMetadata({
    title: resource.title,
    description: resource.description.slice(0, 200),
    path: `/library/${resource.slug}`,
    type: "article",
    noindex:
      resource.verificationStatus === "broken" || resource.verificationStatus === "archived",
    keywords: [
      resource.subject.name,
      resource.subject.code,
      resource.subject.programme,
      kindLabel(resource.kind),
      ...(resource.university ? [resource.university] : []),
      ...resource.tags,
    ],
  });
}

function hostOf(url: string | null) {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes} min`;
}

export default async function ResourcePage({ params }: { params: Params }) {
  const { slug } = await params;
  const resource = await getResourceBySlug(slug);
  if (!resource) notFound();

  const downloadEnv = await getDownloadEnv();
  const [user, isAdmin, reviews, rating, related, siteKey, downloads, paperSolutions] =
    await Promise.all([
      getCurrentUser(),
      getAdminSession(),
      getResourceReviews(resource.id),
      getResourceRating(resource.id),
      getRelatedResources(resource),
      getTurnstileSiteKey(),
      resource.kind === "video" && resource.youtubeId
        ? getDownloadTargets(downloadEnv, resource.youtubeId)
        : Promise.resolve([]),
      getPaperSolutionsForResource(resource.id),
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

  const reviewThreads = await getCommentTreesForTargets({
    targetType: "review",
    targetIds: reviews.map((r) => r.id),
  });

  const detailRows = [
    { label: "Subject", value: `${resource.subject.code} · ${resource.subject.name}`, icon: BookOpen },
    { label: "Semester", value: `Semester ${resource.semester}`, icon: GraduationCap },
    ...(resource.durationSeconds
      ? [{ label: "Duration", value: formatDuration(resource.durationSeconds), icon: Clock3 }]
      : []),
    { label: "Chapter", value: resource.chapter ?? "Whole subject", icon: Link2 },
    { label: "Added", value: formatDate(resource.createdAt, "long"), icon: CalendarDays },
    {
      label: "Verification",
      value: VERIFICATION_LABELS[resource.verificationStatus] ?? "Not verified yet",
      icon: ShieldCheck,
    },
    ...(resource.sourcePublisher
      ? [{ label: "Publisher", value: resource.sourcePublisher, icon: BookOpen }]
      : []),
    ...(resource.sourceAuthor
      ? [{ label: "Source author", value: resource.sourceAuthor, icon: BookOpen }]
      : []),
    ...(resource.licence
      ? [{ label: "Licence", value: resource.licence, icon: BookOpen }]
      : []),
    ...(resource.lastVerifiedAt
      ? [
          {
            label: "Last verified",
            value: formatDate(resource.lastVerifiedAt, "long"),
            icon: CalendarDays,
          },
        ]
      : []),
    ...(resource.examType
      ? [
          {
            label: "Exam",
            value: `${resource.examType}${resource.academicYear ? ` · ${resource.academicYear}` : ""}`,
            icon: BookOpen,
          },
        ]
      : []),
    ...(resource.channel ? [{ label: "Channel", value: resource.channel, icon: BookOpen }] : []),
  ];

  const jsonLd = jsonLdGraph([
    webPageJsonLd({
      name: resource.title,
      description: resource.description,
      path: `/library/${resource.slug}`,
      lastModified: resource.updatedAt,
      about: resource.subject.name,
    }),
    learningResourceJsonLd({
      id: resource.id,
      slug: resource.slug,
      title: resource.title,
      description: resource.description,
      kindLabel: kindLabel(resource.kind),
      subjectName: resource.subject.name,
      subjectPath: `/subjects/${resource.subject.slug}`,
      semester: resource.semester,
      programme: resource.subject.programme,
      university: resource.university ?? resource.subject.university,
      updatedAt: resource.updatedAt,
      createdAt: resource.createdAt,
      externalUrl: resource.externalUrl,
      sourcePublisher: resource.sourcePublisher,
      sourceAuthor: resource.sourceAuthor,
      licence: resource.licence,
    }),
    ...(resource.kind === "video" && resource.youtubeId
      ? [
          videoObjectJsonLd({
            name: resource.title,
            description: resource.description,
            thumbnailUrl: `https://i.ytimg.com/vi/${resource.youtubeId}/hqdefault.jpg`,
            uploadDate: resource.createdAt.slice(0, 10),
            path: `/library/${resource.slug}`,
            contentUrl: resource.externalUrl ?? `https://www.youtube.com/watch?v=${resource.youtubeId}`,
            embedUrl: `https://www.youtube-nocookie.com/embed/${resource.youtubeId}`,
            publisherName: resource.channel ?? resource.sourcePublisher,
            durationSeconds: resource.durationSeconds,
          }),
        ]
      : []),
    breadcrumbJsonLd([
      { name: "BlackStudy", path: "/" },
      { name: "Library", path: "/library" },
      { name: resource.subject.name, path: `/subjects/${resource.subject.slug}` },
      { name: resource.title, path: `/library/${resource.slug}` },
    ]),
  ]);

  return (
    <div className="px-5 py-8 md:px-10 md:py-12">
      <JsonLd data={jsonLd} />
      <div className="mx-auto max-w-6xl">
        <TrackVisit resource={savedFrom(resource)} />

        <Breadcrumbs
          items={[
            { name: "BlackStudy", href: "/" },
            { name: "Library", href: "/library" },
            { name: `${resource.subject.code} · ${resource.subject.name}`, href: `/subjects/${resource.subject.slug}` },
            { name: resource.title },
          ]}
          className="mb-4"
        />

        <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
          <article className="min-w-0">
            <div className="flex flex-wrap gap-2">
              <Badge tone="lime">{kindLabel(resource.kind)}</Badge>
              <Badge>Semester {resource.semester}</Badge>
              {resource.featured ? <Badge tone="quiet">Featured</Badge> : null}
            </div>

            <h1 className="mt-6 max-w-3xl font-serif text-4xl leading-[1.05] tracking-[-0.02em] text-paper md:text-6xl">
              {resource.title}
            </h1>

            {resource.kind === "video" && resource.youtubeId ? (
              <div className="mt-8 rounded-lg border border-line bg-forest">
                <div className="aspect-video overflow-hidden rounded-t-lg">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${resource.youtubeId}`}
                    title={resource.title}
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="size-full border-0"
                  />
                </div>
                {resource.channel ? (
                  <p className="border-t border-line px-4 py-3 text-sm text-muted">
                    Source: {resource.channel}
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
                  <DownloadActions
                    targets={downloads}
                    watchHref={`https://www.youtube.com/watch?v=${resource.youtubeId}`}
                  />
                </div>
              </div>
            ) : null}

            <p className="mt-8 max-w-2xl text-base leading-relaxed text-muted md:text-lg">
              {resource.description}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {resource.externalUrl ? (
                <a
                  href={resource.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className={buttonStyles({ size: "lg" })}
                >
                  Open the source
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              ) : null}
              <BookmarkButton resource={savedFrom(resource)} labelled className="h-12 px-5" />
              {resource.externalUrl ? (
                <span className="text-sm text-muted">{hostOf(resource.externalUrl)}</span>
              ) : null}
            </div>

            <section aria-labelledby="details-heading" className="mt-12 border-t border-line pt-8">
              <h2 id="details-heading" className="eyebrow">
                About this link
              </h2>
              <dl className="mt-5 grid gap-px border border-line bg-line sm:grid-cols-2">
                {detailRows.map((row) => (
                  <div key={row.label} className="bg-ink px-4 py-3.5">
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-muted">
                      <row.icon className="size-3" aria-hidden />
                      {row.label}
                    </dt>
                    <dd className="mt-1 text-sm text-paper">{row.value}</dd>
                  </div>
                ))}
              </dl>
              {resource.recommendationReason ? (
                <div className="mt-6 border-l-2 border-lime pl-4">
                  <p className="eyebrow">Why we added it</p>
                  <p className="mt-2 font-serif text-lg leading-snug text-paper">
                    {resource.recommendationReason}
                  </p>
                </div>
              ) : null}
              {paperSolutions.length > 0 ? (
                <section className="mt-6 rounded-lg border border-line bg-forest/35 p-5">
                  <p className="eyebrow text-lime">Paper solutions &amp; marking schemes</p>
                  <ul className="mt-3 space-y-3">
                    {paperSolutions.map((sol) => (
                      <li key={sol.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 first:border-t-0 first:pt-0">
                        <div className="min-w-0">
                          <p className="font-serif text-base text-paper">{sol.title}</p>
                          {sol.summary ? (
                            <p className="mt-1 text-xs text-muted">{sol.summary}</p>
                          ) : null}
                        </div>
                        <a
                          href={sol.solutionUrl}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className={buttonStyles({ variant: "outline", size: "sm" })}
                        >
                          Open solution
                          <ExternalLink className="size-3.5" aria-hidden />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {resource.tags.length > 0 ? (
                <div className="mt-6 flex flex-wrap gap-1.5">
                  {resource.tags.map((tag) => (
                    <Link
                      key={tag}
                      href={`/library?q=${encodeURIComponent(tag)}`}
                      className="rounded-full border border-line px-2.5 py-1 font-mono text-[0.6875rem] text-muted hover:border-paper/40 hover:text-paper"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              ) : null}

              <SourceCitation
                title={resource.title}
                sourcePublisher={resource.sourcePublisher}
                sourceInstitution={resource.sourceInstitution ?? resource.university ?? resource.subject.university}
                sourceAuthor={resource.sourceAuthor}
                licence={resource.licence}
                copyrightStatus={resource.copyrightStatus}
                verificationStatus={resource.verificationStatus}
                academicSession={resource.academicYear ? String(resource.academicYear) : resource.subject.academicYear}
                lastVerifiedAt={resource.lastVerifiedAt}
                sourceUrl={resource.externalUrl}
                className="mt-8"
              />
            </section>

            <section id="reviews" aria-labelledby="reviews-heading" className="mt-12 border-t border-line pt-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id="reviews-heading" className="font-serif text-3xl text-paper">
                    Student reviews
                  </h2>
                  <p className="mt-2 text-sm text-muted">
                    Posted under your BlackStudy account. Verified accounts float to the top.
                  </p>
                </div>
                <RatingLine average={rating.average} count={rating.count} />
              </div>

              {reviews.length > 0 ? (
                <div className="mt-7 space-y-4">
                  {reviews.map((review) => (
                    <ReviewThreadCard
                      key={review.id}
                      review={review}
                      thread={reviewThreads[review.id] ?? { nodes: [], totalCount: 0 }}
                      viewer={viewer}
                      isAdmin={isAdmin}
                      pathname={`/library/${resource.slug}`}
                      siteKey={siteKey ?? undefined}
                      showResource={false}
                    />
                  ))}
                </div>
              ) : (
                <p className="mt-7 rounded-sm border border-dashed border-line px-4 py-8 text-base text-muted">
                  No reviews yet. If you used this, tell others what helped.
                </p>
              )}

              <div className="mt-8 rounded-lg border border-line bg-forest/50 p-5 md:p-6">
                <h3 className="font-serif text-2xl text-paper">Write a review</h3>
                <p className="mt-1 text-sm text-muted">
                  Be specific. Another student is deciding whether this is worth their time.
                </p>
                <div className="mt-5">
                  {/* Per-request render timestamp = min-fill-time floor (see
                      contribute page); deliberate impurity on the server. */}
                  <ReviewForm
                    resourceId={resource.id}
                    // eslint-disable-next-line react-hooks/purity
                    startedAt={Date.now()}
                    siteKey={siteKey}
                    viewer={viewer}
                    nextPath={`/library/${resource.slug}#reviews`}
                  />
                </div>
              </div>
            </section>
          </article>

          <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
            <div className="rounded-lg border border-line bg-forest/40 p-5">
              <p className="eyebrow">Subject</p>
              <Link
                href={`/subjects/${resource.subject.slug}`}
                className="mt-2 block font-serif text-xl leading-snug text-paper hover:text-lime"
              >
                {resource.subject.name}
              </Link>
              <p className="mt-1 font-mono text-xs text-muted">
                {resource.subject.code} · Sem {resource.subject.semester}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted">{resource.subject.description}</p>
              <p className="mt-4 border-t border-line pt-4 text-sm text-muted">
                {resource.subject.programme}
                {resource.subject.university ? ` · ${resource.subject.university}` : ""}
              </p>
            </div>

            <div className="rounded-lg border border-line p-5">
              <p className="eyebrow">More for this subject</p>
              {related.length > 0 ? (
                <ul className="mt-3">
                  {related.map((item) => (
                    <li key={item.id} className="border-t border-line py-3 first:border-t-0 first:pt-0">
                      <Link href={`/library/${item.slug}`} className="group block">
                        <span className="label text-muted">{kindLabel(item.kind)}</span>
                        <span className="mt-1 block font-serif text-base leading-snug text-paper group-hover:text-lime">
                          {item.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted">Nothing else here yet.</p>
              )}
            </div>

            <div className="rounded-lg border border-line p-5">
              <p className="eyebrow">Something wrong?</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                Dead link, wrong label or copyright issue? Tell a maintainer.
              </p>
              <a
                href={`https://github.com/engrtarun/blackstudy/issues/new?template=bug-report.yml&title=${encodeURIComponent(`[Link] ${resource.title}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-lime hover:underline"
              >
                <Flag className="size-3" aria-hidden />
                Report this link
                <ArrowUpRight className="size-3" aria-hidden />
              </a>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
