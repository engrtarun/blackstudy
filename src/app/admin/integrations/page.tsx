import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { getEnv } from "@/db";
import {
  getIntegration,
  integrationCounts,
  isIntegrationKind,
  listIntegrations,
  type IntegrationKind,
  type IntegrationRow,
} from "@/db/integration-queries";
import {
  checkIntegrationAction,
  createIntegrationAction,
  deleteIntegrationAction,
  toggleIntegrationAction,
  updateIntegrationAction,
} from "@/lib/actions/admin-integrations";
import { getAdminSession } from "@/lib/security";
import { AdminEmptyState, AdminNotice, AdminPageHeader, AdminTabs } from "@/components/admin/admin-ui";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { formatRelativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Integrations",
  robots: { index: false, follow: false },
};

const doneMessages: Record<string, string> = {
  created: "Integration added to the registry.",
  updated: "Integration updated.",
  deleted: "Integration removed from the registry.",
  enabled: "Integration enabled.",
  disabled: "Integration disabled.",
  checked: "Check finished. The result is on the row.",
};

const errorMessages: Record<string, string> = {
  origin: "That request could not be verified. Reload and try again.",
  invalid: "Some fields were not valid. Check the form and try again.",
  duplicate: "Another integration already uses that name.",
  missing: "That integration no longer exists. It may have been deleted in another tab.",
  host: "The check could not read the current host. Reload and try again.",
};

const kindLabels: Record<IntegrationKind, string> = {
  mcp: "MCP",
  api: "API",
  plugin: "Plugin",
  webhook: "Webhook",
};

function statusLabel(row: IntegrationRow) {
  if (row.status === "unknown") return "Not checked";
  return row.status === "ok" ? "Reachable" : "Failing";
}

