import "server-only";
import { and, asc, desc, eq, like, lt, ne, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { getDb } from "./index";
import {
  contributions,
  mediaUploads,
  resources,
  reviews,
  subjects,
  users,
  type Contribution,
  type Resource,
  type Review,
  type Subject,
} from "./schema";
import { parseTags } from "@/lib/utils";
import { likePattern } from "@/lib/sql-like";
import { lookupExactSynonyms } from "@/lib/search-intelligence";
import { pickRealisticSeedAvatar } from "@/lib/avatars";
import { fetchSubjectIndex, type CdnSubjectIndex, type CdnSubjectIndexEntry } from "@/lib/cdn-manifest";

export type CatalogResource = Omit<Resource, "tags"> & {
  tags: string[];
  subject: Subject;
};

export type ResourceFilters = {
  kind?: Resource["kind"];
  semester?: number;
  subject?: string;
  /** Exact programme name, e.g. "BCA". */
  programme?: string;
  /** Exact university/board name, matched on the resource or its subject. */
  university?: string;
  academicYear?: number;
  unit?: string;
  q?: string;
  sort?: "newest" | "oldest" | "title";
  page?: number;
  pageSize?: number;
};

export const PAGE_SIZE = 12;

export function toCatalog(row: { resource: Resource; subject: Subject }): CatalogResource {
  return {
    ...row.resource,
    tags: parseTags(row.resource.tags),
    subject: row.subject,
  };
}

function searchCondition(q: string | undefined): SQL | undefined {
  if (!q) return undefined;
  const synonyms = lookupExactSynonyms(q);
  const terms = [likePattern(q), ...synonyms.slice(0, 2).map((s) => likePattern(s))];
  const clauses: SQL[] = [];
  for (const term of terms) {
    clauses.push(
      like(resources.title, term),
      like(resources.description, term),
      like(resources.tags, term),
      like(resources.chapter, term),
      like(resources.topic, term),
      like(subjects.name, term),
      like(subjects.code, term),
    );
  }
  return or(...clauses);
}

function resourceConditions(filters: ResourceFilters) {
  const conditions: SQL[] = [eq(resources.status, "published")];
  if (filters.kind) conditions.push(eq(resources.kind, filters.kind));
  if (filters.semester) conditions.push(eq(resources.semester, filters.semester));
  if (filters.subject) conditions.push(eq(subjects.slug, filters.subject));
  if (filters.programme) conditions.push(eq(subjects.programme, filters.programme));
  if (filters.university) {
    const universityMatch = or(
      eq(resources.university, filters.university),
      eq(subjects.university, filters.university),
    );
    if (universityMatch) conditions.push(universityMatch);
  }
  if (filters.academicYear) {
    conditions.push(eq(resources.academicYear, filters.academicYear));
  }
  if (filters.unit) {
    const unitTerm = likePattern(filters.unit);
    const unitMatch = or(
      like(resources.chapter, unitTerm),
      like(resources.topic, unitTerm),
      like(resources.tags, unitTerm),
    );
    if (unitMatch) conditions.push(unitMatch);
  }
  const search = searchCondition(filters.q);
  if (search) conditions.push(search);
  return and(...conditions);
}

export async function listResources(filters: ResourceFilters = {}) {
  const db = await getDb();
  const pageSize = filters.pageSize ?? PAGE_SIZE;
  const page = Math.max(1, filters.page ?? 1);
  const where = resourceConditions(filters);

  const order =
    filters.sort === "oldest"
      ? asc(resources.createdAt)
      : filters.sort === "title"
        ? asc(resources.title)
        : desc(resources.createdAt);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(where);

  const total = countRow?.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);

  const rows = await db
    .select({ resource: resources, subject: subjects })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(where)
    .orderBy(order)
    .limit(pageSize)
    .offset((safePage - 1) * pageSize);

  return {
    items: rows.map(toCatalog),
    total,
    page: safePage,
    pageCount,
    pageSize,
  };
}

export async function getFeatured(limit = 4) {
  const db = await getDb();
  const rows = await db
    .select({ resource: resources, subject: subjects })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(and(eq(resources.status, "published"), eq(resources.featured, true)))
    .orderBy(desc(resources.createdAt))
    .limit(limit);
  return rows.map(toCatalog);
}

