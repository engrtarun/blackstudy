import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, ExternalLink } from "lucide-react";
import { listContributions } from "@/db/queries";
import type { Contribution } from "@/db/schema";
import { getAdminSession } from "@/lib/security";
import { decideContribution } from "@/lib/actions/admin";
import { findDuplicateResources } from "@/lib/duplicate-detection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, formatDate, kindLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contributions",
  robots: { index: false, follow: false },
};

const tabs = [
  { value: "pending" as const, label: "Pending" },
  { value: "approved" as const, label: "Approved" },
  { value: "rejected" as const, label: "Rejected" },
];

export default async function AdminContributionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const statusParam = typeof sp.status === "string" ? sp.status : "pending";
  const status: Contribution["status"] = ["pending", "approved", "rejected"].includes(statusParam)
    ? (statusParam as Contribution["status"])
    : "pending";
  const done = typeof sp.done === "string" ? sp.done : null;
  const error = typeof sp.error === "string" ? sp.error : null;

  const items = await listContributions(status);
  const duplicateMap = new Map<string, Awaited<ReturnType<typeof findDuplicateResources>>>();
  if (status === "pending" && items.length > 0) {
    const dupResults = await Promise.all(
      items.slice(0, 20).map(async (item) => ({
        id: item.id,
        matches: await findDuplicateResources({
          title: item.title,
          externalUrl: item.url,
          subjectId: item.subjectId ?? undefined,
        }),
      })),
    );
    for (const r of dupResults) {
      if (r.matches.length > 0) duplicateMap.set(r.id, r.matches);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="label text-muted/60">Queue</p>
        <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">Contributions</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          Approving creates a published resource from the suggestion. Check the link, the source, and
          the copyright position first. Rejecting hides it permanently after the retention window.
        </p>
      </div>

      {done ? (
        <div className="flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          Suggestion {done === "approved" ? "approved and published" : "rejected"}.
        </div>
      ) : null}
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error === "subject"
            ? "That suggestion has no subject. It cannot be published as-is."
            : "That action could not be completed. Reload and check the record."}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1 border-b border-line pb-3">
        {tabs.map((tab) => (
          <Link
            key={tab.value}
            href={tab.value === "pending" ? "/admin/contributions" : `/admin/contributions?status=${tab.value}`}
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
          {items.map((item) => (
            <li key={item.id} className="rounded-lg border border-line bg-forest/30 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="quiet">{kindLabel(item.kind)}</Badge>
                    {item.source === "mcp" ? <Badge tone="quiet">MCP</Badge> : null}
                    {item.examYear ? <Badge tone="quiet">{item.examYear}</Badge> : null}
                    <span className="label text-muted/50">
                      {item.subjectName ? `${item.subjectName} · Sem ${item.semester ?? "—"}` : "No subject"}
                    </span>
                  </div>
                  <h2 className="mt-3 font-serif text-xl leading-snug text-paper">{item.title}</h2>
                  <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">{item.description}</p>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="mt-3 inline-flex items-center gap-1.5 break-all font-mono text-xs text-paper/60 hover:text-lime"
                  >
                    {item.url}
                    <ExternalLink className="size-3 shrink-0" aria-hidden />
                  </a>
                  {item.fileUrl && item.fileUrl !== item.url ? (
                    <a
                      href={item.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex items-center gap-1.5 break-all font-mono text-xs text-lime/80 hover:text-lime"
                    >
                      Uploaded {item.fileMimeType === "application/pdf" ? "PDF" : "image"}
                      <ExternalLink className="size-3 shrink-0" aria-hidden />
                    </a>
                  ) : null}
                  {item.solutionUrl || item.solutionFileUrl ? (
                    <a
                      href={item.solutionUrl ?? item.solutionFileUrl ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="mt-2 ml-0 inline-flex items-center gap-1.5 break-all font-mono text-xs text-[#e6b36a] hover:text-lime sm:ml-3"
                    >
                      Answer key
                      <ExternalLink className="size-3 shrink-0" aria-hidden />
                    </a>
                  ) : null}
                  <p className="mt-3 text-xs text-muted/60">
                    From {item.contributorName} · {formatDate(item.createdAt)}
                    {item.reviewedAt ? ` · Reviewed ${formatDate(item.reviewedAt)}` : ""}
                  </p>
                  {duplicateMap.has(item.id) ? (
                    <div className="mt-3 rounded border border-[#e6b36a]/45 bg-[#2a2114] px-3 py-2 text-xs text-[#f5d59c]">
                      <span className="font-medium">Duplicate check: </span>
                      {(duplicateMap.get(item.id) ?? []).map((d, idx) => (
                        <span key={d.id}>
                          {idx > 0 ? ", " : ""}
                          <Link href={`/admin/resources/${d.id}`} className="underline hover:text-lime">
                            {d.title}
                          </Link>{" "}
                          ({d.reason.replace("_", " ")})
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
                {item.publishedSlug ? (
                  <Link
                    href={`/library/${item.publishedSlug}`}
                    className="label inline-flex items-center gap-1.5 text-paper/60 hover:text-lime"
                  >
                    View entry
                    <ExternalLink className="size-3" aria-hidden />
                  </Link>
                ) : null}
              </div>

              {item.status === "pending" ? (
                <form action={decideContribution} className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                  <input type="hidden" name="id" value={item.id} />
                  <Button type="submit" name="decision" value="approve" size="sm">
                    Approve and publish
                  </Button>
                  <Button type="submit" name="decision" value="reject" variant="danger" size="sm">
                    Reject
                  </Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-sm border border-dashed border-line px-4 py-12 text-center text-sm text-muted">
          No {status} suggestions.
        </p>
      )}
    </div>
  );
}
