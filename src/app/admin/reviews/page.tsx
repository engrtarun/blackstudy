import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { listAdminReviews } from "@/db/queries";
import { listAdminReports } from "@/db/discussion-queries";
import type { Review } from "@/db/schema";
import { getAdminSession } from "@/lib/security";
import { moderateReview } from "@/lib/actions/admin";
import { decideContentReport } from "@/lib/actions/discussions";
import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import { cn, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reviews",
  robots: { index: false, follow: false },
};

const tabs = [
  { value: "approved" as const, label: "Public" },
  { value: "rejected" as const, label: "Hidden" },
];

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const statusParam = typeof sp.status === "string" ? sp.status : "approved";
  const status: Review["status"] = statusParam === "rejected" ? "rejected" : "approved";
  const done = typeof sp.done === "string" ? sp.done : null;
  const error = typeof sp.error === "string" ? sp.error : null;

  const [items, reports] = await Promise.all([
    listAdminReviews(status),
    listAdminReports(),
  ]);
  const openReports = reports.filter((r) => r.status === "open");

  return (
    <div className="space-y-8">
      <div>
        <p className="label text-muted/60">Moderation</p>
        <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">Reviews &amp; reports</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Reviews and replies publish under signed-in accounts. Hide spam, abuse, or personal info,
          and resolve community reports below. ({openReports.length} open{" "}
          {openReports.length === 1 ? "report" : "reports"})
        </p>
      </div>

      {reports.length > 0 ? (
        <section
          aria-labelledby="reports-heading"
          className="space-y-3 rounded-lg border border-line bg-forest/30 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="reports-heading" className="font-serif text-xl text-paper">
              Community reports
            </h2>
            <span className="font-mono text-xs text-lime">
              {openReports.length} open · {reports.length} total
            </span>
          </div>
          <ul className="space-y-3">
            {reports.map((report) => (
              <li
                key={report.id}
                className={cn(
                  "rounded-lg border p-4",
                  report.status === "open"
                    ? "border-lime/30 bg-card/70"
                    : "border-line/70 bg-card/30 opacity-75",
                )}
              >
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full border border-line bg-forest px-2 py-0.5 font-mono uppercase text-paper">
                    {report.targetType}
                  </span>
                  <span className="rounded-full border border-lime/30 bg-lime/10 px-2 py-0.5 font-mono text-lime">
                    {report.reason}
                  </span>
                  <span className="text-muted">
                    By {report.targetAuthor}
                    {report.targetAuthorUsername ? ` (@${report.targetAuthorUsername})` : ""}
                  </span>
                  <span className="text-muted">· {formatDate(report.createdAt)}</span>
                  <span className="ml-auto font-mono text-[11px] text-muted">
                    report: {report.status} · item: {report.targetStatus}
                  </span>
                </div>
                <p className="mt-2 text-sm text-paper/90">“{report.targetSnippet}”</p>
                {report.details ? (
                  <p className="mt-1 text-xs text-muted">Note: {report.details}</p>
                ) : null}
                {report.articleSlug ? (
                  <p className="mt-1.5 text-xs">
                    <Link
                      href={`/articles/${report.articleSlug}#discussion`}
                      className="text-lime hover:underline"
                    >
                      Open article thread
                    </Link>
                  </p>
                ) : null}
                {report.status === "open" ? (
                  <form action={decideContentReport} className="mt-3 flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={report.id} />
                    <Button type="submit" name="decision" value="hide_target" variant="danger" size="sm">
                      Hide {report.targetType}
                    </Button>
                    <Button type="submit" name="decision" value="dismiss" variant="outline" size="sm">
                      Dismiss report
                    </Button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {done ? (
        <div className="flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          Review {done === "hide" ? "hidden" : "restored"}.
        </div>
      ) : null}
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          That review could not be updated. Reload and try again.
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1 border-b border-line pb-3">
        {tabs.map((tab) => (
          <Link
            key={tab.value}
            href={tab.value === "approved" ? "/admin/reviews" : `/admin/reviews?status=${tab.value}`}
            className={cn(
              "rounded-sm px-3 py-1.5 text-xs transition-colors",
              status === tab.value ? "bg-card text-lime" : "text-muted hover:text-paper",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {items.length > 0 ? (
        <ul className="space-y-4">
          {items.map((review) => (
            <li key={review.id} className="rounded-lg border border-line bg-forest/30 p-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-sm font-medium text-paper">{review.name}</span>
                {review.course ? <span className="text-sm text-muted">{review.course}</span> : null}
                <Stars rating={review.rating} />
                <span className="label text-muted/50">{formatDate(review.createdAt)}</span>
              </div>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted">{review.body}</p>
              <p className="mt-2 text-xs text-muted/60">
                {review.resourceSlug ? (
                  <Link href={`/library/${review.resourceSlug}`} className="hover:text-paper">
                    On {review.resourceTitle}
                  </Link>
                ) : (
                  "On the library overall"
                )}
              </p>
              <form action={moderateReview} className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                <input type="hidden" name="id" value={review.id} />
                {review.status === "approved" ? (
                  <Button type="submit" name="decision" value="hide" variant="danger" size="sm">
                    Hide review
                  </Button>
                ) : (
                  <Button type="submit" name="decision" value="restore" variant="outline" size="sm">
                    Restore review
                  </Button>
                )}
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-sm border border-dashed border-line px-4 py-12 text-center text-sm text-muted">
          No {status === "approved" ? "public" : "hidden"} reviews.
        </p>
      )}
    </div>
  );
}
