import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, Plus, Search } from "lucide-react";
import { listAdminResources, listSubjectSemesters } from "@/db/admin-queries";
import type { Resource } from "@/db/schema";
import { getAdminSession } from "@/lib/security";
import { deleteResource, toggleResourceFeatured } from "@/lib/actions/admin-resources";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { cn, formatDate, kindLabel, plural } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Resources",
  robots: { index: false, follow: false },
};

const KINDS: Resource["kind"][] = ["note", "paper", "video", "resource"];
const STATUSES: { value: Resource["status"]; label: string }[] = [
  { value: "pending", label: "Pending" },
  { value: "published", label: "Published" },
  { value: "rejected", label: "Rejected" },
];

const statusTone: Record<Resource["status"], "lime" | "warning" | "neutral"> = {
  published: "lime",
  pending: "warning",
  rejected: "neutral",
};

type Filters = {
  status?: Resource["status"];
  kind?: Resource["kind"];
  semester?: number;
  q?: string;
  page?: number;
};

function listHref(next: Filters) {
  const params = new URLSearchParams();
  if (next.status) params.set("status", next.status);
  if (next.kind) params.set("kind", next.kind);
  if (next.semester) params.set("semester", String(next.semester));
  if (next.q) params.set("q", next.q);
  if (next.page && next.page > 1) params.set("page", String(next.page));
  const query = params.toString();
  return query ? `/admin/resources?${query}` : "/admin/resources";
}

function errorCopy(error: string, count: number) {
  if (error === "has-reviews") {
    return `This resource still has ${plural(count, "review")}. Review history is protected, so it cannot be deleted.`;
  }
  if (error === "missing") return "That resource no longer exists.";
  if (error === "delete-failed") return "That resource could not be deleted. Reload and try again.";
  if (error === "save") return "That resource could not be saved right now.";
  if (error === "origin") return "That request could not be verified. Reload and try again.";
  if (error === "subject") return "Choose a subject that exists.";
  if (error === "invalid") return "Some fields need attention. Check the form and try again.";
  return "That action could not be completed. Reload and check the record.";
}