export async function getLatest(limit = 6) {
  const db = await getDb();
  const rows = await db
    .select({ resource: resources, subject: subjects })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(eq(resources.status, "published"))
    .orderBy(desc(resources.createdAt))
    .limit(limit);
  return rows.map(toCatalog);
}

export async function getResourceBySlug(slug: string) {
  const db = await getDb();
  const [row] = await db
    .select({ resource: resources, subject: subjects })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(and(eq(resources.slug, slug), eq(resources.status, "published")))
    .limit(1);
  return row ? toCatalog(row) : null;
}

export async function getRelatedResources(resource: CatalogResource, limit = 3) {
  const db = await getDb();
  const rows = await db
    .select({ resource: resources, subject: subjects })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(
      and(
        eq(resources.status, "published"),
        eq(resources.subjectId, resource.subjectId),
        ne(resources.id, resource.id),
      ),
    )
    .orderBy(desc(resources.featured), desc(resources.createdAt))
    .limit(limit);
  return rows.map(toCatalog);
}

export type EnrichedReview = Review & {
  authorUsername: string | null;
  authorVerified: boolean;
  authorYellow: boolean;
  resolvedAvatarUrl: string | null;
  /** Blue-badge-only second image, null for everyone else (same gate as avatars elsewhere). */
  resolvedAvatarUrlSecondary: string | null;
};

function enrichReviewRow(
  review: Review,
  user: {
    name: string;
    username: string;
    avatarUrl: string | null;
    avatarUrlSecondary: string | null;
    verifiedBadge: number;
    yellowBadge: number;
  } | null,
): EnrichedReview {
  const isAccountReview = Boolean(review.userId && user);
  const resolvedAvatarUrl = isAccountReview
    ? (user?.avatarUrl ?? review.avatarUrl ?? null)
    : (review.avatarUrl ?? pickRealisticSeedAvatar(review.id, review.name));

  return {
    ...review,
    name: user?.name ?? review.name,
    authorUsername: user?.username ?? null,
    authorVerified: user?.verifiedBadge === 1,
    authorYellow: user?.yellowBadge === 1,
    resolvedAvatarUrl,
    resolvedAvatarUrlSecondary:
      isAccountReview && user?.verifiedBadge === 1 ? user.avatarUrlSecondary ?? null : null,
  };
}

export async function getResourceReviews(resourceId: string, limit = 20): Promise<EnrichedReview[]> {
  const db = await getDb();
  const rows = await db
    .select({
      review: reviews,
      userName: users.name,
      userUsername: users.username,
      userAvatarUrl: users.avatarUrl,
      userAvatarUrlSecondary: sql<string | null>`CASE WHEN ${users.verifiedBadge} = 1 THEN ${users.avatarUrlSecondary} ELSE NULL END`,
      userVerifiedBadge: users.verifiedBadge,
      userYellowBadge: users.yellowBadge,
    })
    .from(reviews)
    .leftJoin(users, eq(reviews.userId, users.id))
    .where(and(eq(reviews.resourceId, resourceId), eq(reviews.status, "approved")))
    .orderBy(desc(sql`coalesce(${users.verifiedBadge}, 0)`), desc(sql`coalesce(${users.yellowBadge}, 0)`), desc(reviews.createdAt))
    .limit(limit);

  return rows.map((row) =>
    enrichReviewRow(
      row.review,
      row.userUsername
        ? {
            name: row.userName ?? row.review.name,
            username: row.userUsername,
            avatarUrl: row.userAvatarUrl,
            avatarUrlSecondary: row.userAvatarUrlSecondary ?? null,
            verifiedBadge: row.userVerifiedBadge ?? 0,
            yellowBadge: row.userYellowBadge ?? 0,
          }
        : null,
    ),
  );
}

export async function getResourceRating(resourceId: string) {
  const db = await getDb();
  const [row] = await db
    .select({ average: sql<number | null>`avg(${reviews.rating})`, count: sql<number>`count(*)` })
    .from(reviews)
    .where(and(eq(reviews.resourceId, resourceId), eq(reviews.status, "approved")));
  return {
    average: row?.average ? Number(row.average) : null,
    count: row?.count ?? 0,
  };
}