export default async function AdminIntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const rawKind = typeof sp.kind === "string" ? sp.kind : "";
  const kind = rawKind && isIntegrationKind(rawKind) ? rawKind : undefined;
  const query = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const editId = typeof sp.edit === "string" ? sp.edit : "";
  const done = typeof sp.done === "string" ? sp.done : "";
  const error = typeof sp.error === "string" ? sp.error : "";

  const [rows, counts, editing, env] = await Promise.all([
    listIntegrations({ kind, query }),
    integrationCounts(),
    editId ? getIntegration(editId) : Promise.resolve(null),
    getEnv(),
  ]);

  const envValues = env as unknown as Record<string, unknown>;
  const credentialReady = (name: string | null) =>
    name ? Boolean(envValues[name]) : null;

  function listHref(nextKind?: IntegrationKind) {
    const params = new URLSearchParams();
    if (nextKind) params.set("kind", nextKind);
    if (query) params.set("q", query);
    const qs = params.toString();
    return qs ? `/admin/integrations?${qs}` : "/admin/integrations";
  }

  function editHref(id: string) {
    const params = new URLSearchParams({ edit: id });
    if (kind) params.set("kind", kind);
    if (query) params.set("q", query);
    return `/admin/integrations?${params.toString()}`;
  }

  return (
    <div className="space-y-8">
      <AdminPageHeader
        eyebrow="Platform"
        title="Integrations"
        description="MCP servers, APIs, plugins and webhooks the project uses. The registry stores the env var name that holds a credential, never the value. Removing a row does not uninstall code."
        meta={
          <p className="font-mono text-xs text-muted">
            {counts.all} registered · {counts.mcp} MCP · {counts.api} API · {counts.plugin} plugins ·{" "}
            {counts.webhook} webhooks
          </p>
        }
        actions={
          <Link
            href="/admin/audit?targetType=integration"
            className="text-xs text-muted hover:text-lime"
          >
            Audit ledger →
          </Link>
        }
      />

      {done ? <AdminNotice tone="success">{doneMessages[done] ?? "Saved."}</AdminNotice> : null}
      {error ? (
        <AdminNotice tone="danger">
          {errorMessages[error] ?? "That action could not be completed. Reload and try again."}
        </AdminNotice>
      ) : null}
      {editId && !editing ? (
        <AdminNotice tone="warning">{errorMessages.missing}</AdminNotice>
      ) : null}

      {editing ? (
        <section className="border border-line bg-forest/30">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-sm font-medium text-paper">Edit {editing.name}</h2>
              <p className="mt-1 text-xs text-muted">
                Last checked{" "}
                {editing.lastCheckedAt ? formatRelativeTime(editing.lastCheckedAt) : "never"}.
              </p>
            </div>
            <Link href={listHref(kind)} className="text-xs text-muted hover:text-lime">
              Cancel
            </Link>
          </div>
          <div className="p-5">
            <IntegrationForm action={updateIntegrationAction} row={editing} />
          </div>
        </section>
      ) : (
        <details className="group border border-line">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-sm text-paper [&::-webkit-details-marker]:hidden">
            <Plus className="size-4 text-muted" aria-hidden />
            Add integration
            <span className="ml-auto text-xs text-muted group-open:hidden">Open</span>
            <span className="ml-auto hidden text-xs text-muted group-open:inline">Close</span>
          </summary>
          <div className="border-t border-line p-5">
            <p className="mb-4 max-w-2xl text-xs leading-5 text-muted">
              Add the endpoint and the env var that holds its credential. Do not paste the
              credential itself.
            </p>
            <IntegrationForm action={createIntegrationAction} />
          </div>
        </details>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <AdminTabs
          items={[
            {
              href: listHref(),
              label: "All",
              active: !kind,
              count: counts.all,
            },
            {
              href: listHref("mcp"),
              label: "MCP",
              active: kind === "mcp",
              count: counts.mcp,
            },
            {
              href: listHref("api"),
              label: "APIs",
              active: kind === "api",
              count: counts.api,
            },
            {
              href: listHref("plugin"),
              label: "Plugins",
              active: kind === "plugin",
              count: counts.plugin,
            },
            {
              href: listHref("webhook"),
              label: "Webhooks",
              active: kind === "webhook",
              count: counts.webhook,
            },
          ]}
        />
        <form action="/admin/integrations" method="get" className="flex flex-wrap items-center gap-2">
          {kind ? <input type="hidden" name="kind" value={kind} /> : null}
          <input
            name="q"
            defaultValue={query}
            placeholder="Search name or endpoint"
            aria-label="Search integrations"
            className="field h-9 w-56 text-xs"
          />
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
          {query || kind ? (
            <Link href="/admin/integrations" className="text-xs text-muted hover:text-lime">
              Clear
            </Link>
          ) : null}
        </form>
      </div>

      <section>
        <div className="flex items-center justify-between border-b border-line pb-3">
          <h2 className="text-sm font-medium text-paper">
            {kind ? kindLabels[kind] : "All integrations"}
          </h2>
          <p className="font-mono text-xs text-muted">{rows.length} shown</p>
        </div>

        {rows.length === 0 ? (
          <AdminEmptyState
            title="No integrations in this view"
            action={
              <Link href="/admin/integrations" className="text-xs text-lime hover:text-paper">
                Clear filters →
              </Link>
            }
          >
            Add the first endpoint above, or switch tabs. The registry does not install or remove
            code.
          </AdminEmptyState>
        ) : (
          <ul className="divide-y divide-line border-b border-line">
            {rows.map((row) => {
              const ready = credentialReady(row.authEnv);
              return (
                <li key={row.id} className="py-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <p className="text-sm font-medium text-paper">{row.name}</p>
                        <span className="font-mono text-[0.65rem] uppercase tracking-[0.14em] text-muted">
                          {kindLabels[row.kind]}
                        </span>
                        {!row.enabled ? (
                          <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[0.65rem] uppercase tracking-[0.1em] text-muted">
                            Disabled
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 break-all font-mono text-xs text-muted">{row.endpoint}</p>
                      {row.description ? (
                        <p className="mt-1.5 text-sm leading-6 text-muted">{row.description}</p>
                      ) : null}
                      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.7rem] text-muted">
                        <span>
                          Credential:{" "}
                          {row.authEnv ? (
                            <>
                              <code className="font-mono text-paper">{row.authEnv}</code>{" "}
                              <span className={ready ? "text-lime" : "text-[#e7b37a]"}>
                                {ready ? "set" : "missing"}
                              </span>
                            </>
                          ) : (
                            "none"
                          )}
                        </span>
                        <span>
                          Check:{" "}
                          <span
                            className={
                              row.status === "ok"
                                ? "text-lime"
                                : row.status === "failing"
                                  ? "text-[#f0b4a6]"
                                  : undefined
                            }
                          >
                            {statusLabel(row)}
                          </span>
                        </span>
                        {row.lastCheckedAt ? (
                          <span>Last checked {formatRelativeTime(row.lastCheckedAt)}</span>
                        ) : null}
                      </p>
                      {row.lastError ? (
                        <p className="mt-1 text-[0.7rem] leading-4 text-muted">{row.lastError}</p>
                      ) : null}
                      {row.notes ? (
                        <p className="mt-1.5 text-[0.7rem] leading-4 text-muted">{row.notes}</p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                      <Link
                        href={editHref(row.id)}
                        className="text-muted transition-colors hover:text-lime"
                      >
                        Edit
                      </Link>
                      <form action={checkIntegrationAction}>
                        <input type="hidden" name="id" value={row.id} />
                        <button
                          type="submit"
                          className="text-muted transition-colors hover:text-lime"
                        >
                          Check
                        </button>
                      </form>
                      <form action={toggleIntegrationAction}>
                        <input type="hidden" name="id" value={row.id} />
                        <input type="hidden" name="enabled" value={row.enabled ? "0" : "1"} />
                        <button
                          type="submit"
                          className="text-muted transition-colors hover:text-lime"
                        >
                          {row.enabled ? "Disable" : "Enable"}
                        </button>
                      </form>
                      <details className="inline-block">
                        <summary className="cursor-pointer list-none text-muted transition-colors hover:text-[#f0b4a6] [&::-webkit-details-marker]:hidden">
                          Delete
                        </summary>
                        <form action={deleteIntegrationAction} className="mt-2">
                          <input type="hidden" name="id" value={row.id} />
                          <button
                            type="submit"
                            className="text-[0.7rem] text-[#f0b4a6] transition-colors hover:text-white"
                          >
                            Confirm delete
                          </button>
                        </form>
                      </details>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="max-w-3xl text-xs leading-5 text-muted">
        A check sends one unauthenticated GET with an eight second timeout. A 401, 403 or 405 still
        counts as reachable. The registry never sends a stored credential, and it never stores a
        secret value.
      </p>
    </div>
  );
}

function IntegrationForm({
  action,
  row,
}: {
  action: (formData: FormData) => Promise<void>;
  row?: IntegrationRow;
}) {
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      {row ? <input type="hidden" name="id" value={row.id} /> : null}

      <div>
        <label htmlFor="integration-name" className="label mb-2 block text-muted">
          Name
        </label>
        <input
          id="integration-name"
          name="name"
          required
          minLength={2}
          maxLength={80}
          defaultValue={row?.name ?? ""}
          placeholder="Cloudflare"
          className="field"
        />
      </div>

      <div>
        <label htmlFor="integration-kind" className="label mb-2 block text-muted">
          Kind
        </label>
        <select
          id="integration-kind"
          name="kind"
          defaultValue={row?.kind ?? "mcp"}
          className="field"
        >
          <option value="mcp">MCP</option>
          <option value="api">API</option>
          <option value="plugin">Plugin</option>
          <option value="webhook">Webhook</option>
        </select>
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="integration-endpoint" className="label mb-2 block text-muted">
          Endpoint
        </label>
        <input
          id="integration-endpoint"
          name="endpoint"
          required
          maxLength={500}
          defaultValue={row?.endpoint ?? ""}
          placeholder="/mcp or https://api.example.com"
          className="field font-mono text-xs"
        />
        <p className="mt-1.5 text-xs text-muted">
          A path starting with / is checked against this deployment. An external endpoint must be
          https.
        </p>
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="integration-description" className="label mb-2 block text-muted">
          What it does
        </label>
        <input
          id="integration-description"
          name="description"
          maxLength={280}
          defaultValue={row?.description ?? ""}
          placeholder="Pages, Workers and storage reads for the ops console."
          className="field"
        />
      </div>

      <div>
        <label htmlFor="integration-auth-env" className="label mb-2 block text-muted">
          Credential env var
        </label>
        <input
          id="integration-auth-env"
          name="authEnv"
          maxLength={80}
          defaultValue={row?.authEnv ?? ""}
          placeholder="CLOUDFLARE_API_TOKEN"
          className="field font-mono text-xs"
        />
        <p className="mt-1.5 text-xs text-muted">Name only. Leave empty if none is needed.</p>
      </div>

      <div>
        <label htmlFor="integration-enabled" className="label mb-2 block text-muted">
          State
        </label>
        <select
          id="integration-enabled"
          name="enabled"
          defaultValue={row ? (row.enabled ? "1" : "0") : "1"}
          className="field"
        >
          <option value="1">Enabled</option>
          <option value="0">Disabled</option>
        </select>
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="integration-notes" className="label mb-2 block text-muted">
          Notes
        </label>
        <input
          id="integration-notes"
          name="notes"
          maxLength={500}
          defaultValue={row?.notes ?? ""}
          placeholder="Who owns it, what breaks without it, rotation note."
          className="field"
        />
      </div>

      <div className="sm:col-span-2">
        <SubmitButton pendingLabel="Saving…">
          {row ? "Save changes" : "Add integration"}
        </SubmitButton>
      </div>
    </form>
  );
}
