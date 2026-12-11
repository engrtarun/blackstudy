import Link from "next/link";
import { ArrowLeft, ArrowRight, FileText, SlidersHorizontal, User } from "lucide-react";
import { listArticles, searchPublicCreators } from "@/db/article-queries";
import { getCatalogFilterOptions } from "@/db/catalog-queries";
import { getSubjectsWithCounts, listResources, PAGE_SIZE, type ResourceFilters } from "@/db/queries";
import type { Resource } from "@/db/schema";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { logSearchQuery } from "@/lib/search-telemetry";
import { ResourceRow } from "@/components/resource-row";
import { EmptyState, Eyebrow } from "@/components/ui/section";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { AuthorBadge } from "@/components/ui/author-badge";
import { AvatarCycle } from "@/components/ui/avatar-cycle";
import { buttonStyles } from "@/components/ui/button";
import { cn, initials } from "@/lib/utils";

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
  const semester = Number.isInteger(semesterRaw) && semesterRaw >= 1 && semesterRaw <= 20 ? semesterRaw : undefined;
  const subject = first(sp.subject)?.slice(0, 80) || undefined;
  const programme = first(sp.programme)?.slice(0, 80) || undefined;
  const university = first(sp.university)?.slice(0, 120) || undefined;
  const academicYearRaw = Number(first(sp.academicYear));
  const academicYear =
    Number.isInteger(academicYearRaw) && academicYearRaw >= 2000 && academicYearRaw <= 2100
      ? academicYearRaw
      : undefined;
  const unit = (first(sp.unit) ?? first(sp.chapter))?.slice(0, 80) || undefined;
  const sortRaw = first(sp.sort);
  const sort: ResourceFilters["sort"] =
    sortRaw === "oldest" || sortRaw === "title" ? sortRaw : "newest";
  const page = Math.max(1, Number(first(sp.page)) || 1);

  const filters: ResourceFilters = {
    kind,
    q: q || undefined,
    semester,
    subject,
    programme,
    university,
    academicYear,
    unit,
    sort,
    page,
    pageSize: PAGE_SIZE,
  };

  const includeGlobalCommunity = Boolean(q && basePath === "/library");
  const [results, subjects, filterOptions, matchedCreators, matchedArticles] = await Promise.all([
    listResources(filters),
    getSubjectsWithCounts(),
    getCatalogFilterOptions(),
    includeGlobalCommunity ? searchPublicCreators(q, 6) : Promise.resolve([]),
    includeGlobalCommunity ? listArticles({ q, pageSize: 6 }) : Promise.resolve(null),
  ]);

  if (q) {
    const totalFound =
      results.total + matchedCreators.length + (matchedArticles?.total ?? 0);
    void logSearchQuery({ query: q, resultCount: totalFound, scope: "library" });
  }

  function hrefWith(overrides: Record<string, string | number | undefined>) {
    const params = new URLSearchParams();
    const values = {
      q: q || undefined,
      semester,
      subject,
      programme,
      university,
      academicYear,
      unit,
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

  const availableSemesters =
    filterOptions.semesters.length > 0 ? filterOptions.semesters : [1, 2, 3, 4, 5, 6, 10, 12];
  const activeFilters = [q, semester, subject, programme, university, academicYear, unit].filter(Boolean).length;

  return (
    <>
      <section className="border-b border-line px-5 py-10 md:px-10 md:py-14">
        <div className="mx-auto max-w-6xl">
          <Breadcrumbs
            items={[{ name: "BlackStudy", href: "/" }, { name: title }]}
            className="mb-5"
          />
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

          {/* Phones: the search box stays visible; only the extra selects are
              tucked into the Filters panel. Submitting keeps every other
              filter so a new search never resets the current view. */}
          <form className="mt-4 flex gap-2 sm:hidden">
            {semester ? <input type="hidden" name="semester" value={semester} /> : null}
            {subject ? <input type="hidden" name="subject" value={subject} /> : null}
            {programme ? <input type="hidden" name="programme" value={programme} /> : null}
            {university ? <input type="hidden" name="university" value={university} /> : null}
            {academicYear ? <input type="hidden" name="academicYear" value={academicYear} /> : null}
            {unit ? <input type="hidden" name="unit" value={unit} /> : null}
            {sort !== "newest" ? <input type="hidden" name="sort" value={sort} /> : null}
            <label htmlFor="filter-q-mobile" className="sr-only">
              Search within results
            </label>
            <input
              id="filter-q-mobile"
              name="q"
              type="search"
              defaultValue={q}
              maxLength={80}
              placeholder="Search in this list"
              className="field h-10 min-w-0 flex-1 py-0"
            />
            <button type="submit" className={buttonStyles({ size: "sm", className: "min-h-10" })}>
              Search
            </button>
          </form>

          {/* Phones: the three selects sit in a collapsible panel so they don't
              eat a third of the screen. */}
          <details className="group mt-4">
            <summary className="label inline-flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-full border border-line px-4 text-muted transition-colors hover:border-paper/40 hover:text-paper sm:hidden">
              <SlidersHorizontal className="size-3.5" aria-hidden />
              Filters
              {activeFilters > 0 ? <span className="text-lime">({activeFilters})</span> : null}
            </summary>
            <form className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_10rem_16rem_10rem_auto]">
              {q ? <input type="hidden" name="q" value={q} /> : null}
              <div>
                <label htmlFor="filter-semester-m" className="sr-only">
                  Semester
                </label>
                <select id="filter-semester-m" name="semester" defaultValue={semester ?? ""} className="field h-10 py-0">
                  <option value="">All semesters / classes</option>
                  {availableSemesters.map((value) => (
                    <option key={value} value={value}>
                      {value >= 10 ? `Class ${value}` : `Semester ${value}`}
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
                <label htmlFor="filter-programme-m" className="sr-only">
                  Course
                </label>
                <select id="filter-programme-m" name="programme" defaultValue={programme ?? ""} className="field h-10 py-0">
                  <option value="">All courses</option>
                  {filterOptions.programmes.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-university-m" className="sr-only">
                  University
                </label>
                <select id="filter-university-m" name="university" defaultValue={university ?? ""} className="field h-10 py-0">
                  <option value="">All universities</option>
                  {filterOptions.universities.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-year-m" className="sr-only">
                  Academic year
                </label>
                <select id="filter-year-m" name="academicYear" defaultValue={academicYear ?? ""} className="field h-10 py-0">
                  <option value="">All years</option>
                  {filterOptions.academicYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-unit-m" className="sr-only">
                  Unit or chapter
                </label>
                <input
                  id="filter-unit-m"
                  name="unit"
                  type="search"
                  defaultValue={unit ?? ""}
                  maxLength={80}
                  placeholder="Unit / Chapter (e.g. Unit 2)"
                  className="field h-10 py-0"
                />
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
            </form>
          </details>

          {/* sm+: the full row of controls, always visible. */}
          <form className="mt-4 hidden gap-3 sm:grid sm:grid-cols-2 lg:grid-cols-4">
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
                <option value="">All semesters / classes</option>
                {availableSemesters.map((value) => (
                  <option key={value} value={value}>
                    {value >= 10 ? `Class ${value}` : `Semester ${value}`}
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
              <label htmlFor="filter-programme" className="sr-only">
                Course
              </label>
              <select id="filter-programme" name="programme" defaultValue={programme ?? ""} className="field h-10 py-0">
                <option value="">All courses</option>
                {filterOptions.programmes.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-university" className="sr-only">
                University
              </label>
              <select id="filter-university" name="university" defaultValue={university ?? ""} className="field h-10 py-0">
                <option value="">All universities</option>
                {filterOptions.universities.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-year" className="sr-only">
                Academic year
              </label>
              <select id="filter-year" name="academicYear" defaultValue={academicYear ?? ""} className="field h-10 py-0">
                <option value="">All years</option>
                {filterOptions.academicYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="filter-unit" className="sr-only">
                Unit or chapter
              </label>
              <input
                id="filter-unit"
                name="unit"
                type="search"
                defaultValue={unit ?? ""}
                maxLength={80}
                placeholder="Unit / Chapter"
                className="field h-10 py-0"
              />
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
        <div className="mx-auto max-w-6xl space-y-10">
          {matchedCreators.length > 0 ? (
            <div id="creators" className="space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-2.5">
                <p className="eyebrow text-lime">Creators ({matchedCreators.length})</p>
                <span className="label text-muted">Profiles</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {matchedCreators.map((creator) => {
                  const avatar = creator.avatarUrl
                    ? optimizeImageUrl(creator.avatarUrl, { width: 96, height: 96, face: true })
                    : null;
                  const avatarSecondary = creator.avatarUrlSecondary
                    ? optimizeImageUrl(creator.avatarUrlSecondary, { width: 96, height: 96, face: true })
                    : null;
                  return (
                    <Link
                      key={creator.id}
                      href={`/u/${creator.username}`}
                      className="flex items-center gap-3.5 rounded-lg border border-line bg-forest/45 p-3.5 transition-colors hover:border-lime/50 hover:bg-card"
                    >
                      {avatar ? (
                        <AvatarCycle
                          src={avatar}
                          secondarySrc={avatarSecondary}
                          alt={creator.name}
                          className="size-11 shrink-0 rounded-full border border-line"
                        />
                      ) : (
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-ink font-mono text-xs text-lime">
                          {initials(creator.name)}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-paper">
                          <span className="truncate">{creator.name}</span>
                          <AuthorBadge verified={creator.verifiedBadge} yellow={creator.yellowBadge} size="xs" />
                        </p>
                        <p className="label truncate text-muted">@{creator.username}</p>
                      </div>
                      <User className="size-4 shrink-0 text-muted" aria-hidden />
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}

          {matchedArticles && matchedArticles.items.length > 0 ? (
            <div id="articles-matches" className="space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-2.5">
                <p className="eyebrow text-lime">Articles ({matchedArticles.total})</p>
                <Link
                  href={`/articles?q=${encodeURIComponent(q)}`}
                  className="label text-muted hover:text-lime"
                >
                  Open in Articles →
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {matchedArticles.items.map((article) => (
                  <Link
                    key={article.id}
                    href={`/articles/${article.slug}`}
                    className="flex items-start justify-between gap-3 rounded-lg border border-line bg-forest/45 p-4 transition-colors hover:border-lime/50 hover:bg-card"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="line-clamp-1 font-serif text-lg text-paper">{article.title}</p>
                      <p className="label truncate text-muted">
                        @{article.author.username}
                        {article.subject ? ` · ${article.subject.code}` : ""}
                      </p>
                    </div>
                    <FileText className="mt-1 size-4 shrink-0 text-lime" aria-hidden />
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          <div>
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
        </div>
      </section>
    </>
  );
}
