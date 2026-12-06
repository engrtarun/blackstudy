import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowUpRight, CheckCircle2, Inbox, ShieldCheck } from "lucide-react";
import {
  getAdminCounts,
  listAdminReviews,
  listContributions,
} from "@/db/queries";
import { countPendingArticles, listAdminUsers } from "@/db/article-queries";
import { getAdminSession } from "@/lib/security";
import { getEmailConfigStatus } from "@/lib/email";
import { getEnv } from "@/db";
import { purgeHidden } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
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

  const [counts, pendingArticlesCount, userSummary, pending, hidden, env] = await Promise.all([
    getAdminCounts(),
    countPendingArticles(),
    listAdminUsers(),
    listContributions("pending"),
    listAdminReviews("rejected"),
    getEnv(),
  ]);

  const turnstileConfigured = Boolean(env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SITE_KEY);
  const emailConfigured = getEmailConfigStatus().configured;

  const stats = [
    { label: "Total users", value: userSummary.stats.total, href: "/admin/users" },
    { label: "Pending articles", value: pendingArticlesCount, href: "/admin/articles?status=pending" },
    { label: "Pending suggestions", value: counts.pendingContributions, href: "/admin/contributions" },
    { label: "Hidden reviews", value: counts.hiddenReviews, href: "/admin/reviews?status=rejected" },
  ];

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label text-muted/60">Moderation</p>
          <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">Overview</h1>
        </div>
        <p className="label text-muted/50">Signed in via admin session</p>
      </div>

      {purged !== null && Number.isFinite(purged) ? (
        <div className="flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          Purged {purged} hidden record{purged === 1 ? "" : "s"} older than 30 days.
        </div>
      ) : null}
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          That action was rejected ({error}). Nothing changed.
        </div>
      ) : null}

      {!emailConfigured ? (
        <div className="flex gap-3 rounded-sm border border-[#6d4a25] bg-[#2b1f12] px-4 py-3 text-sm text-[#e7b37a]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="font-medium text-paper">Drop emails are not configured.</p>
            <p className="mt-1 text-muted">
              Followers still get in-app notifications. To send Gmail alerts, set{" "}
              <code>BREVO_API_KEY</code> (or <code>SMTP2GO_API_KEY</code>/
              <code>SENDGRID_API_KEY</code>/<code>RESEND_API_KEY</code>) and{" "}
              <code>EMAIL_FROM</code> to a verified sender on the Worker.
            </p>
          </div>
        </div>
      ) : null}

      {!turnstileConfigured ? (
        <div className="flex gap-3 rounded-sm border border-[#6d4a25] bg-[#2b1f12] px-4 py-3 text-sm text-[#e7b37a]">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="font-medium text-paper">Turnstile is not configured.</p>
            <p className="mt-1 text-muted">
              Public forms fall back to the honeypot and per-IP rate limit until{" "}
              <code>TURNSTILE_SITE_KEY</code> and <code>TURNSTILE_SECRET_KEY</code> are set.
              A token that is present but invalid is always rejected. See{" "}
              <code>docs/security/security-checklist.md</code>.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="group bg-ink p-5 hover:bg-card">
            <p className="label text-muted/60">{stat.label}</p>
            <p className="mt-3 font-serif text-4xl text-paper group-hover:text-lime">
              {String(stat.value).padStart(2, "0")}
            </p>
          </Link>
        ))}
      </div>

      <section>
        <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
          <h2 className="flex items-center gap-2 font-serif text-2xl text-paper">
            <Inbox className="size-4 text-muted" aria-hidden />
            Latest suggestions
          </h2>
          <Link href="/admin/contributions" className="label text-muted hover:text-paper">
            Review all
          </Link>
        </div>
        {pending.length > 0 ? (
          <ul className="border-b border-line">
            {pending.slice(0, 5).map((item) => (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 border-t border-line py-4">
                <div className="min-w-0">
                  <p className="label text-muted/50">
                    {kindLabel(item.kind)} · {item.subjectName ?? "No subject"}
                  </p>
                  <p className="mt-1 font-serif text-lg text-paper">{item.title}</p>
                  <p className="mt-1 line-clamp-1 text-sm text-muted">{item.description}</p>
                  <p className="mt-1 text-xs text-muted/60">
                    {item.contributorName} · {formatDate(item.createdAt)}
                  </p>
                </div>
                <Link
                  href="/admin/contributions"
                  className="label inline-flex items-center gap-1.5 text-paper/60 hover:text-lime"
                >
                  Decide
                  <ArrowUpRight className="size-3" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-sm border border-dashed border-line px-4 py-8 text-sm text-muted">
            Nothing waiting. The queue is clear.
          </p>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
          <h2 className="font-serif text-2xl text-paper">Recently hidden reviews</h2>
          <Link href="/admin/reviews?status=rejected" className="label text-muted hover:text-paper">
            Review all
          </Link>
        </div>
        {hidden.length > 0 ? (
          <ul className="border-b border-line">
            {hidden.slice(0, 4).map((review) => (
              <li key={review.id} className="border-t border-line py-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-sm text-paper">{review.name}</span>
                  <Stars rating={review.rating} />
                  <span className="label text-muted/50">{formatDate(review.createdAt)}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{review.body}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-sm border border-dashed border-line px-4 py-8 text-sm text-muted">
            No hidden reviews.
          </p>
        )}
      </section>

      <section className="rounded-lg border border-line bg-forest/40 p-5">
        <h2 className="font-serif text-xl text-paper">Data retention</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Hidden reviews and rejected suggestions older than 30 days can be deleted permanently.
          Published content and anything still visible is never included. Run this monthly.
        </p>
        <form action={purgeHidden} className="mt-4">
          <input type="hidden" name="confirm" value="purge" />
          <Button type="submit" variant="danger" size="sm">
            Purge hidden records older than 30 days
          </Button>
        </form>
      </section>
    </div>
  );
}
