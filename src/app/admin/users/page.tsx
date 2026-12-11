import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Search, X } from "lucide-react";
import { listAdminUsers } from "@/db/article-queries";
import { getAdminSession } from "@/lib/security";
import { listActiveSessionsForUsers } from "@/lib/session-queries";
import { toSessionDisplay } from "@/lib/session-display";
import {
  AdminUserRow,
  CreateAdminUserPanel,
} from "@/components/admin/admin-users-manager";
import {
  AdminEmptyState,
  AdminNotice,
  AdminPageHeader,
  AdminTabs,
} from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Manage users",
  robots: { index: false, follow: false },
};

const DONE_MESSAGES: Record<string, string> = {
  verified: "Blue tick granted. The account now ranks first in search and threads.",
  unverified: "Blue tick removed.",
  "yellow-verified": "Yellow tick granted.",
  "yellow-unverified": "Yellow tick removed.",
  deleted: "Account deleted with its articles. This cannot be undone.",
  "session-revoked": "That device was signed out.",
  "sessions-revoked": "Every device for that account was signed out.",
  "session-missing": "That session was already gone.",
};

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const filter =
    sp.filter === "verified" ||
    sp.filter === "trusted" ||
    sp.filter === "member" ||
    sp.filter === "banned"
      ? sp.filter
      : "all";
  const doneKey = typeof sp.done === "string" ? sp.done : undefined;

  const { items, stats } = await listAdminUsers({ q: q || undefined, filter });
  const sessionsByUser = await listActiveSessionsForUsers(items.map((user) => user.id));
  const rows = items.map((user) => ({
    ...user,
    sessions: (sessionsByUser.get(user.id) ?? []).map(toSessionDisplay),
  }));
  const activeSessions = rows.reduce((sum, user) => sum + user.sessions.length, 0);

  const filterLinks: { key: typeof filter; label: string; count: number }[] = [
    { key: "all", label: "All", count: stats.total },
    { key: "verified", label: "Blue tick", count: stats.verified },
    { key: "trusted", label: "Trusted", count: stats.trusted },
    { key: "member", label: "Member", count: stats.member },
    { key: "banned", label: "Banned", count: stats.banned },
  ];

  function filterHref(key: typeof filter) {
    const params = new URLSearchParams();
    if (key !== "all") params.set("filter", key);
    if (q) params.set("q", q);
    const query = params.toString();
    return query ? `/admin/users?${query}` : "/admin/users";
  }

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="People"
        title="Users"
        description="Every account, its contact, sign-in method and access. Open a row for the diary, device list and password recovery."
        meta={
          <p className="font-mono text-xs text-muted">
            {stats.total} accounts · {activeSessions} active sign-ins
          </p>
        }
        actions={
          <Link href="/admin/audit" className="text-xs text-muted hover:text-lime">
            Audit ledger →
          </Link>
        }
      />

      {doneKey && DONE_MESSAGES[doneKey] ? (
        <AdminNotice tone="success">{DONE_MESSAGES[doneKey]}</AdminNotice>
      ) : null}

      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line">
          <AdminTabs
            className="-mb-px"
            items={filterLinks.map((tab) => ({
              href: filterHref(tab.key),
              label: tab.label,
              active: filter === tab.key,
              count: tab.count,
            }))}
          />

          <form method="get" action="/admin/users" className="flex min-w-[260px] flex-1 justify-end gap-2 pb-2 md:max-w-md">
            {filter !== "all" ? <input type="hidden" name="filter" value={filter} /> : null}
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                type="search"
                name="q"
                defaultValue={q}
                maxLength={80}
                placeholder="Search name, @handle, Gmail or phone"
                aria-label="Search users"
                className="field h-9 pl-9 text-sm"
              />
            </div>
            <Button type="submit" size="sm" variant="outline">
              Search
            </Button>
            {q ? (
              <Link
                href={filterHref(filter)}
                aria-label="Clear search"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-sm border border-line text-muted hover:text-paper"
              >
                <X className="size-4" aria-hidden />
              </Link>
            ) : null}
          </form>
        </div>

        <CreateAdminUserPanel />

        {rows.length > 0 ? (
          <>
            <div className="flex items-center justify-between border-b border-line pb-2">
              <p className="label text-muted">Account</p>
              <p className="label text-muted">Actions</p>
            </div>
            <ul>
              {rows.map((user) => (
                <AdminUserRow key={user.id} user={user} />
              ))}
            </ul>
            <p className="border-t border-line pt-3 text-xs text-muted">
              Showing {rows.length} of {stats.total}. {q ? `Filtered by “${q}”.` : "Newest first."}
            </p>
          </>
        ) : (
          <AdminEmptyState title="No accounts match" action={<Link href="/admin/users" className="text-xs text-lime hover:underline">Clear filters</Link>}>
            Try a shorter handle, the Gmail address, or a different tab.
          </AdminEmptyState>
        )}
      </div>
    </div>
  );
}
