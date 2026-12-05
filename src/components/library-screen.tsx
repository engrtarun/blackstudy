import Link from "next/link";
import { ArrowLeft, ArrowRight, SlidersHorizontal } from "lucide-react";
import { getSubjectsWithCounts, listResources, PAGE_SIZE, type ResourceFilters } from "@/db/queries";
import type { Resource } from "@/db/schema";
import { ResourceRow } from "@/components/resource-row";
import { EmptyState, Eyebrow } from "@/components/ui/section";
import { buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export type LibraryBasePath = "/library" | "/notes" | "/papers" | "/videos" | "/resources";

const kindTabs = [
  { label: "All", href: "/library" as const },
  { label: "Notes", href: "/notes" as const },
  { label: "Papers", href: "/papers" as const },
  { label: "Videos", href: "/videos" as const },
  { label: "Books", href: "/resources" as const },
];

function first(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export async function LibraryScreen({
  basePath,
  kind,
  eyebrow,
  title,
  description,
  searchParams,
}: {
  basePath: LibraryBasePath;
  kind?: Resource["kind"];
  eyebrow: string;
  title: string;
  description: string;
  searchParams: SearchParams;
}) {
  const sp = await searchParams;
  const q = first(sp.q)?.slice(0, 80) ?? "";
  const semesterRaw = Number(first(sp.semester));
  const semester = Number.isInteger(semesterRaw) && semesterRaw >= 1 && semesterRaw <= 6 ? semesterRaw : undefined;
  const subject = first(sp.subject)?.slice(0, 80) || undefined;
  const sortRaw = first(sp.sort);
  const sort: ResourceFilters["sort"] =
    sortRaw === "oldest" || sortRaw === "title" ? sortRaw : "newest";
  const page = Math.max(1, Number(first(sp.page)) || 1);

  const filters: ResourceFilters = {
    kind,
    q: q || undefined,
    semester,
    subject,
    sort,
    page,
    pageSize: PAGE_SIZE,
  };

  const [results, subjects] = await Promise.all([listResources(filters), getSubjectsWithCounts()]);

  function hrefWith(overrides: Record<string, string | number | undefined>) {
    const params = new URLSearchParams();
    const values = {
      q: q || undefined,
      semester,
      subject,
      sort: sort === "newest" ? undefined : sort,
      page: undefined,
      ...overrides,
    };
    for (const [key, value] of Object.entries(values)) {
      if (value !== undefined && value !== "") params.set(key, String(value));
    }
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  }

  const activeFilters = [q, semester, subject].filter(Boolean).length;

  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Eyebrow>{eyebrow}</Eyebrow>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <h1 className="font-serif text-4xl tracking-[-0.02em] text-paper md:text-6xl">{title}</h1>
            <p className="text-sm text-muted">{results.total} items</p>
          </div>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">{description}</p>
        </div>
      </section>

      <section className="border-b border-line px-5 py-4 md:px-10">
        <div className="mx-auto max-w-6xl">
          <nav aria-label="Content type" className="flex flex-wrap gap-1">
            {kindTabs.map((tab) => {
              const active = tab.href === basePath;
              return (
                <Link
                  key={tab.href}
                  href={hrefWith({}) === basePath ? tab.href : `${tab.href}${hrefWith({}).slice(basePath.length)}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs transition-colors",
                    active
                      ? "border-lime bg-lime text-ink"
                      : "border-line text-muted hover:border-paper/40 hover:text-paper",
                  )}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          {/* Phones: search + a Filters toggle only. The three selects sit in
              a collapsible panel so they don't eat a third of the screen. */}
          <details className="group mt-4">
            <summary className="label inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-full border border-line px-4 text-muted transition-colors hover:border-paper/40 hover:text-paper sm:hidden">
              <SlidersHorizontal className="size-3.5" aria-hidden />
              Filters
              {activeFilters > 0 ? <span className="text-lime">({activeFilters})</span> : null}
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_10rem_16rem_10rem_auto]">
              <div>
                <label htmlFor="filter-semester-m" className="sr-only">
                  Semester
                </label>
                <select id="filter-semester-m" name="semester" defaultValue={semester ?? ""} className="field h-10 py-0">
                  <option value="">All semesters</option>
                  {[1, 2, 3, 4, 5, 6].map((value) => (
                    <option key={value} value={value}>
                      Semester {value}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-subject-m" className="sr-only">
                  Subject
                </label>
                <select id="filter-subject-m" name="subject" defaultValue={subject ?? ""} className="field h-10 py-0">
                  <option value="">All subjects</option>
                  {subjects.map((item) => (
                    <option key={item.id} value={item.slug}>
                      {item.code} · {item.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-sort-m" className="sr-only">
                  Sort
                </label>
                <select id="filter-sort-m" name="sort" defaultValue={sort} className="field h-10 py-0">
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                  <option value="title">A–Z</option>
                </select>
              </div>
              <div className="flex items-center gap-3">
                <button type="submit" className={buttonStyles({ size: "sm", className: "min-h-10" })}>
                  <SlidersHorizontal className="size-3.5" aria-hidden />
                  Apply
                </button>
                {activeFilters > 0 ? (
                  <Link href={basePath} className="label min-h-10 text-muted hover:text-paper">
                    Reset
                  </Link>
                ) : null}
              </div>
            </div>
          </details>

          {/* sm+: the full row of controls, always visible. */}
          <form className="mt-4 hidden gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-[1fr_10rem_16rem_10rem_auto]">
            <div>
              <label htmlFor="filter-q" className="sr-only">
                Search within results
              </label>
              <input
                id="filter-q"
                name="q"
                type="search"
                defaultValue={q}
                maxLength={80}
                placeholder="Search in this list"
                className="field h-10 py-0"
              />
            </div>
            <div>
              <label htmlFor="filter-semester" className="sr-only">
                Semester
              </label>
              <select id="filter-semester" name="semester" defaultValue={semester ?? ""} className="field h-10 py-0">
                <option value="">All semesters</option>
                {[1, 2, 3, 4, 5, 6].map((value) => (
                  <option key={value} value={value}>
                    Semester {value}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-subject" className="sr-only">
                Subject
              </label>
              <select id="filter-subject" name="subject" defaultValue={subject ?? ""} className="field h-10 py-0">
                <option value="">All subjects</option>
                {subjects.map((item) => (
                  <option key={item.id} value={item.slug}>
                    {item.code} · {item.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-sort" className="sr-only">
                Sort
              </label>
              <select id="filter-sort" name="sort" defaultValue={sort} className="field h-10 py-0">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="title">A to Z</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button type="submit" className={buttonStyles({ size: "sm", className: "min-h-10" })}>
                <SlidersHorizontal className="size-3.5" aria-hidden />
                Show results
              </button>
              {activeFilters > 0 ? (
                <Link href={basePath} className="inline-flex min-h-10 items-center px-2 text-sm text-muted hover:text-paper">
                  Clear
                </Link>
              ) : null}
            </div>
          </form>
        </div>
      </section>

      <section className="px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted">
              {results.total === 0
                ? "No results"
                : `Showing ${(results.page - 1) * PAGE_SIZE + 1}–${Math.min(results.page * PAGE_SIZE, results.total)} of ${results.total}`}
            </p>
            {q ? <p className="text-sm text-muted">Search: {q}</p> : null}
          </div>

          {results.items.length > 0 ? (
            <div className="mt-4 border-b border-line">
              {results.items.map((resource, index) => (
                <ResourceRow key={resource.id} resource={resource} index={index} />
              ))}
            </div>
          ) : (
            <div className="mt-4">
              <EmptyState
                title="Nothing matches these filters"
                description="Try a shorter word, another semester, or clear the filters."
                action={
                  <Link href={basePath} className="text-sm font-medium text-lime underline underline-offset-4">
                    Clear filters
                  </Link>
                }
              />
            </div>
          )}

          {results.pageCount > 1 ? (
            <nav aria-label="Pagination" className="mt-10 flex items-center justify-between gap-4">
              <Link
                href={hrefWith({ page: Math.max(1, results.page - 1) })}
                aria-disabled={results.page === 1}
                className={cn(
                  "inline-flex min-h-10 items-center gap-2 text-sm text-muted",
                  results.page === 1 ? "pointer-events-none opacity-30" : "hover:text-paper",
                )}
              >
                <ArrowLeft className="size-3.5" aria-hidden />
                Previous
              </Link>
              <div className="flex items-center gap-1">
                {Array.from({ length: results.pageCount }, (_, index) => index + 1)
                  .filter(
                    (value) =>
                      value === 1 ||
                      value === results.pageCount ||
                      Math.abs(value - results.page) <= 1,
                  )
                  .map((value, index, pages) => (
                    <span key={value} className="flex items-center gap-1">
                      {index > 0 && value - pages[index - 1] > 1 ? (
                        <span className="px-1 text-muted/40">…</span>
                      ) : null}
                      <Link
                        href={hrefWith({ page: value })}
                        aria-current={value === results.page ? "page" : undefined}
                        className={cn(
                          "flex min-h-10 min-w-10 items-center justify-center rounded-sm border font-mono text-xs",
                          value === results.page
                            ? "border-lime bg-lime text-ink"
                            : "border-line text-muted hover:border-paper/40 hover:text-paper",
                        )}
                      >
                        {value}
                      </Link>
                    </span>
                  ))}
              </div>
              <Link
                href={hrefWith({ page: Math.min(results.pageCount, results.page + 1) })}
                aria-disabled={results.page === results.pageCount}
                className={cn(
                  "inline-flex min-h-10 items-center gap-2 text-sm text-muted",
                  results.page === results.pageCount ? "pointer-events-none opacity-30" : "hover:text-paper",
                )}
              >
                Next
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </nav>
          ) : null}
        </div>
      </section>
    </>
  );
}
