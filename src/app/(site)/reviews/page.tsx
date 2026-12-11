import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { listPublicReviews } from "@/db/queries";
import { getAdminSession, getTurnstileSiteKey } from "@/lib/security";
import { getCurrentUser } from "@/lib/auth";
import { getCommentTreesForTargets } from "@/db/discussion-queries";
import { ReviewThreadCard } from "@/components/discussions/review-thread-card";
import type { ThreadViewer } from "@/components/discussions/thread-tree";
import { ReviewForm } from "@/components/forms/review-form";
import { RatingLine } from "@/components/stars";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Eyebrow, SectionHeading } from "@/components/ui/section";
import { libraryMetadata } from "@/lib/seo/metadata";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  return libraryMetadata({
    basePath: "/reviews",
    title: "Student reviews",
    description:
      "What students said about notes, papers and lectures. Reading stays open; sign in to post a review or reply.",
    searchParams: await searchParams,
  });
}

const PAGE_SIZE = 8;

function pageHref(page: number) {
  return page === 1 ? "/reviews" : `/reviews?page=${page}`;
}

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const requested = Number(typeof sp.page === "string" ? sp.page : "1");
  const page = Number.isInteger(requested) && requested > 0 ? requested : 1;

  const [user, isAdmin, data, siteKey] = await Promise.all([
    getCurrentUser(),
    getAdminSession(),
    listPublicReviews({ page, pageSize: PAGE_SIZE }),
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

  const threads = await getCommentTreesForTargets({
    targetType: "review",
    targetIds: data.items.map((item) => item.id),
  });

  const pageCount = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);

  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs
            items={[{ name: "BlackStudy", href: "/" }, { name: "Reviews" }]}
            className="mb-5"
          />
          <Eyebrow>Student reviews</Eyebrow>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <h1 className="font-serif text-4xl tracking-[-0.02em] text-paper md:text-6xl">
              What helped other students
            </h1>
            <RatingLine average={data.average} count={data.total} />
          </div>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Reading stays open with zero login. Sign in with your account to write a review
            or join threaded replies. Verified reviews appear first.
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div>
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-muted">
                {data.total} {data.total === 1 ? "review" : "reviews"}
              </p>
              {safePage > 1 ? (
                <p className="text-sm text-muted">
                  Page {safePage} of {pageCount}
                </p>
              ) : null}
            </div>

            {data.items.length > 0 ? (
              <div className="mt-4 space-y-4">
                {data.items.map((review) => (
                  <ReviewThreadCard
                    key={review.id}
                    review={review}
                    thread={threads[review.id] ?? { nodes: [], totalCount: 0 }}
                    viewer={viewer}
                    isAdmin={isAdmin}
                    pathname="/reviews"
                    siteKey={siteKey ?? undefined}
                    showResource
                  />
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-sm border border-dashed border-line px-4 py-10 text-center text-base text-muted">
                No reviews yet. Be the first.
              </p>
            )}

            {pageCount > 1 ? (
              <nav aria-label="Pagination" className="mt-8 flex items-center justify-between">
                <Link
                  href={pageHref(Math.max(1, safePage - 1))}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-2 text-sm text-muted",
                    safePage === 1 ? "pointer-events-none opacity-30" : "hover:text-paper",
                  )}
                >
                  <ArrowLeft className="size-3.5" aria-hidden />
                  Previous
                </Link>
                <div className="flex gap-1">
                  {Array.from({ length: pageCount }, (_, index) => index + 1)
                    .filter(
                      (value) =>
                        value === 1 ||
                        value === pageCount ||
                        Math.abs(value - safePage) <= 1,
                    )
                    .map((value, index, pages) => (
                      <span key={value} className="flex items-center gap-1">
                        {index > 0 && value - pages[index - 1] > 1 ? (
                          <span className="px-1 text-muted/40">…</span>
                        ) : null}
                        <Link
                          href={pageHref(value)}
                          aria-current={value === safePage ? "page" : undefined}
                          className={cn(
                            "flex min-h-10 min-w-10 items-center justify-center rounded-sm border font-mono text-xs",
                            value === safePage
                              ? "border-lime bg-lime text-ink"
                              : "border-line text-muted hover:border-paper/40 hover:text-paper",
                          )}
                        >
                          {value}
                        </Link>
                      </span>
                    ))}
                </div>
                <Link
                  href={pageHref(Math.min(pageCount, safePage + 1))}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-2 text-sm text-muted",
                    safePage === pageCount ? "pointer-events-none opacity-30" : "hover:text-paper",
                  )}
                >
                  Next
                  <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </nav>
            ) : null}
          </div>

          <aside className="lg:sticky lg:top-20 lg:self-start">
            <div className="rounded-lg border border-line bg-forest/50 p-5 md:p-6">
              <h2 className="font-serif text-2xl text-paper">Write a review</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                This form is for the library overall. To review one link, open its page and
                write there.
              </p>
              <div className="mt-5">
                {/* Per-request render timestamp = min-fill-time floor; see
                    contribute page. Deliberate impurity on the server. */}
                {/* eslint-disable-next-line react-hooks/purity */}
                <ReviewForm startedAt={Date.now()} siteKey={siteKey} viewer={viewer} nextPath="/reviews" />
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-line p-5">
              <SectionHeading
                title={<span className="font-serif text-lg">How reviews are checked</span>}
                description="We do not edit your words. We hide spam, personal details, abuse and links. Hidden reviews are deleted after 30 days."
              />
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