/**
 * Decides whether the CDN catalog index may stand in for a D1 subject query.
 *
 * The index records `contentUpdatedAt` — the newest subject *or* resource
 * stamp at export time. Any write since then bumps `subjects.updated_at`
 * (see `touchSubject`), so `max(updated_at)` moving past that stamp means D1 is
 * ahead and the export has not caught up. `count(*)` covers the case `max`
 * cannot: deleting a subject can only lower the maximum, so a removed row would
 * otherwise pass the comparison and leave a ghost on the directory.
 *
 * One aggregate row replaces the join-and-group the CDN path is meant to
 * avoid, which is still the difference between one read and one per subject.
 */
export async function catalogIndexIsFresh(index: CdnSubjectIndex): Promise<boolean> {
  if (!index.contentUpdatedAt) return false;

  const db = await getDb();
  const [row] = await db
    .select({
      newest: sql<string | null>`max(${subjects.updatedAt})`,
      total: sql<number>`count(*)`,
    })
    .from(subjects);
  if (!row) return false;

  const newest = row.newest ?? "";
  if (newest > index.contentUpdatedAt) return false;
  return Number(row.total) === index.subjectCount;
}

/** The index row as the shape every caller already expects from D1. */
export function toSubjectWithCount(entry: CdnSubjectIndexEntry) {
  return {
    id: entry.id,
    slug: entry.slug,
    name: entry.name,
    code: entry.code,
    programme: entry.programme,
    university: entry.university,
    semester: entry.semester,
    description: entry.description,
    syllabusUrl: entry.syllabusUrl,
    academicYear: entry.academicYear,
    indexable: entry.indexable,
    indexingStatus: entry.indexingStatus,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    resourceCount: entry.resourceCount,
  };
}

/**
 * SQLite's `ORDER BY semester, name` — reproduced so the CDN path returns the
 * same array the D1 path would, right down to which subjects land in the
 * first twelve of the JSON-LD. Code-unit comparison matches SQLite's BINARY
 * collation for everything in a subject name.
 */
export function bySemesterThenName(a: { semester: number; name: string }, b: { semester: number; name: string }) {
  return a.semester - b.semester || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
}

export async function getSubjectsWithCounts() {
  const index = await fetchSubjectIndex();
  if (index && (await catalogIndexIsFresh(index))) {
    return index.subjects.map(toSubjectWithCount).sort(bySemesterThenName);
  }

  const db = await getDb();
  const rows = await db
    .select({
      subject: subjects,
      resourceCount: sql<number>`count(${resources.id})`,
    })
    .from(subjects)
    .leftJoin(
      resources,
      and(eq(resources.subjectId, subjects.id), eq(resources.status, "published")),
    )
    .groupBy(subjects.id)
    .orderBy(asc(subjects.semester), asc(subjects.name));
  return rows.map((row) => ({ ...row.subject, resourceCount: row.resourceCount }));
}

export async function getSubjectBySlug(slug: string) {
  const db = await getDb();
  const [subject] = await db.select().from(subjects).where(eq(subjects.slug, slug)).limit(1);
  if (!subject) return null;
  const rows = await db
    .select({ resource: resources, subject: subjects })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(and(eq(resources.subjectId, subject.id), eq(resources.status, "published")))
    .orderBy(desc(resources.createdAt));
  return { subject, resources: rows.map(toCatalog) };
}

export async function getSemesterSummary() {
  const db = await getDb();
  const [resourceRows, subjectRows] = await Promise.all([
    db
      .select({ semester: resources.semester, count: sql<number>`count(*)` })
      .from(resources)
      .where(eq(resources.status, "published"))
      .groupBy(resources.semester)
      .orderBy(asc(resources.semester)),
    db
      .select({ semester: subjects.semester, count: sql<number>`count(*)` })
      .from(subjects)
      .groupBy(subjects.semester)
      .orderBy(asc(subjects.semester)),
  ]);
  const resourcesBySemester = new Map(resourceRows.map((row) => [row.semester, row.count]));
  const semesters = new Set<number>([
    ...subjectRows.map((row) => row.semester),
    ...resourceRows.map((row) => row.semester),
  ]);
  return [...semesters]
    .sort((a, b) => a - b)
    .map((semester) => ({
      semester,
      resources: resourcesBySemester.get(semester) ?? 0,
      subjects: subjectRows.find((row) => row.semester === semester)?.count ?? 0,
    }));
}