export default async function AdminResourcesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const done = typeof sp.done === "string" ? sp.done : null;
  const error = typeof sp.error === "string" ? sp.error : null;
  const rawCount = typeof sp.count === "string" ? Number(sp.count) : 0;
  const count = Number.isFinite(rawCount) && rawCount > 0 ? rawCount : 0;

  const statusParam = typeof sp.status === "string" ? sp.status : "";
  const status = STATUSES.find((tab) => tab.value === statusParam)?.value;
  const kindParam = typeof sp.kind === "string" ? sp.kind : "";
  const kind = KINDS.includes(kindParam as Resource["kind"])
    ? (kindParam as Resource["kind"])
    : undefined;
  const semesterParam = typeof sp.semester === "string" ? Number(sp.semester) : 0;
  const semester =
    Number.isInteger(semesterParam) && semesterParam >= 1 ? semesterParam : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const pageParam = typeof sp.page === "string" ? Number(sp.page) : 1;
  const page = Number.isInteger(pageParam) && pageParam >= 1 ? pageParam : 1;

  const [result, semesters] = await Promise.all([
    listAdminResources({ status, kind, semester, q: q || undefined, page }),
    listSubjectSemesters(),
  ]);

  const activeFilters = Boolean(status || kind || semester || q);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label text-muted/60">Library</p>
          <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">Resources</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
            Notes, papers, videos, and reference links all live in one table. Published rows appear
            in the public shelves; pending rows wait for review.
          </p>
        </div>
        <Link href="/admin/resources/new" className={buttonStyles({ size: "sm" })}>
          <Plus className="size-3.5" aria-hidden />
          New resource
        </Link>
      </div>

      {done ? (
        <div className="flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          {done === "created"
            ? "Resource created."
            : done === "saved"
              ? "Resource saved."
              : done === "deleted"
                ? "Resource deleted."
                : done === "featured"
                  ? "Featured flag updated."
                  : "Resource updated."}
        </div>
      ) : null}
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errorCopy(error, count)}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1 border-b border-line pb-3">
        <Link
          href={listHref({ kind, semester, q: q || undefined })}
          className={cn(
            "rounded-sm px-3 py-1.5 text-xs transition-colors",
            !status ? "bg-card text-lime" : "text-muted hover:text-paper",
          )}
        >
          All
        </Link>
        {STATUSES.map((tab) => (
          <Link
            key={tab.value}
            href={listHref({ status: tab.value, kind, semester, q: q || undefined })}
            className={cn(
              "rounded-sm px-3 py-1.5 text-xs transition-colors",
              status === tab.value ? "bg-card text-lime" : "text-muted hover:text-paper",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      <form
        action="/admin/resources"
        method="get"
        className="flex flex-wrap items-end gap-4 rounded-lg border border-line bg-forest/30 p-4"
      >
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <div>
          <label htmlFor="filter-kind" className="field-label mb-2 block">
            Kind
          </label>
          <select
            id="filter-kind"
            name="kind"
            defaultValue={kind ?? ""}
            className="field min-w-40"
          >
            <option value="">All kinds</option>
            {KINDS.map((value) => (
              <option key={value} value={value}>
                {kindLabel(value)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="filter-semester" className="field-label mb-2 block">
            Semester
          </label>
          <select
            id="filter-semester"
            name="semester"
            defaultValue={semester ? String(semester) : ""}
            className="field min-w-40"
          >
            <option value="">All semesters</option>
            {semesters.map((value) => (
              <option key={value} value={value}>
                Semester {value}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-56 grow">
          <label htmlFor="filter-q" className="field-label mb-2 block">
            Search
          </label>
          <input
            id="filter-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Title, subject, chapter, tag"
            className="field"
          />
        </div>
        <Button type="submit" variant="outline" size="sm">
          <Search className="size-3.5" aria-hidden />
          Apply
        </Button>
        {activeFilters ? (
          <Link href="/admin/resources" className={buttonStyles({ variant: "ghost", size: "sm" })}>
            Clear
          </Link>
        ) : null}
      </form>

      {result.items.length > 0 ? (
        <>
          <ul>
            {result.items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-4 border-b border-line py-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="quiet">{kindLabel(item.kind)}</Badge>
                    <Badge tone={statusTone[item.status]}>{item.status}</Badge>
                    {item.featured ? <Badge tone="lime">Featured</Badge> : null}
                    <span className="label text-muted/50">
                      Sem {item.semester} · {item.subjectName}
                    </span>
                  </div>
                  <Link
                    href={`/admin/resources/${item.id}`}
                    className="mt-2 block font-serif text-lg leading-snug text-paper hover:text-lime"
                  >
                    {item.title}
                  </Link>
                  <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">
                    {item.description}
                  </p>
                  <p className="label mt-2 text-muted/60">
                    {item.contributorName} · updated {formatDate(item.updatedAt)}
                    {item.status === "published" ? (
                      <>
                        {" · "}
                        <Link href={`/library/${item.slug}`} className="hover:text-paper">
                          Public page
                        </Link>
                      </>
                    ) : null}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/admin/resources/${item.id}`}
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    Edit
                  </Link>
                  <form action={toggleResourceFeatured}>
                    <input type="hidden" name="id" value={item.id} />
                    <Button type="submit" variant="ghost" size="sm">
                      {item.featured ? "Unfeature" : "Feature"}
                    </Button>
                  </form>
                  <form action={deleteResource}>
                    <input type="hidden" name="id" value={item.id} />
                    <Button type="submit" variant="danger" size="sm">
                      Delete
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>

          {result.pageCount > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="label text-muted/50">
                Page {result.page} of {result.pageCount} · {plural(result.total, "resource")}
              </p>
              <div className="flex gap-2">
                {result.page > 1 ? (
                  <Link
                    href={listHref({
                      status,
                      kind,
                      semester,
                      q: q || undefined,
                      page: result.page - 1,
                    })}
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    Previous
                  </Link>
                ) : null}
                {result.page < result.pageCount ? (
                  <Link
                    href={listHref({
                      status,
                      kind,
                      semester,
                      q: q || undefined,
                      page: result.page + 1,
                    })}
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    Next
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <p className="rounded-sm border border-dashed border-line px-4 py-12 text-center text-sm text-muted">
          {activeFilters ? "No resources match these filters." : "No resources yet."}
        </p>
      )}
    </div>
  );
}
