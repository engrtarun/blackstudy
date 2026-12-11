import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, ScrollText, Trash2 } from "lucide-react";
import { listAdminAudit } from "@/lib/admin-audit";
import type { AdminAuditEntry } from "@/lib/admin-audit";
import { auditActionLabel, maskIpHash } from "@/lib/admin-audit-format";
import { pruneAuditLogAction } from "@/lib/actions/admin-ops";
import { getAdminSession } from "@/lib/security";
import {
  AdminEmptyState,
  AdminNotice,
  AdminPageHeader,
  AdminPanel,
} from "@/components/admin/admin-ui";
import { Button } from "@/components/ui/button";
import { formatDate, formatRelativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Audit ledger",
  robots: { index: false, follow: false },
};

const TARGET_TYPES = [
  "user",
  "diary_entry",
  "article",
  "integration",
  "system",
  "cloudflare",
] as const;

const TARGET_LABELS: Record<string, string> = {
  user: "Account",
  diary_entry: "Diary page",
  article: "Article",
  integration: "Integration",
  system: "System",
  cloudflare: "Cloudflare",
};

const DAY = 24 * 60 * 60 * 1000;

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const startOf = (value: Date) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diff = Math.round((startOf(today) - startOf(date)) / DAY);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
}

function groupByDay(items: AdminAuditEntry[]) {
  const groups: { key: string; label: string; items: AdminAuditEntry[] }[] = [];
  for (const item of items) {
    const key = new Date(item.createdAt).toDateString();
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.items.push(item);
    } else {
      groups.push({ key, label: dayLabel(item.createdAt), items: [item] });
    }
  }
  return groups;
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const action = typeof sp.action === "string" ? sp.action.trim() : "";
  const targetType = typeof sp.targetType === "string" ? sp.targetType : "";
  const days = typeof sp.days === "string" ? Number(sp.days) : 30;
  const done = typeof sp.done === "string" ? sp.done : "";
  const count = typeof sp.count === "string" ? Number(sp.count) : null;
  const hasFilter = Boolean(action || targetType || (days && days !== 30));

  const { items, total } = await listAdminAudit({
    action: action || undefined,
    targetType: TARGET_TYPES.includes(targetType as (typeof TARGET_TYPES)[number])
      ? targetType
      : undefined,
    days: Number.isFinite(days) && days > 0 ? days : 30,
    limit: 100,
  });

  const groups = groupByDay(items);
  const exportQuery = new URLSearchParams();
  if (action) exportQuery.set("action", action);
  if (targetType) exportQuery.set("targetType", targetType);
  if (days) exportQuery.set("days", String(days));

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="Accountability"
        title="Audit ledger"
        description="Who looked at private content, what changed and why. Diary bodies are never copied here."
        meta={
          <p className="font-mono text-xs text-muted">
            {total} row{total === 1 ? "" : "s"} in the selected window
          </p>
        }
        actions={
          <a
            href={`/admin/audit/export?${exportQuery.toString()}`}
            className="inline-flex items-center gap-2 text-xs text-muted hover:text-lime"
          >
            <Download className="size-3.5" aria-hidden />
            Export CSV
          </a>
        }
      />

      {done === "audit-pruned" ? (
        <AdminNotice tone="success">
          Pruned old audit rows
          {count !== null && Number.isFinite(count) ? ` (${count})` : ""}.
        </AdminNotice>
      ) : null}

      <form
        method="get"
        action="/admin/audit"
        className="flex flex-wrap items-end gap-x-4 gap-y-3 border-y border-line py-3"
      >
        <label className="text-xs text-muted">
          Action contains
          <input
            name="action"
            defaultValue={action}
            placeholder="diary.view"
            className="field mt-1 h-9 w-48 font-mono text-xs"
          />
        </label>
        <label className="text-xs text-muted">
          Target
          <select name="targetType" defaultValue={targetType} className="field mt-1 h-9 text-xs">
            <option value="">Any target</option>
            {TARGET_TYPES.map((type) => (
              <option key={type} value={type}>
                {TARGET_LABELS[type]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-muted">
          Window
          <select name="days" defaultValue={String(Number.isFinite(days) ? days : 30)} className="field mt-1 h-9 text-xs">
            <option value="7">7 days</option>
            <option value="30">30 days</option>
            <option value="90">90 days</option>
            <option value="365">1 year</option>
          </select>
        </label>
        <Button type="submit" size="sm" variant="outline">
          Apply filters
        </Button>
        {hasFilter ? (
          <Link href="/admin/audit" className="self-center text-xs text-muted hover:text-paper">
            Clear
          </Link>
        ) : null}
        <span className="ml-auto self-center font-mono text-xs text-muted">
          showing {items.length} of {total}
        </span>
      </form>

      {items.length === 0 ? (
        <AdminEmptyState title="Nothing recorded in this window">
          Diary views and destructive admin actions appear here. Try a wider window or clear the
          filters.
        </AdminEmptyState>
      ) : (
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group.key}>
              <div className="z-10 -mx-1 flex items-baseline justify-between gap-3 bg-ink/95 px-1 py-2 backdrop-blur md:sticky md:top-14">
                <h2 className="font-serif text-lg text-paper">{group.label}</h2>
                <span className="font-mono text-[0.7rem] text-muted">
                  {group.items.length} event{group.items.length === 1 ? "" : "s"}
                </span>
              </div>
              <ul className="divide-y divide-line border-y border-line">
                {group.items.map((item) => {
                  const target =
                    item.targetType === "user" && item.targetId ? (
                      <Link
                        href={`/admin/users/${item.targetId}`}
                        className="font-mono text-[0.7rem] text-lime hover:underline"
                      >
                        {item.targetLabel ?? item.targetId.slice(0, 8)}
                      </Link>
                    ) : item.targetLabel ? (
                      <span className="font-mono text-[0.7rem] text-muted">{item.targetLabel}</span>
                    ) : null;

                  let metadata: string | null = null;
                  if (item.metadata !== "{}") {
                    try {
                      const parsed = JSON.parse(item.metadata) as Record<string, unknown>;
                      metadata = Object.entries(parsed)
                        .map(([key, value]) => `${key}: ${String(value)}`)
                        .join(" · ");
                    } catch {
                      metadata = item.metadata;
                    }
                  }

                  return (
                    <li key={item.id} className="py-3">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <ScrollText className="size-3.5 shrink-0 translate-y-0.5 text-lime" aria-hidden />
                        <span className="text-sm text-paper">{auditActionLabel(item.action)}</span>
                        {target ? (
                          <>
                            <span className="text-muted" aria-hidden>
                              on
                            </span>
                            {target}
                          </>
                        ) : null}
                        <span className="ml-auto shrink-0 text-xs text-muted" title={formatDate(item.createdAt, "long")}>
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>

                      {item.reason ? (
                        <p className="mt-1 max-w-3xl text-sm leading-6 text-paper/85">{item.reason}</p>
                      ) : (
                        <p className="mt-1 text-xs text-muted">No reason recorded.</p>
                      )}

                      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[0.7rem] text-muted">
                        <span className="font-mono text-muted">{item.action}</span>
                        <span aria-hidden>·</span>
                        <span>{TARGET_LABELS[item.targetType] ?? item.targetType}</span>
                        <span aria-hidden>·</span>
                        <span>IP {maskIpHash(item.ipHash) ?? "unavailable"}</span>
                        {metadata ? (
                          <>
                            <span aria-hidden>·</span>
                            <span className="max-w-full truncate font-mono" title={metadata}>
                              {metadata}
                            </span>
                          </>
                        ) : null}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <AdminPanel
        title="Retention"
        description="Rows are kept for 180 days by default. Pruning is itself audited, so a gap in the ledger is explainable. Minimum retention is 30 days."
      >
        <details className="group">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs text-muted hover:text-paper [&::-webkit-details-marker]:hidden">
            <Trash2 className="size-3.5" aria-hidden />
            Prune older rows
            <span className="group-open:hidden">+</span>
            <span className="hidden group-open:inline">−</span>
          </summary>
          <form action={pruneAuditLogAction} className="mt-4 flex flex-wrap items-end gap-3">
            <label className="text-xs text-muted">
              Keep last
              <select name="days" defaultValue="180" className="field mt-1 h-9 text-xs">
                <option value="90">90 days</option>
                <option value="180">180 days</option>
                <option value="365">1 year</option>
              </select>
            </label>
            <label className="text-xs text-muted">
              Reason
              <input
                name="reason"
                required
                minLength={3}
                maxLength={240}
                placeholder="e.g. scheduled retention run"
                className="field mt-1 h-9 w-64 text-xs"
              />
            </label>
            <Button type="submit" size="sm" variant="outline">
              Prune older rows
            </Button>
          </form>
          <p className="mt-3 max-w-2xl text-[0.7rem] leading-5 text-muted">
            The ledger is append-only by convention. Do not edit rows by hand. Export the CSV before
            cutting the window if those rows matter.
          </p>
        </details>
      </AdminPanel>
    </div>
  );
}
