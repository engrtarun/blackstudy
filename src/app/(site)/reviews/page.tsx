import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { listPublicReviews } from "@/db/queries";
import { getTurnstileSiteKey } from "@/lib/security";
import { ReviewForm } from "@/components/forms/review-form";
import { RatingLine, Stars } from "@/components/stars";
import { Eyebrow, SectionHeading } from "@/components/ui/section";
import { cn, formatDate, initials } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reader reviews",
  description: "What students said about the material in the catalog. No account needed to add a review.",
  alternates: { canonical: "/reviews" },
};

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

  const [data, siteKey] = await Promise.all([
    listPublicReviews({ page, pageSize: PAGE_SIZE }),
    getTurnstileSiteKey(),
  ]);

  const pageCount = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);

  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>Community: reader reviews</Eyebrow>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <h1 className="font-serif text-4xl tracking-[-0.025em] text-paper md:text-6xl">
              What actually helped
            </h1>
            <RatingLine average={data.average} count={data.total} />
          </div>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted md:text-base">
            Reviews use a display name, not an account. They publish immediately and are moderated
            afterwards, so if something is off, report it and a maintainer will hide it.
          </p>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div>
            <div className="flex items-center justify-between gap-4">
              <p className="label text-muted/60">
                {data.total} published {data.total === 1 ? "review" : "reviews"}
              </p>
              {safePage > 1 ? (
                <p className="label text-muted/50">
                  Page {safePage} of {pageCount}
                </p>
              ) : null}
            </div>

            {data.items.length > 0 ? (
              <ul className="mt-4 border-b border-line">
                {data.items.map((review) => (
                  <li key={review.id} className="border-t border-line py-6">
                    <div className="flex items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-card font-mono text-[0.6875rem] text-paper/60">
                        {initials(review.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="text-sm font-medium text-paper">{review.name}</span>
                          {review.course ? <span className="text-sm text-muted">{review.course}</span> : null}
                          <Stars rating={review.rating} />
                          <time className="label text-muted/50" dateTime={review.createdAt}>
                            {formatDate(review.createdAt)}
                          </time>
                        </div>
                        <p className="mt-2 leading-relaxed text-pretty text-muted">{review.body}</p>
                        <p className="mt-2 text-xs text-muted/60">
                          {review.resourceSlug ? (
                            <Link href={`/library/${review.resourceSlug}`} className="hover:text-paper">
                              On {review.resourceTitle}
                            </Link>
                          ) : (
                            "On the library overall"
                          )}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-sm border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
                No reviews published yet. Use the form to start.
              </p>
            )}

            {pageCount > 1 ? (
              <nav aria-label="Pagination" className="mt-8 flex items-center justify-between">
                <Link
                  href={pageHref(Math.max(1, safePage - 1))}
                  className={cn(
                    "label inline-flex items-center gap-2 text-muted",
                    safePage === 1 ? "pointer-events-none opacity-30" : "hover:text-paper",
                  )}
                >
                  <ArrowLeft className="size-3.5" aria-hidden />
                  Previous
                </Link>
                <div className="flex gap-1">
                  {Array.from({ length: pageCount }, (_, index) => index + 1).map((value) => (
                    <Link
                      key={value}
                      href={pageHref(value)}
                      aria-current={value === safePage ? "page" : undefined}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-sm border font-mono text-xs",
                        value === safePage
                          ? "border-lime bg-lime text-ink"
                          : "border-line text-muted hover:border-paper/40 hover:text-paper",
                      )}
                    >
                      {value}
                    </Link>
                  ))}
                </div>
                <Link
                  href={pageHref(Math.min(pageCount, safePage + 1))}
                  className={cn(
                    "label inline-flex items-center gap-2 text-muted",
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
              <h2 className="font-serif text-2xl text-paper">Leave a review</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Reviewing the library overall? Use this form. For a specific resource, open its page
                and review it there.
              </p>
              <div className="mt-5">
                {/* Per-request render timestamp = min-fill-time floor; see
                    contribute page. Deliberate impurity on the server. */}
                {/* eslint-disable-next-line react-hooks/purity */}
                <ReviewForm startedAt={Date.now()} siteKey={siteKey} />
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-line p-5">
              <SectionHeading
                title={<span className="font-serif text-lg">Moderation policy</span>}
                description="Reviews are not edited for tone. We hide spam, personal data, abuse, and links. Hidden reviews are purged after 30 days."
              />
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
