import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { eq, gte, sql } from "drizzle-orm";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  FileText,
  FolderPlus,
  Globe,
  Inbox,
  LayoutGrid,
  Plug,
  Plus,
  ScrollText,
  Settings,
  Shield,
  Star,
  Trash2,
  Users,
} from "lucide-react";
import {
  getAdminCounts,
  listAdminReviews,
  listContributions,
} from "@/db/queries";
import { countPendingArticles, listAdminUsers } from "@/db/article-queries";
import { getAdminPlatformCounts } from "@/db/admin-ops-queries";
import { getDb, getEnv } from "@/db";
import { articles, comments, resources, users } from "@/db/schema";
import { getAdminSession } from "@/lib/security";
import { getEmailConfigStatus } from "@/lib/email";
import { purgeHidden } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { AdminCharts, type DailyBarPoint, type PieSlice } from "@/components/admin/admin-charts";
import { AdminEmptyState, AdminNotice } from "@/components/admin/admin-ui";
import { Stars } from "@/components/stars";
import { cn, formatDate, kindLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin overview · v1.5",
  robots: { index: false, follow: false },
};

const QUICK_ACTIONS = [
  { href: "/admin/resources/new", label: "New resource", icon: Plus },
  { href: "/admin/subjects/new", label: "New subject", icon: Plus },
  { href: "/admin/exams/sessions/new", label: "New exam", icon: CalendarDays },
  { href: "/admin/feed", label: "Feed hero", icon: LayoutGrid },
  { href: "/admin/users", label: "Manage users", icon: Users },
  { href: "/admin/access", label: "Access", icon: Shield },
];

const DIRECTORY_LINKS = [
  { href: "/admin/articles", label: "Articles", desc: "Approve, edit & inspect posts", icon: FileText },
  { href: "/admin/contributions", label: "Contributions", desc: "Reader submissions queue", icon: Inbox },
  { href: "/admin/resources", label: "Resources", desc: "Notes, papers, videos & books", icon: FolderPlus },
  { href: "/admin/subjects", label: "Subjects", desc: "Programmes & syllabus codes", icon: BookOpen },
  { href: "/admin/exams", label: "Exams", desc: "Date sheets & paper previews", icon: CalendarDays },
  { href: "/admin/feed", label: "Feed hero", desc: "Hero slots, promos & row order", icon: LayoutGrid },
  { href: "/admin/users", label: "Users", desc: "Roles, badges, bans & exports", icon: Users },
  { href: "/admin/reviews", label: "Reviews", desc: "Approve, hide or purge", icon: Star },
  { href: "/admin/integrations", label: "Integrations", desc: "API keys & MCP tokens", icon: Plug },
  { href: "/admin/seo", label: "Search & SEO", desc: "Index health & metadata", icon: Globe },
  { href: "/admin/ops", label: "Ops console", desc: "Sessions, tokens & runtime", icon: Activity },
  { href: "/admin/audit", label: "Audit ledger", desc: "Every privileged action", icon: ScrollText },
  { href: "/admin/settings", label: "Settings", desc: "Platform-wide configuration", icon: Settings },
  { href: "/admin/access", label: "Access", desc: "Operator kill switches", icon: Shield },
];

function sevenDaysAgoIso() {
  return new Date(Date.now() - 7 * 86_400_000).toISOString();
}

