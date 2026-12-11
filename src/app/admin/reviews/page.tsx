import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { listAdminReviews } from "@/db/queries";
import { listAdminReports } from "@/db/discussion-queries";
import type { Review } from "@/db/schema";
import { getAdminSession } from "@/lib/security";
import { moderateReview } from "@/lib/actions/admin";
import { decideContentReport } from "@/lib/actions/discussions";
import { Stars } from "@/components/stars";
import { Button } from "@/components/ui/button";
import {
  AdminEmptyState,
  AdminNotice,
  AdminPageHeader,
  AdminTabs,
} from "@/components/admin/admin-ui";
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
      <AdminPageHeader
        eyebrow="Moderation"
        title="Reviews and reports"
        description="Reviews publish under signed-in accounts. Hide spam, abuse or personal info, and resolve community reports."
        meta={
          <p className="font-mono text-xs text-muted">
            {openReports.length} open report{openReports.length === 1 ? "" : "s"} · {reports.length}{" "}
            total
          </p>
        }
      />

      {reports.length > 0 ? (
        <section aria-labelledby="reports-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <h2 id="reports-heading" className="font-serif text-2xl text-paper">
              Community reports
            </h2>
            <span className="font-mono text-xs text-lime">{openReports.length} open</span>
          </div>
          <ul className="space-y-3">
            {reports.map((report) => (
              <li
                key={report.id}
                className={cn(
                  "rounded-sm border px-4 py-3",
                  report.status === "open"
                    ? "border-lime/30 bg-forest/40"
                    : "border-line/70 bg-transparent opacity-70",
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
        <AdminNotice tone="success">
          Review {done === "hide" ? "hidden" : "restored"}.
        </AdminNotice>
      ) : null}
      {error ? (
        <AdminNotice tone="danger">
          That review could not be updated. Reload and try again.
        </AdminNotice>
      ) : null}

      <AdminTabs
        items={tabs.map((tab) => ({
          label: tab.label,
          href:
            tab.value === "approved" ? "/admin/reviews" : `/admin/reviews?status=${tab.value}`,
          active: status === tab.value,
        }))}
      />

      {items.length > 0 ? (
        <ul className="divide-y divide-line border-y border-line">
          {items.map((review) => (
            <li key={review.id} className="py-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-sm font-medium text-paper">{review.name}</span>
                {review.course ? <span className="text-sm text-muted">{review.course}</span> : null}
                <Stars rating={review.rating} />
                <span className="label text-muted">{formatDate(review.createdAt)}</span>
              </div>
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted">{review.body}</p>
              <p className="mt-2 text-xs text-muted">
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
        <AdminEmptyState title={`No ${status === "approved" ? "public" : "hidden"} reviews`}>
          Try the other tab. Hidden reviews can be restored.
        </AdminEmptyState>
      )}
    </div>
  );
}
