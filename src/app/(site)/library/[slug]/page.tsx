import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ExternalLink,
  Flag,
  GraduationCap,
  Link2,
  User,
} from "lucide-react";
import {
  getRelatedResources,
  getResourceBySlug,
  getResourceRating,
  getResourceReviews,
} from "@/db/queries";
import { getTurnstileSiteKey } from "@/lib/security";
import { Badge } from "@/components/ui/badge";
import { RatingLine, Stars } from "@/components/stars";
import { BookmarkButton } from "@/components/bookmark-button";
import { savedFrom } from "@/components/resource-row";
import { TrackVisit } from "@/components/track-visit";
import { ReviewForm } from "@/components/forms/review-form";
import { buttonStyles } from "@/components/ui/button";
import { formatDate, initials, kindLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const resource = await getResourceBySlug(slug);
  if (!resource) return { title: "Resource not found" };
  return {
    title: resource.title,
    description: resource.description.slice(0, 155),
    alternates: { canonical: `/library/${resource.slug}` },
    openGraph: {
      title: resource.title,
      description: resource.description.slice(0, 200),
      type: "article",
    },
  };
}

function hostOf(url: string | null) {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export default async function ResourcePage({ params }: { params: Params }) {
  const { slug } = await params;
  const resource = await getResourceBySlug(slug);
  if (!resource) notFound();

  const [reviews, rating, related, siteKey] = await Promise.all([
    getResourceReviews(resource.id),
    getResourceRating(resource.id),
    getRelatedResources(resource),
    getTurnstileSiteKey(),
  ]);

  const detailRows = [
    { label: "Subject", value: `${resource.subject.code} — ${resource.subject.name}`, icon: BookOpen },
    { label: "Semester", value: `Semester ${resource.semester}`, icon: GraduationCap },
    { label: "Chapter", value: resource.chapter ?? "Full subject", icon: Link2 },
    { label: "Contributor", value: resource.contributorName, icon: User },
    { label: "Added", value: formatDate(resource.createdAt, "long"), icon: CalendarDays },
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

  return (
    <div className="px-5 py-8 md:px-10 md:py-12">
      <div className="mx-auto max-w-6xl">
        <TrackVisit resource={savedFrom(resource)} />

        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2">
          <Link href="/library" className="label inline-flex items-center gap-1.5 text-muted hover:text-paper">
            <ArrowLeft className="size-3" aria-hidden />
            Library
          </Link>
          <span aria-hidden className="text-line">/</span>
          <Link href={`/subjects/${resource.subject.slug}`} className="label text-muted hover:text-paper">
            {resource.subject.code}
          </Link>
        </nav>

        <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
          <article className="min-w-0">
            <div className="flex flex-wrap gap-2">
              <Badge tone="lime">{kindLabel(resource.kind)}</Badge>
              <Badge>Semester {resource.semester}</Badge>
              {resource.featured ? <Badge tone="quiet">Featured</Badge> : null}
            </div>

            <h1 className="mt-6 max-w-3xl font-serif text-4xl leading-[1.03] tracking-[-0.03em] text-paper md:text-6xl">
              {resource.title}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted md:text-lg">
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
                  Open original
                  <ExternalLink className="size-4" aria-hidden />
                </a>
              ) : null}
              <BookmarkButton resource={savedFrom(resource)} labelled className="h-12 px-4" />
              {resource.externalUrl ? (
                <span className="text-xs text-muted/60">{hostOf(resource.externalUrl)}</span>
              ) : null}
            </div>

            {resource.kind === "video" && resource.youtubeId ? (
              <div className="mt-10 overflow-hidden rounded-lg border border-line bg-forest">
                <div className="aspect-video">
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${resource.youtubeId}`}
                    title={resource.title}
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="size-full border-0"
                  />
                </div>
                {resource.channel ? (
                  <p className="label border-t border-line px-4 py-3 text-muted">
                    Source · {resource.channel}
                  </p>
                ) : null}
              </div>
            ) : null}

            <section aria-labelledby="details-heading" className="mt-12 border-t border-line pt-8">
              <h2 id="details-heading" className="label text-muted">
                About this entry
              </h2>
              <dl className="mt-5 grid gap-px border border-line bg-line sm:grid-cols-2">
                {detailRows.map((row) => (
                  <div key={row.label} className="bg-ink px-4 py-3.5">
                    <dt className="label flex items-center gap-1.5 text-muted/60">
                      <row.icon className="size-3" aria-hidden />
                      {row.label}
                    </dt>
                    <dd className="mt-1 text-sm text-paper">{row.value}</dd>
                  </div>
                ))}
              </dl>
              {resource.recommendationReason ? (
                <div className="mt-6 border-l-2 border-lime pl-4">
                  <p className="label text-muted/60">Why it is here</p>
                  <p className="mt-2 font-serif text-lg leading-snug text-paper">
                    {resource.recommendationReason}
                  </p>
                </div>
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
            </section>

            <section id="reviews" aria-labelledby="reviews-heading" className="mt-12 border-t border-line pt-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id="reviews-heading" className="font-serif text-3xl text-paper">
                    Reader reviews
                  </h2>
                  <p className="mt-2 text-sm text-muted">
                    A display name is enough. Reviews are published immediately and moderated afterwards.
                  </p>
                </div>
                <RatingLine average={rating.average} count={rating.count} />
              </div>

              {reviews.length > 0 ? (
                <ul className="mt-7 border-b border-line">
                  {reviews.map((review) => (
                    <li key={review.id} className="border-t border-line py-5">
                      <div className="flex items-start gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-card font-mono text-[0.6875rem] text-paper/60">
                          {initials(review.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                            <span className="font-medium text-paper">{review.name}</span>
                            {review.course ? <span className="text-muted">{review.course}</span> : null}
                            <Stars rating={review.rating} />
                            <time className="label text-muted/50" dateTime={review.createdAt}>
                              {formatDate(review.createdAt)}
                            </time>
                          </p>
                          <p className="mt-2 text-sm leading-relaxed text-muted">{review.body}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-7 rounded-sm border border-dashed border-line px-4 py-8 text-sm text-muted">
                  No reviews on this entry yet. If you have used it, say what worked.
                </p>
              )}

              <div className="mt-8 rounded-lg border border-line bg-forest/50 p-5 md:p-6">
                <h3 className="font-serif text-2xl text-paper">Add your review</h3>
                <p className="mt-1 text-sm text-muted">
                  One review per visit. Be specific: another student is deciding whether this is worth
                  their evening.
                </p>
                <div className="mt-5">
                  {/* Per-request render timestamp = min-fill-time floor (see
                      contribute page); deliberate impurity on the server. */}
                  {/* eslint-disable-next-line react-hooks/purity */}
                  <ReviewForm resourceId={resource.id} startedAt={Date.now()} siteKey={siteKey} />
                </div>
              </div>
            </section>
          </article>

          <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
            <div className="rounded-lg border border-line bg-forest/40 p-5">
              <p className="label text-muted/60">Subject</p>
              <Link
                href={`/subjects/${resource.subject.slug}`}
                className="mt-2 block font-serif text-xl leading-snug text-paper hover:text-lime"
              >
                {resource.subject.name}
              </Link>
              <p className="mt-1 font-mono text-xs text-paper/60">
                {resource.subject.code} · Sem {resource.subject.semester}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted">{resource.subject.description}</p>
              <p className="label mt-4 border-t border-line pt-4 text-muted/50">
                {resource.subject.programme}
                {resource.subject.university ? ` · ${resource.subject.university}` : ""}
              </p>
            </div>

            <div className="rounded-lg border border-line p-5">
              <p className="label text-muted/60">More in this subject</p>
              {related.length > 0 ? (
                <ul className="mt-3">
                  {related.map((item) => (
                    <li key={item.id} className="border-t border-line py-3 first:border-t-0 first:pt-0">
                      <Link href={`/library/${item.slug}`} className="group block">
                        <span className="label text-muted/50">{kindLabel(item.kind)}</span>
                        <span className="mt-1 block font-serif text-base leading-snug text-paper group-hover:text-lime">
                          {item.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted">Nothing else published for this subject yet.</p>
              )}
            </div>

            <div className="rounded-lg border border-line p-5">
              <p className="label text-muted/60">Something wrong?</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                A dead link, a mislabelled paper, or a copyright problem — tell a maintainer.
              </p>
              <a
                href={`https://github.com/engrtarun/blackstudy/issues/new?template=bug-report.yml&title=${encodeURIComponent(`[Link] ${resource.title}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="label mt-3 inline-flex items-center gap-1.5 text-lime hover:underline"
              >
                <Flag className="size-3" aria-hidden />
                Report this entry
                <ArrowUpRight className="size-3" aria-hidden />
              </a>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