function buildLast7DaysKeys() {
  const days: { key: string; label: string }[] = [];
  const now = new Date();
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(d);
    days.push({ key, label });
  }
  return days;
}

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const purged = typeof sp.purged === "string" ? Number(sp.purged) : null;
  const error = typeof sp.error === "string" ? sp.error : null;

  const db = await getDb();
  const sevenDaysAgo = sevenDaysAgoIso();

  const [
    counts,
    pendingArticlesCount,
    userSummary,
    pending,
    hidden,
    env,
    platform,
    resourceKinds,
    articleStatuses,
    yellowCountRows,
    recentArticleDates,
    recentUserDates,
    recentCommentDates,
  ] = await Promise.all([
    getAdminCounts(),
    countPendingArticles(),
    listAdminUsers(),
    listContributions("pending"),
    listAdminReviews("rejected"),
    getEnv(),
    getAdminPlatformCounts(),
    db
      .select({ kind: resources.kind, count: sql<number>`count(*)` })
      .from(resources)
      .where(eq(resources.status, "published"))
      .groupBy(resources.kind),
    db
      .select({ status: articles.status, count: sql<number>`count(*)` })
      .from(articles)
      .groupBy(articles.status),
    db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(eq(users.yellowBadge, 1)),
    db
      .select({ createdAt: articles.createdAt })
      .from(articles)
      .where(gte(articles.createdAt, sevenDaysAgo)),
    db
      .select({ createdAt: users.createdAt })
      .from(users)
      .where(gte(users.createdAt, sevenDaysAgo)),
    db
      .select({ createdAt: comments.createdAt })
      .from(comments)
      .where(gte(comments.createdAt, sevenDaysAgo)),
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
      description: "First articles from members awaiting editorial approval.",
      value: pendingArticlesCount,
      href: "/admin/articles?status=pending",
    },
    {
      label: "Hidden reviews",
      description: "Rejected reviews ready to restore or purge.",
      value: counts.hiddenReviews,
      href: "/admin/reviews?status=rejected",
    },
  ];
  const waiting = queues.reduce((sum, queue) => sum + queue.value, 0);

  const kpis = [
    {
      label: "Accounts",
      value: userSummary.stats.total,
      hint: `${userSummary.stats.verified} verified · ${userSummary.stats.banned} banned`,
      href: "/admin/users",
    },
    {
      label: "Active sessions",
      value: platform.activeSessions,
      hint: "Signed-in devices right now",
      href: "/admin/ops",
    },
    {
      label: "Pending queue",
      value: waiting,
      hint: waiting === 0 ? "All clear" : "Needs moderation",
      href: waiting > 0 ? "/admin/contributions" : "/admin/articles",
      accent: waiting > 0,
    },
    {
      label: "Audit rows",
      value: platform.auditRows,
      hint: `${platform.diaryEntries} diary pages · ${platform.creatorTokens} tokens`,
      href: "/admin/audit",
    },
  ];

  const kindMap = new Map(resourceKinds.map((r) => [r.kind, Number(r.count)]));
  const statusMap = new Map(articleStatuses.map((a) => [a.status, Number(a.count)]));

  const publishedArticles = statusMap.get("published") ?? 0;
  const draftArticles = statusMap.get("draft") ?? 0;
  const rejectedArticles = statusMap.get("rejected") ?? 0;

  const catalogSlices: PieSlice[] = [
    { label: "Articles", value: publishedArticles, color: "#c8f169" },
    { label: "Notes", value: kindMap.get("note") ?? 0, color: "#60a5fa" },
    { label: "Papers", value: kindMap.get("paper") ?? 0, color: "#f59e0b" },
    { label: "Videos", value: kindMap.get("video") ?? 0, color: "#a78bfa" },
    { label: "Books", value: kindMap.get("resource") ?? 0, color: "#34d399" },
  ];

  const moderationSlices: PieSlice[] = [
    { label: "Published articles", value: publishedArticles, color: "#c8f169" },
    { label: "Pending queue", value: waiting, color: "#f59e0b" },
    { label: "Drafts", value: draftArticles, color: "#60a5fa" },
    { label: "Rejected / hidden", value: rejectedArticles + counts.hiddenReviews, color: "#ef4444" },
  ];

  const yellowUsers = Number(yellowCountRows[0]?.count ?? 0);
  const blueUsers = userSummary.stats.verified;
  const bannedUsers = userSummary.stats.banned;
  const standardUsers = Math.max(0, userSummary.stats.total - blueUsers - yellowUsers - bannedUsers);

  const userSlices: PieSlice[] = [
    { label: "Standard", value: standardUsers, color: "#71717a" },
    { label: "Blue verified", value: blueUsers, color: "#38bdf8" },
    { label: "Yellow badge", value: yellowUsers, color: "#facc15" },
    { label: "Suspended", value: bannedUsers, color: "#ef4444" },
  ];

  const days = buildLast7DaysKeys();
  const weeklyActivity: DailyBarPoint[] = days.map((day) => ({
    label: day.label,
    articles: recentArticleDates.filter((r) => r.createdAt.startsWith(day.key)).length,
    users: recentUserDates.filter((r) => r.createdAt.startsWith(day.key)).length,
    comments: recentCommentDates.filter((r) => r.createdAt.startsWith(day.key)).length,
  }));

  return (
    <div className="space-y-8">
      {/* Header + Quick Actions */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-lime">
              Launch 1.5
            </p>
            <h1 className="mt-1 font-sans text-2xl font-semibold tracking-tight text-[#f4f4f5] sm:text-3xl">
              Command center
            </h1>
            <p className="mt-1 text-sm text-[#a1a1aa]">
              Moderation queues, analytics charts, and direct access to every console.
            </p>
          </div>
          <p className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-[#a1a1aa]">
            Press <span className="text-[#f4f4f5]">Ctrl/⌘ + K</span> to jump anywhere
          </p>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {QUICK_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-[#121316] px-3 text-xs font-medium text-[#f4f4f5] transition-colors hover:border-lime/50 hover:text-lime"
              >
                <Icon className="size-3.5 text-lime" aria-hidden />
                {action.label}
              </Link>
            );
          })}
        </div>
      </section>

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

      {!emailConfigured || !turnstileConfigured ? (
        <div className="grid gap-3 md:grid-cols-2">
          {!emailConfigured ? (
            <AdminNotice tone="warning" title="Drop emails not configured">
              Set <code>BREVO_API_KEY</code> and <code>EMAIL_FROM</code> to deliver Gmail alerts.
            </AdminNotice>
          ) : null}
          {!turnstileConfigured ? (
            <AdminNotice tone="warning" title="Turnstile not configured">
              Forms use honeypot + per-IP rate limits until <code>TURNSTILE_SITE_KEY</code> and{" "}
              <code>TURNSTILE_SECRET_KEY</code> are set.
            </AdminNotice>
          ) : null}
        </div>
      ) : null}

      {/* KPI Tiles */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Link
            key={kpi.label}
            href={kpi.href}
            className="group rounded-xl border border-white/10 bg-[#121316] p-4 transition-colors hover:border-white/25"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#a1a1aa]">
              {kpi.label}
            </p>
            <p
              className={cn(
                "mt-2 font-mono text-2xl font-bold tabular-nums sm:text-3xl",
                kpi.accent ? "text-lime" : "text-[#f4f4f5]",
              )}
            >
              {kpi.value}
            </p>
            <p className="mt-1 truncate text-[11px] text-[#a1a1aa]">{kpi.hint}</p>
          </Link>
        ))}
      </section>

      {/* Live Pie / Donut + 7-Day Activity Charts */}
      <AdminCharts
        catalogSlices={catalogSlices}
        moderationSlices={moderationSlices}
        userSlices={userSlices}
        weeklyActivity={weeklyActivity}
      />

      {/* Moderation Queues */}
      <section className="overflow-hidden rounded-xl border border-white/10 bg-[#121316]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3 sm:px-5">
          <h2 className="text-sm font-semibold text-[#f4f4f5]">Needs a decision</h2>
          <span className="font-mono text-[11px] text-[#a1a1aa]">
            {waiting === 0 ? "Queue clear" : `${waiting} waiting`}
          </span>
        </div>

        {waiting === 0 ? (
          <div className="p-4">
            <AdminEmptyState title="The queue is clear">
              New suggestions, first articles and reported reviews appear here.
            </AdminEmptyState>
          </div>
        ) : (
          <ul className="divide-y divide-white/10">
            {queues.map((queue) => (
              <li key={queue.label}>
                <Link
                  href={queue.href}
                  className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-white/[0.03] sm:px-5"
                >
                  <span
                    className={cn(
                      "inline-flex min-w-10 items-center justify-center rounded-lg px-2 py-1 font-mono text-sm font-semibold tabular-nums",
                      queue.value > 0
                        ? "bg-lime/15 text-lime"
                        : "bg-white/[0.06] text-[#a1a1aa]",
                    )}
                  >
                    {String(queue.value).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-[#f4f4f5]">{queue.label}</span>
                    <span className="block truncate text-xs text-[#a1a1aa]">{queue.description}</span>
                  </span>
                  <ArrowUpRight
                    className="size-4 shrink-0 text-[#a1a1aa] transition-colors group-hover:text-lime"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* All Consoles Directory */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#f4f4f5]">All consoles</h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {DIRECTORY_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-start gap-3 rounded-xl border border-white/10 bg-[#121316] p-3.5 transition-colors hover:border-white/25 hover:bg-[#16181c]"
              >
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-[#a1a1aa] group-hover:text-lime">
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2 text-sm font-medium text-[#f4f4f5]">
                    <span className="truncate">{item.label}</span>
                    <ArrowUpRight className="size-3.5 shrink-0 text-[#a1a1aa] opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-[#a1a1aa]">{item.desc}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recent Feeds */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-white/10 bg-[#121316]">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#f4f4f5]">
              <Inbox className="size-4 text-[#a1a1aa]" aria-hidden />
              Latest suggestions
            </h2>
            <Link href="/admin/contributions" className="text-xs text-[#a1a1aa] hover:text-lime">
              View all
            </Link>
          </div>
          {pending.length > 0 ? (
            <ul className="divide-y divide-white/10">
              {pending.slice(0, 5).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-[#f4f4f5]">{item.title}</p>
                    <p className="truncate text-xs text-[#a1a1aa]">
                      {kindLabel(item.kind)} · {item.contributorName}
                    </p>
                  </div>
                  <Link
                    href="/admin/contributions"
                    className="shrink-0 rounded-md border border-white/10 px-2.5 py-1 text-xs text-[#a1a1aa] hover:border-lime/50 hover:text-lime"
                  >
                    Decide
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-xs text-[#a1a1aa]">Nothing waiting. The queue is clear.</p>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-white/10 bg-[#121316]">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
            <h2 className="text-sm font-semibold text-[#f4f4f5]">Recently hidden reviews</h2>
            <Link href="/admin/reviews?status=rejected" className="text-xs text-[#a1a1aa] hover:text-lime">
              View all
            </Link>
          </div>
          {hidden.length > 0 ? (
            <ul className="divide-y divide-white/10">
              {hidden.slice(0, 4).map((review) => (
                <li key={review.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="text-sm font-medium text-[#f4f4f5]">{review.name}</span>
                    <Stars rating={review.rating} />
                    <span className="ml-auto text-[11px] text-[#a1a1aa]">
                      {formatDate(review.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-[#a1a1aa]">{review.body}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-6 text-xs text-[#a1a1aa]">No hidden reviews.</p>
          )}
        </section>
      </div>

      {/* Retention */}
      <section className="rounded-xl border border-white/10 bg-[#121316] p-4">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-[#a1a1aa] hover:text-[#f4f4f5] [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2">
              <Trash2 className="size-3.5" aria-hidden />
              Data retention (purge hidden records older than 30 days)
            </span>
            <span className="font-mono">+ / −</span>
          </summary>
          <div className="mt-4 max-w-2xl border-t border-white/10 pt-3">
            <p className="text-xs leading-relaxed text-[#a1a1aa]">
              Hidden reviews and rejected suggestions older than 30 days are deleted permanently.
              Published content is never touched.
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