export async function getCatalogTotals() {
  const db = await getDb();
  const [[resourceRow], [subjectRow], [reviewRow]] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(resources)
      .where(eq(resources.status, "published")),
    db.select({ count: sql<number>`count(*)` }).from(subjects),
    db
      .select({ count: sql<number>`count(*)` })
      .from(reviews)
      .where(eq(reviews.status, "approved")),
  ]);
  return {
    resources: resourceRow?.count ?? 0,
    subjects: subjectRow?.count ?? 0,
    reviews: reviewRow?.count ?? 0,
  };
}

export type PublicReview = EnrichedReview & { resourceTitle: string | null; resourceSlug: string | null };

export async function listPublicReviews({
  page = 1,
  pageSize = 12,
  forHome = false,
}: { page?: number; pageSize?: number; forHome?: boolean } = {}) {
  const db = await getDb();
  const where = eq(reviews.status, "approved");
  const [countRow] = await db
    .select({ count: sql<number>`count(*)`, average: sql<number | null>`avg(${reviews.rating})` })
    .from(reviews)
    .where(where);

  const query = db
    .select({
      review: reviews,
      resourceTitle: resources.title,
      resourceSlug: resources.slug,
      userName: users.name,
      userUsername: users.username,
      userAvatarUrl: users.avatarUrl,
      userAvatarUrlSecondary: sql<string | null>`CASE WHEN ${users.verifiedBadge} = 1 THEN ${users.avatarUrlSecondary} ELSE NULL END`,
      userVerifiedBadge: users.verifiedBadge,
      userYellowBadge: users.yellowBadge,
    })
    .from(reviews)
    .leftJoin(resources, eq(reviews.resourceId, resources.id))
    .leftJoin(users, eq(reviews.userId, users.id))
    .where(where)
    .orderBy(desc(sql`coalesce(${users.verifiedBadge}, 0)`), desc(sql`coalesce(${users.yellowBadge}, 0)`), desc(reviews.createdAt));

  const rows = forHome
    ? await query.limit(pageSize)
    : await query.limit(pageSize).offset((page - 1) * pageSize);

  return {
    items: rows.map((row) => ({
      ...enrichReviewRow(
        row.review,
        row.userUsername
          ? {
              name: row.userName ?? row.review.name,
              username: row.userUsername,
              avatarUrl: row.userAvatarUrl,
              avatarUrlSecondary: row.userAvatarUrlSecondary ?? null,
              verifiedBadge: row.userVerifiedBadge ?? 0,
              yellowBadge: row.userYellowBadge ?? 0,
            }
          : null,
      ),
      resourceTitle: row.resourceTitle,
      resourceSlug: row.resourceSlug,
    })) satisfies PublicReview[],
    total: countRow?.count ?? 0,
    average: countRow?.average ? Number(countRow.average) : null,
  };
}

/**
 * Home review pool. The course lives in localStorage, so the server cannot
 * pick "my course" reviews itself. Instead it sends a bounded pool: the
 * latest 60 approved reviews plus the latest 12 for each live course, so a
 * student still sees ten course reviews even when those are older than the
 * newest general ones. The client orders the final 30. Bounded queries keep
 * this flat when the table grows to hundreds of reviews.
 */
