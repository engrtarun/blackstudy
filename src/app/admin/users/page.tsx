import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Search } from "lucide-react";
import { listAdminUsers } from "@/db/article-queries";
import { getAdminSession } from "@/lib/security";
import { listActiveSessionsForUsers } from "@/lib/session-queries";
import { toSessionDisplay } from "@/lib/session-display";
import {
  AdminUserRow,
  CreateAdminUserPanel,
} from "@/components/admin/admin-users-manager";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Manage users",
  robots: { index: false, follow: false },
};

const DONE_MESSAGES: Record<string, string> = {
  verified: "Blue verified tick granted.",
  unverified: "Blue verified tick removed.",
  "yellow-verified": "Yellow verified tick granted.",
  "yellow-unverified": "Yellow verified tick removed.",
  deleted: "User account and associated articles deleted.",
  "session-revoked": "That device was signed out.",
  "sessions-revoked": "Every device for that user was signed out.",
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

  const filterLinks: { key: typeof filter; label: string; count: number }[] = [
    { key: "all", label: "All", count: stats.total },
    { key: "verified", label: "Blue tick", count: stats.verified },
    { key: "trusted", label: "Trusted", count: stats.trusted },
    { key: "member", label: "Member", count: stats.member },
    { key: "banned", label: "Banned", count: stats.banned },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label text-muted/60">Directory &amp; permissions</p>
          <h1 className="mt-2 font-serif text-3xl text-paper">Users &amp; verified badges</h1>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filterLinks.map((tab) => {
            const active = filter === tab.key;
            const qs = new URLSearchParams();
            if (tab.key !== "all") qs.set("filter", tab.key);
            if (q) qs.set("q", q);
            const href = qs.toString() ? `/admin/users?${qs.toString()}` : "/admin/users";
            return (
              <Link
                key={tab.key}
                href={href}
                className={`rounded-sm border px-3 py-1.5 text-xs ${
                  active
                    ? "border-lime/40 bg-card text-lime"
                    : "border-line text-muted hover:text-paper"
                }`}
              >
                {tab.label} ({tab.count})
              </Link>
            );
          })}
        </div>
      </div>

      {doneKey && DONE_MESSAGES[doneKey] ? (
        <div className="flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          <span>{DONE_MESSAGES[doneKey]}</span>
        </div>
      ) : null}

      <form method="get" action="/admin/users" className="flex flex-wrap gap-3">
        {filter !== "all" ? <input type="hidden" name="filter" value={filter} /> : null}
        <div className="relative min-w-[240px] flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <input
            type="search"
            name="q"
            defaultValue={q}
            maxLength={80}
            placeholder="Search @username, name, Gmail or phone…"
            className="field pl-10"
          />
        </div>
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      <CreateAdminUserPanel />

      {rows.length > 0 ? (
        <ul className="border-b border-line">
          {rows.map((user) => (
            <AdminUserRow key={user.id} user={user} />
          ))}
        </ul>
      ) : (
        <p className="border-t border-line py-8 text-sm text-muted">
          No users match that filter.
        </p>
      )}
    </div>
  );
}
