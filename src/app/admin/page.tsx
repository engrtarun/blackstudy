import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Inbox, Trash2 } from "lucide-react";
import {
  getAdminCounts,
  listAdminReviews,
  listContributions,
} from "@/db/queries";
import { countPendingArticles, listAdminUsers } from "@/db/article-queries";
import { getAdminPlatformCounts } from "@/db/admin-ops-queries";
import { getAdminSession } from "@/lib/security";
import { getEmailConfigStatus } from "@/lib/email";
import { getEnv } from "@/db";
import { purgeHidden } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import {
  AdminEmptyState,
  AdminFactGrid,
  AdminNotice,
  AdminPageHeader,
} from "@/components/admin/admin-ui";
import { Stars } from "@/components/stars";
import { formatDate, kindLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin overview",
  robots: { index: false, follow: false },
};

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const purged = typeof sp.purged === "string" ? Number(sp.purged) : null;
  const error = typeof sp.error === "string" ? sp.error : null;

  const [counts, pendingArticlesCount, userSummary, pending, hidden, env, platform] =
    await Promise.all([
      getAdminCounts(),
      countPendingArticles(),
      listAdminUsers(),
      listContributions("pending"),
      listAdminReviews("rejected"),
      getEnv(),
      getAdminPlatformCounts(),
    ]);

  const turnstileConfigured = Boolean(env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SITE_KEY);
  const emailConfigured = getEmailConfigStatus().configured;

  const queues = [
    {
      label: "Pending suggestions",
      description: "Reader submissions waiting for a publish or reject decision.",
      value: counts.pendingContributions,
      href: "/admin/contributions",
    },
    {
      label: "Articles in review",
      description: "First articles from members, held until someone reads them.",
      value: pendingArticlesCount,
      href: "/admin/articles?status=pending",
    },
    {
      label: "Hidden reviews",
      description: "Rejected reviews that can be restored or purged.",
      value: counts.hiddenReviews,
      href: "/admin/reviews?status=rejected",
    },
  ];
  const waiting = queues.reduce((sum, queue) => sum + queue.value, 0);

  return (
    <div className="space-y-10">
      <AdminPageHeader
        eyebrow="Moderation"
        title="Overview"
        description="What needs a decision today, and what the platform is doing underneath."
        meta={
          <p className="font-mono text-xs text-muted">
            {userSummary.stats.total} accounts · {platform.activeSessions} active sign-ins
          </p>
        }
        actions={
          <>
            <Link href="/admin/ops" className="text-xs text-muted hover:text-lime">
              Ops console
            </Link>
            <Link href="/admin/audit" className="text-xs text-muted hover:text-lime">
              Audit ledger
            </Link>
          </>
        }
      />

      {purged !== null && Number.isFinite(purged) ? (
        <AdminNotice tone="success">
          Purged {purged} hidden record{purged === 1 ? "" : "s"} older than 30 days.
        </AdminNotice>
      ) : null}
      {error ? (
        <AdminNotice tone="danger">
          That action was rejected ({error}). Nothing changed.
        </AdminNotice>
      ) : null}

      {!emailConfigured ? (
        <AdminNotice tone="warning" title="Drop emails are not configured">
          Followers still get in-app notifications. To send Gmail alerts, set{" "}
          <code>BREVO_API_KEY</code> (or <code>SMTP2GO_API_KEY</code>/
          <code>SENDGRID_API_KEY</code>/<code>RESEND_API_KEY</code>) and <code>EMAIL_FROM</code> to
          a verified sender on the Worker.
        </AdminNotice>
      ) : null}

      {!turnstileConfigured ? (
        <AdminNotice tone="warning" title="Turnstile is not configured">
          Public forms fall back to the honeypot and per-IP rate limit until{" "}
          <code>TURNSTILE_SITE_KEY</code> and <code>TURNSTILE_SECRET_KEY</code> are set. A token
          that is present but invalid is always rejected. See{" "}
          <code>docs/security/security-checklist.md</code>.
        </AdminNotice>
      ) : null}

      {/* Operators ---------------------------------------------------------- */}
      <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border border-line bg-forest/30 px-5 py-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <p className="label text-muted">Operators</p>
          <p className="flex items-center gap-2 text-sm text-paper">
            <span className="size-2 rounded-full bg-lime" aria-hidden />
            Admin on
          </p>
          <p className="flex items-center gap-2 text-sm text-muted">
            <span className="size-2 rounded-full bg-paper/30" aria-hidden />
            AI off, not ready
          </p>
        </div>
        <Link href="/admin/access" className="text-xs text-lime hover:text-paper">
          Open the two switches →
        </Link>
      </section>

      {/* Queues ------------------------------------------------------------- */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
          <h2 className="font-serif text-2xl text-paper">Needs a decision</h2>
          <p className="text-xs text-muted">
            {waiting === 0 ? "Nothing waiting." : `${waiting} item${waiting === 1 ? "" : "s"} waiting.`}
          </p>
        </div>

        {waiting === 0 ? (
          <AdminEmptyState title="The queue is clear">
            New suggestions, first articles and reported reviews will appear here.
          </AdminEmptyState>
        ) : (
          <ul className="divide-y divide-line border-b border-line">
            {queues.map((queue) => (
              <li key={queue.label}>
                <Link
                  href={queue.href}
                  className="group flex items-center gap-4 py-4 sm:gap-6"
                >
                  <span
                    className={`w-10 shrink-0 font-serif text-3xl tabular-nums sm:w-12 ${
                      queue.value === 0 ? "text-muted" : "text-paper group-hover:text-lime"
                    }`}
                  >
                    {String(queue.value).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-paper">{queue.label}</span>
                    <span className="mt-0.5 block max-w-xl text-xs leading-5 text-muted">
                      {queue.description}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted group-hover:text-lime">
                    {queue.value === 0 ? "View" : "Review"}
                    <ArrowUpRight className="size-3.5" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Platform ----------------------------------------------------------- */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
          <h2 className="font-serif text-2xl text-paper">Platform</h2>
          <Link href="/admin/ops" className="text-xs text-muted hover:text-lime">
            Ops console →
          </Link>
        </div>
        <AdminFactGrid
          className="mt-4"
          items={[
            {
              label: "Accounts",
              value: userSummary.stats.total,
              hint: `${userSummary.stats.verified} blue tick · ${userSummary.stats.banned} banned`,
            },
            {
              label: "Active sign-ins",
              value: platform.activeSessions,
              hint: "Sessions that have not expired",
            },
            {
              label: "Diary pages",
              value: platform.diaryEntries,
              hint: "Private pages across every account",
            },
            {
              label: "Audit rows",
              value: platform.auditRows,
              hint: "Privileged reads and writes",
            },
          ]}
        />
        <p className="mt-2 text-xs text-muted">
          {platform.creatorTokens} Creator MCP tokens · {counts.pendingContributions} suggestions ·{" "}
          {counts.hiddenReviews} hidden reviews
        </p>
      </section>

      {/* Feedback ----------------------------------------------------------- */}
      <div className="grid gap-10 lg:grid-cols-2">
        <section>
          <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
            <h2 className="flex items-center gap-2 font-serif text-2xl text-paper">
              <Inbox className="size-4 text-muted" aria-hidden />
              Latest suggestions
            </h2>
            <Link href="/admin/contributions" className="text-xs text-muted hover:text-lime">
              Review all
            </Link>
          </div>
          {pending.length > 0 ? (
            <ul className="divide-y divide-line border-b border-line">
              {pending.slice(0, 5).map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="label text-muted">
                      {kindLabel(item.kind)} · {item.subjectName ?? "No subject"}
                    </p>
                    <p className="mt-1 truncate text-sm text-paper">{item.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">{item.contributorName}</p>
                  </div>
                  <Link
                    href="/admin/contributions"
                    className="shrink-0 text-xs text-muted hover:text-lime"
                  >
                    Decide
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-sm text-muted">Nothing waiting. The queue is clear.</p>
          )}
        </section>

        <section>
          <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
            <h2 className="font-serif text-2xl text-paper">Recently hidden reviews</h2>
            <Link
              href="/admin/reviews?status=rejected"
              className="text-xs text-muted hover:text-lime"
            >
              Review all
            </Link>
          </div>
          {hidden.length > 0 ? (
            <ul className="divide-y divide-line border-b border-line">
              {hidden.slice(0, 4).map((review) => (
                <li key={review.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-sm text-paper">{review.name}</span>
                    <Stars rating={review.rating} />
                    <span className="ml-auto text-xs text-muted">
                      {formatDate(review.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{review.body}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-sm text-muted">No hidden reviews.</p>
          )}
        </section>
      </div>

      {/* Retention ---------------------------------------------------------- */}
      <section className="border-t border-line pt-4">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-xs text-muted hover:text-paper [&::-webkit-details-marker]:hidden">
            <Trash2 className="size-3.5" aria-hidden />
            Data retention
            <span className="group-open:hidden">+</span>
            <span className="hidden group-open:inline">−</span>
          </summary>
          <div className="mt-4 max-w-2xl">
            <p className="text-sm leading-6 text-muted">
              Hidden reviews and rejected suggestions older than 30 days can be deleted permanently.
              Published content and anything still visible is never included. Run this monthly.
            </p>
            <form action={purgeHidden} className="mt-3">
              <input type="hidden" name="confirm" value="purge" />
              <Button type="submit" variant="danger" size="sm">
                Purge hidden records older than 30 days
              </Button>
            </form>
          </div>
        </details>
      </section>
    </div>
  );
}