export async function listHomeReviewPool(): Promise<PublicReview[]> {
  const db = await getDb();
  const columns = {
    review: reviews,
    resourceTitle: resources.title,
    resourceSlug: resources.slug,
    userName: users.name,
    userUsername: users.username,
    userAvatarUrl: users.avatarUrl,
    userAvatarUrlSecondary: sql<string | null>`CASE WHEN ${users.verifiedBadge} = 1 THEN ${users.avatarUrlSecondary} ELSE NULL END`,
    userVerifiedBadge: users.verifiedBadge,
    userYellowBadge: users.yellowBadge,
  };
  const base = () =>
    db
      .select(columns)
      .from(reviews)
      .leftJoin(resources, eq(reviews.resourceId, resources.id))
      .leftJoin(users, eq(reviews.userId, users.id));
  const approved = eq(reviews.status, "approved");
  const verifiedScore = desc(sql`coalesce(${users.verifiedBadge}, 0)`);
  const yellowScore = desc(sql`coalesce(${users.yellowBadge}, 0)`);
  const newestFirst = desc(reviews.createdAt);

  const [latest, activeProgrammes] = await Promise.all([
    base().where(approved).orderBy(verifiedScore, yellowScore, newestFirst).limit(60),
    db
      .selectDistinct({ programme: subjects.programme })
      .from(subjects)
      .where(eq(subjects.indexable, true))
      .limit(12),
  ]);

  const programmeTokens = new Set<string>(["BCA", "CBSE", "Class 12", "Class 10"]);
  for (const row of activeProgrammes) {
    const clean = row.programme.trim();
    if (clean) programmeTokens.add(clean);
  }

  const perCourseSlices = await Promise.all(
    [...programmeTokens].slice(0, 12).map((token) =>
      base()
        .where(and(approved, like(reviews.course, likePattern(token))))
        .orderBy(verifiedScore, yellowScore, newestFirst)
        .limit(10),
    ),
  );

  const merged = new Map<string, PublicReview>();
  for (const row of [...latest, ...perCourseSlices.flat()]) {
    if (merged.has(row.review.id)) continue;
    merged.set(row.review.id, {
      ...enrichReviewRow(
        row.review,
        row.userUsername
          ? {
              name: row.userName ?? row.review.name,
              username: row.userUsername,
              avatarUrl: row.userAvatarUrl,
              avatarUrlSecondary: row.userAvatarUrlSecondary ?? null,
              verifiedBadge: row.userVerifiedBadge ?? 0,
              yellowBadge: row.userYellowBadge ?? 0,
            }
          : null,
      ),
      resourceTitle: row.resourceTitle,
      resourceSlug: row.resourceSlug,
    });
  }
  return [...merged.values()].sort((a, b) => {
    const rank = (r: EnrichedReview) => (r.authorVerified ? 2 : r.authorYellow ? 1 : 0);
    const vDiff = rank(b) - rank(a);
    if (vDiff !== 0) return vDiff;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export async function getSitemapEntries() {
  const db = await getDb();
  const [resourceRows, subjectRows] = await Promise.all([
    db
      .select({ slug: resources.slug, updatedAt: resources.updatedAt })
      .from(resources)
      .where(
        and(
          eq(resources.status, "published"),
          ne(resources.verificationStatus, "broken"),
          ne(resources.verificationStatus, "archived"),
        ),
      )
      .orderBy(desc(resources.updatedAt)),
    db
      .select({
        slug: subjects.slug,
        programme: subjects.programme,
        university: subjects.university,
        createdAt: subjects.createdAt,
        updatedAt: subjects.updatedAt,
        indexable: subjects.indexable,
      })
      .from(subjects)
      .where(eq(subjects.indexable, true))
      .orderBy(desc(subjects.updatedAt)),
  ]);
  return { resources: resourceRows, subjects: subjectRows };
}

export async function getSubjectsForSelect() {
  const db = await getDb();
  return db
    .select({
      id: subjects.id,
      slug: subjects.slug,
      name: subjects.name,
      code: subjects.code,
      semester: subjects.semester,
      programme: subjects.programme,
    })
    .from(subjects)
    .orderBy(asc(subjects.semester), asc(subjects.name));
}

export async function getAdminCounts() {
  const db = await getDb();
  const [[pendingContributions], [hiddenReviews], [publishedResources], [publicReviews]] =
    await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(contributions)
        .where(eq(contributions.status, "pending")),
      db
        .select({ count: sql<number>`count(*)` })
        .from(reviews)
        .where(eq(reviews.status, "rejected")),
      db
        .select({ count: sql<number>`count(*)` })
        .from(resources)
        .where(eq(resources.status, "published")),
      db
        .select({ count: sql<number>`count(*)` })
        .from(reviews)
        .where(eq(reviews.status, "approved")),
    ]);
  return {
    pendingContributions: pendingContributions?.count ?? 0,
    hiddenReviews: hiddenReviews?.count ?? 0,
    publishedResources: publishedResources?.count ?? 0,
    publicReviews: publicReviews?.count ?? 0,
  };
}

export type AdminContribution = Contribution & {
  subjectName: string | null;
  subjectSlug: string | null;
  publishedSlug: string | null;
  fileUrl: string | null;
  fileMimeType: string | null;
  solutionFileUrl: string | null;
  solutionMimeType: string | null;
};

export async function listContributions(status?: Contribution["status"]) {
  const db = await getDb();
  const published = alias(resources, "published");
  const file = alias(mediaUploads, "contribution_file");
  const solution = alias(mediaUploads, "contribution_solution");
  const rows = await db
    .select({
      contribution: contributions,
      subjectName: subjects.name,
      subjectSlug: subjects.slug,
      publishedSlug: published.slug,
      fileUrl: file.url,
      fileMimeType: file.mimeType,
      solutionFileUrl: solution.url,
      solutionMimeType: solution.mimeType,
    })
    .from(contributions)
    .leftJoin(subjects, eq(contributions.subjectId, subjects.id))
    .leftJoin(published, eq(contributions.publishedResourceId, published.id))
    .leftJoin(file, eq(contributions.fileMediaId, file.id))
    .leftJoin(solution, eq(contributions.solutionMediaId, solution.id))
    .where(status ? eq(contributions.status, status) : undefined)
    .orderBy(desc(contributions.createdAt))
    .limit(100);
  return rows.map((row) => ({
    ...row.contribution,
    subjectName: row.subjectName,
    subjectSlug: row.subjectSlug,
    publishedSlug: row.publishedSlug,
    fileUrl: row.fileUrl,
    fileMimeType: row.fileMimeType,
    solutionFileUrl: row.solutionFileUrl,
    solutionMimeType: row.solutionMimeType,
  })) satisfies AdminContribution[];
}

export type AdminReview = Review & { resourceTitle: string | null; resourceSlug: string | null };

export async function listAdminReviews(status?: Review["status"]) {
  const db = await getDb();
  const rows = await db
    .select({ review: reviews, resourceTitle: resources.title, resourceSlug: resources.slug })
    .from(reviews)
    .leftJoin(resources, eq(reviews.resourceId, resources.id))
    .where(status ? eq(reviews.status, status) : undefined)
    .orderBy(desc(reviews.createdAt))
    .limit(100);
  return rows.map((row) => ({
    ...row.review,
    resourceTitle: row.resourceTitle,
    resourceSlug: row.resourceSlug,
  })) satisfies AdminReview[];
}

/**
 * Removes only hidden content that is older than the retention window. Public
 * content is never touched. Returns the number of purged rows for the admin UI.
 */
export async function purgeHiddenContent(olderThanDays = 30) {
  const db = await getDb();
  const cutoff = new Date(Date.now() - olderThanDays * 86_400_000).toISOString();
  const deletedReviews = await db
    .delete(reviews)
    .where(and(eq(reviews.status, "rejected"), lt(reviews.createdAt, cutoff)))
    .returning({ id: reviews.id });
  const deletedContributions = await db
    .delete(contributions)
    .where(and(eq(contributions.status, "rejected"), lt(contributions.createdAt, cutoff)))
    .returning({ id: contributions.id });
  return { reviews: deletedReviews.length, contributions: deletedContributions.length };
}

/**
 * Bump a subject after any change to one of its resources.
 *
 * The CDN freshness guard in `catalog-queries.ts` decides whether the subject
 * page may use a manifest by comparing the manifest's `updatedAt` — computed
 * at export as the max of the subject and its resources — against the subject
 * row's `updatedAt`. A resource write that leaves the subject alone looks
 * unchanged to that comparison, so the page would keep serving a manifest that
 * no longer matches D1 and a link you just approved would not appear until the
 * next export ran.
 *
 * Every write path to `resources` must call this. Bumping even when the row is
 * not exported (a pending draft) is deliberate: D1 genuinely changed, and
 * falling back to D1 until the next export is conservative rather than wrong.
 *
 * The link audit is the one writer that does not call it. It only rewrites
 * `linkStatus` and `lastVerifiedAt`, neither of which the subject page reads
 * from a manifest, and bumping there would pull every page back to D1 weekly
 * for data nobody displays.
 */
export async function touchSubject(
  subjectId: string,
  now = new Date().toISOString(),
): Promise<void> {
  const db = await getDb();
  await db.update(subjects).set({ updatedAt: now }).where(eq(subjects.id, subjectId));
}
