import "server-only";
import { and, asc, desc, eq, like, or, sql } from "drizzle-orm";
import { getDb } from "./index";
import {
  articles,
  paperSolutions,
  resources,
  solvedQuestions,
  subjects,
  syllabusUnits,
  users,
  type PaperSolutionRow,
  type SolvedQuestionRow,
  type Subject,
  type SyllabusUnitRow,
} from "./schema";
import { bySemesterThenName, catalogIndexIsFresh, toCatalog, toSubjectWithCount, type CatalogResource } from "./queries";
import { fetchSubjectIndex, fetchSubjectManifest, type CdnManifestResource, type CdnSubjectManifest } from "@/lib/cdn-manifest";
import { programmeSlug } from "@/lib/courses";
import { likePattern } from "@/lib/sql-like";
import { parseTags } from "@/lib/utils";

export type SubjectWithCount = Subject & { resourceCount: number };

export type ProgrammeSummary = {
  slug: string;
  name: string;
  subjectCount: number;
  resourceCount: number;
  universities: string[];
  semesters: number[];
  lastUpdated: string;
};

export type ProgrammeSemesterGroup = {
  semester: number;
  subjects: SubjectWithCount[];
};

export type ProgrammeUniversityGroup = {
  name: string;
  semesters: ProgrammeSemesterGroup[];
};

export type ProgrammeOverview = ProgrammeSummary & {
  universityGroups: ProgrammeUniversityGroup[];
};

/**
 * Programmes are derived from the subjects that actually exist. There is no
 * hardcoded BCA-only list: adding a subject with programme = "BBA" makes the
 * BBA directory page real on the next request.
 */
/**
 * The columns both readers of this function care about. Deliberately narrower
 * than a subject row: `listProgrammeSummaries` aggregates and then sorts every
 * list it builds, so it never depends on the order rows arrive in — which is
 * what lets the CDN path feed it the index instead of a query.
 */
type ProgrammeRow = {
  programme: string;
  university: string | null;
  semester: number;
  updatedAt: string;
  createdAt: string;
  resourceCount: number;
};

function buildProgrammeSummaries(rows: ProgrammeRow[]): ProgrammeSummary[] {
  const map = new Map<string, ProgrammeSummary>();
  for (const row of rows) {
    const slug = programmeSlug(row.programme);
    const existing = map.get(slug) ?? {
      slug,
      name: row.programme,
      subjectCount: 0,
      resourceCount: 0,
      universities: [],
      semesters: [],
      lastUpdated: row.updatedAt || row.createdAt,
    };
    existing.subjectCount += 1;
    existing.resourceCount += Number(row.resourceCount ?? 0);
    if (row.university && !existing.universities.includes(row.university)) {
      existing.universities.push(row.university);
    }
    if (!existing.semesters.includes(row.semester)) existing.semesters.push(row.semester);
    const stamp = row.updatedAt || row.createdAt;
    if (stamp > existing.lastUpdated) existing.lastUpdated = stamp;
    map.set(slug, existing);
  }

  return [...map.values()]
    .map((item) => ({
      ...item,
      universities: item.universities.sort((a, b) => a.localeCompare(b)),
      semesters: item.semesters.sort((a, b) => a - b),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function listProgrammeSummaries(): Promise<ProgrammeSummary[]> {
  const index = await fetchSubjectIndex();
  if (index && (await catalogIndexIsFresh(index))) {
    return buildProgrammeSummaries(
      index.subjects
        .filter((entry) => entry.indexable)
        .map((entry) => ({
          programme: entry.programme,
          university: entry.university,
          semester: entry.semester,
          updatedAt: entry.updatedAt,
          createdAt: entry.createdAt,
          resourceCount: entry.resourceCount,
        })),
    );
  }

  const db = await getDb();
  const rows = await db
    .select({
      id: subjects.id,
      programme: subjects.programme,
      university: subjects.university,
      semester: subjects.semester,
      updatedAt: subjects.updatedAt,
      createdAt: subjects.createdAt,
      resourceCount: sql<number>`(
        select count(*) from ${resources}
        where ${resources.subjectId} = ${subjects.id}
          and ${resources.status} = 'published'
      )`,
    })
    .from(subjects)
    .where(eq(subjects.indexable, true))
    .orderBy(asc(subjects.programme), asc(subjects.semester), asc(subjects.name));

  return buildProgrammeSummaries(rows);
}

/**
 * Indexable subjects with their published resource counts: from the CDN when
 * the index is provably current, from D1 otherwise. Both paths return the same
 * shape in the same order, so the grouping below cannot tell them apart — with
 * one exception it can tolerate: `lastUpdated` reads `updatedAt`, and the index
 * carries the export's max across the subject and its resources, so the CDN
 * path may report a *newer* stamp than D1, never an older one.
 */
async function loadIndexableSubjects(): Promise<SubjectWithCount[]> {
  const index = await fetchSubjectIndex();
  if (index && (await catalogIndexIsFresh(index))) {
    return index.subjects
      .filter((entry) => entry.indexable)
      .map(toSubjectWithCount)
      .sort(bySemesterThenName);
  }

  const db = await getDb();
  const rows = await db
    .select({
      subject: subjects,
      resourceCount: sql<number>`(
        select count(*) from ${resources}
        where ${resources.subjectId} = ${subjects.id}
          and ${resources.status} = 'published'
      )`,
    })
    .from(subjects)
    .where(eq(subjects.indexable, true))
    .orderBy(asc(subjects.semester), asc(subjects.name));

  return rows.map((row) => ({ ...row.subject, resourceCount: Number(row.resourceCount ?? 0) }));
}

export async function getProgrammeOverview(slug: string): Promise<ProgrammeOverview | null> {
  const matching = (await loadIndexableSubjects()).filter(
    (subject) => programmeSlug(subject.programme) === slug,
  );
  if (matching.length === 0) return null;

  const name = matching[0].programme;
  const universities = new Map<string, Map<number, SubjectWithCount[]>>();
  let resourceCount = 0;
  let lastUpdated = "";

  for (const subject of matching) {
    resourceCount += subject.resourceCount;
    const stamp = subject.updatedAt || subject.createdAt;
    if (stamp > lastUpdated) lastUpdated = stamp;

    const universityName = subject.university?.trim() || "University not listed";
    const bySemester = universities.get(universityName) ?? new Map<number, SubjectWithCount[]>();
    const list = bySemester.get(subject.semester) ?? [];
    list.push(subject);
    bySemester.set(subject.semester, list);
    universities.set(universityName, bySemester);
  }

  const universityGroups: ProgrammeUniversityGroup[] = [...universities.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([universityName, bySemester]) => ({
      name: universityName,
      semesters: [...bySemester.entries()]
        .sort(([a], [b]) => a - b)
        .map(([semester, list]) => ({
          semester,
          subjects: list.sort((a, b) => a.name.localeCompare(b.name)),
        })),
    }));

  return {
    slug,
    name,
    subjectCount: matching.length,
    resourceCount,
    universities: [...universities.keys()].sort((a, b) => a.localeCompare(b)),
    semesters: [...new Set(matching.map((subject) => subject.semester))].sort((a, b) => a - b),
    lastUpdated,
    universityGroups,
  };
}

export type UniversitySummary = {
  slug: string;
  name: string;
  programmeCount: number;
  subjectCount: number;
  semesters: number[];
};

/** Same reasoning as `ProgrammeRow`: every list built here is re-sorted. */
type UniversityRow = {
  university: string | null;
  programme: string;
  semester: number;
};

function buildUniversitySummaries(rows: UniversityRow[]): UniversitySummary[] {
  const map = new Map<string, UniversitySummary>();
  const programmeSets = new Map<string, Set<string>>();
  for (const row of rows) {
    const name = row.university?.trim();
    if (!name) continue;
    const slug = programmeSlug(name);
    const existing = map.get(slug) ?? {
      slug,
      name,
      programmeCount: 0,
      subjectCount: 0,
      semesters: [],
    };
    existing.subjectCount += 1;
    const set = programmeSets.get(slug) ?? new Set<string>();
    set.add(row.programme);
    programmeSets.set(slug, set);
    if (!existing.semesters.includes(row.semester)) existing.semesters.push(row.semester);
    map.set(slug, existing);
  }

  return [...map.values()]
    .map((item) => ({
      ...item,
      programmeCount: programmeSets.get(item.slug)?.size ?? 0,
      semesters: item.semesters.sort((a, b) => a - b),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function listUniversitySummaries(): Promise<UniversitySummary[]> {
  const index = await fetchSubjectIndex();
  if (index && (await catalogIndexIsFresh(index))) {
    return buildUniversitySummaries(
      index.subjects
        .filter((entry) => entry.indexable)
        .map((entry) => ({
          university: entry.university,
          programme: entry.programme,
          semester: entry.semester,
        })),
    );
  }

  const db = await getDb();
  const rows = await db
    .select({
      university: subjects.university,
      programme: subjects.programme,
      semester: subjects.semester,
    })
    .from(subjects)
    .where(eq(subjects.indexable, true));

  return buildUniversitySummaries(rows);
}

export type CatalogFilterOptions = {
  programmes: string[];
  universities: string[];
  academicYears: number[];
  semesters: number[];
};

export async function getCatalogFilterOptions(): Promise<CatalogFilterOptions> {
  const db = await getDb();
  const [programmeRows, universityRows, yearRows, semesterRows] = await Promise.all([
    db
      .selectDistinct({ programme: subjects.programme })
      .from(subjects)
      .where(eq(subjects.indexable, true))
      .orderBy(asc(subjects.programme)),
    db
      .selectDistinct({ university: subjects.university })
      .from(subjects)
      .where(eq(subjects.indexable, true))
      .orderBy(asc(subjects.university)),
    db
      .selectDistinct({ year: resources.academicYear })
      .from(resources)
      .where(eq(resources.status, "published"))
      .orderBy(desc(resources.academicYear)),
    db
      .selectDistinct({ semester: subjects.semester })
      .from(subjects)
      .where(eq(subjects.indexable, true))
      .orderBy(asc(subjects.semester)),
  ]);

  return {
    programmes: programmeRows.map((row) => row.programme).filter(Boolean),
    universities: universityRows
      .map((row) => row.university)
      .filter((value): value is string => Boolean(value)),
    academicYears: yearRows
      .map((row) => row.year)
      .filter((value): value is number => typeof value === "number"),
    semesters: semesterRows
      .map((row) => row.semester)
      .filter((value): value is number => typeof value === "number" && value > 0),
  };
}

export type PublicSubjectFilters = {
  programme?: string;
  university?: string;
  semester?: number;
  q?: string;
  page?: number;
  pageSize?: number;
};

/**
 * Flat subject list for the public API. Programmes are names in the database,
 * not a fixed enum, so a new course appears here without a code change.
 */
export async function listPublicSubjects(filters: PublicSubjectFilters = {}) {
  const db = await getDb();
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 1), 100);
  const page = Math.max(1, filters.page ?? 1);

  const conditions = [eq(subjects.indexable, true)];
  if (filters.programme) conditions.push(eq(subjects.programme, filters.programme));
  if (filters.university) conditions.push(eq(subjects.university, filters.university));
  if (filters.semester) conditions.push(eq(subjects.semester, filters.semester));
  if (filters.q) {
    const term = likePattern(filters.q);
    const match = or(
      like(subjects.name, term),
      like(subjects.code, term),
      like(subjects.programme, term),
      like(subjects.university, term),
    );
    if (match) conditions.push(match);
  }
  const where = and(...conditions);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(subjects)
    .where(where);
  const total = Number(countRow?.count ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);

  const rows = await db
    .select({
      subject: subjects,
      resourceCount: sql<number>`(
        select count(*) from ${resources}
        where ${resources.subjectId} = ${subjects.id}
          and ${resources.status} = 'published'
      )`,
    })
    .from(subjects)
    .where(where)
    .orderBy(asc(subjects.programme), asc(subjects.semester), asc(subjects.name))
    .limit(pageSize)
    .offset((safePage - 1) * pageSize);

  return {
    items: rows.map((row) => ({
      ...row.subject,
      resourceCount: Number(row.resourceCount ?? 0),
    })),
    total,
    page: safePage,
    pageCount,
    pageSize,
  };
}

/** Syllabus units for one subject, active + newest academic year first. */
export async function getSyllabusUnits(subjectId: string) {
  const db = await getDb();
  return db
    .select()
    .from(syllabusUnits)
    .where(eq(syllabusUnits.subjectId, subjectId))
    .orderBy(
      desc(syllabusUnits.isActive),
      desc(syllabusUnits.academicYear),
      asc(syllabusUnits.unitNumber),
    );
}

export type HydratedSyllabusUnit = Omit<SyllabusUnitRow, "topics"> & {
  topics: string[];
};

export async function getPaperSolutionsForResource(
  resourceId: string,
): Promise<PaperSolutionRow[]> {
  const db = await getDb();
  return db
    .select()
    .from(paperSolutions)
    .where(eq(paperSolutions.resourceId, resourceId))
    .orderBy(desc(paperSolutions.examYear), desc(paperSolutions.createdAt));
}

/**
 * The manifest is only worth using when it is at least as fresh as the subject
 * row we just read from D1. `updatedAt` is computed as the max of the subject
 * and its resources at export time, so a subject edited after the last export
 * trips this and the page silently reads D1 instead. It costs nothing: the
 * subject row is already loaded.
 */
function manifestIsFresh(manifest: CdnSubjectManifest, subject: Subject): boolean {
  const manifestStamp = Date.parse(manifest.updatedAt);
  if (!Number.isFinite(manifestStamp)) return false;
  const subjectStamp = Date.parse(subject.updatedAt);
  // An empty or unparseable subject stamp proves nothing about staleness, and
  // the manifest still carries real timestamps — let it through.
  if (!Number.isFinite(subjectStamp)) return true;
  return manifestStamp >= subjectStamp;
}

/**
 * Builds the same CatalogResource the D1 query returns, so the page cannot
 * tell the two paths apart.
 *
 * Fields the manifest deliberately omits (docs/cdn-sync.md, appendix A) are
 * null: exam metadata and the review schedule are not part of a subject
 * manifest and the subject page never reads them. The library detail page
 * still queries D1 and sees the real values. `subjectId`, `semester` and
 * `university` come from the subject row already in hand rather than being
 * duplicated into every manifest.
 */
function toManifestCatalog(resource: CdnManifestResource, subject: Subject): CatalogResource {
  return {
    id: resource.id,
    slug: resource.slug,
    kind: resource.kind,
    title: resource.title,
    description: resource.description,
    subjectId: subject.id,
    semester: subject.semester,
    chapter: resource.chapter,
    topic: resource.topic,
    tags: resource.tags,
    externalUrl: resource.url,
    youtubeId: resource.youtubeId,
    // Manifests do not carry runtimes; the library page reads D1.
    durationSeconds: null,
    channel: resource.channel,
    difficulty: resource.difficulty,
    recommendationReason: null,
    university: subject.university ?? null,
    examType: null,
    academicYear: null,
    maxMarks: null,
    contributorName: resource.contributor,
    status: resource.status,
    featured: resource.featured,
    syllabusUnitId: resource.syllabusUnitId,
    sourcePublisher: resource.sourcePublisher,
    sourceInstitution: resource.sourceInstitution,
    sourceAuthor: resource.sourceAuthor,
    licence: resource.licence,
    copyrightStatus: resource.copyrightStatus,
    verificationStatus: resource.verification,
    lastVerifiedAt: resource.lastVerifiedAt,
    nextReviewAt: null,
    linkStatus: resource.linkStatus,
    linkCheckedAt: resource.linkCheckedAt,
    createdAt: resource.createdAt,
    updatedAt: resource.updatedAt,
    subject,
  };
}

/**
 * Published resources for one subject: CDN manifest first, D1 as fallback.
 * Both branches return CatalogResource[] in the order the page has always
 * rendered them — featured first, then newest.
 */
async function loadSubjectResources(subject: Subject): Promise<CatalogResource[]> {
  const manifest = await fetchSubjectManifest(subject.slug);
  if (manifest && manifestIsFresh(manifest, subject)) {
    return manifest.resources
      .slice()
      .sort(
        (a, b) =>
          Number(b.featured) - Number(a.featured) ||
          b.createdAt.localeCompare(a.createdAt) ||
          a.slug.localeCompare(b.slug),
      )
      .map((resource) => toManifestCatalog(resource, subject));
  }

  const db = await getDb();
  const rows = await db
    .select({ resource: resources, subject: subjects })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(and(eq(resources.subjectId, subject.id), eq(resources.status, "published")))
    .orderBy(desc(resources.featured), desc(resources.createdAt));
  return rows.map(toCatalog) as CatalogResource[];
}

export async function getSubjectHubData(slug: string) {
  const db = await getDb();
  const [subject] = await db
    .select()
    .from(subjects)
    .where(eq(subjects.slug, slug))
    .limit(1);
  if (!subject) return null;

  const [
    resourceList,
    unitRows,
    questionRows,
    solutionRows,
    articleRows,
    siblingRows,
  ] = await Promise.all([
    loadSubjectResources(subject),
    getSyllabusUnits(subject.id),
    db
      .select()
      .from(solvedQuestions)
      .where(and(eq(solvedQuestions.subjectId, subject.id), eq(solvedQuestions.status, "published")))
      .orderBy(desc(solvedQuestions.examYear), asc(solvedQuestions.marks), desc(solvedQuestions.createdAt)),
    db
      .select()
      .from(paperSolutions)
      .where(eq(paperSolutions.subjectId, subject.id))
      .orderBy(desc(paperSolutions.examYear), desc(paperSolutions.createdAt)),
    db
      .select({
        id: articles.id,
        slug: articles.slug,
        title: articles.title,
        summary: articles.summary,
        coverImageUrl: articles.coverImageUrl,
        publishedAt: articles.publishedAt,
        createdAt: articles.createdAt,
        authorName: users.name,
        authorUsername: users.username,
        authorAvatarUrl: users.avatarUrl,
        authorVerifiedBadge: users.verifiedBadge,
        authorYellowBadge: users.yellowBadge,
      })
      .from(articles)
      .innerJoin(users, eq(articles.authorId, users.id))
      .where(and(eq(articles.subjectId, subject.id), eq(articles.status, "published")))
      .orderBy(desc(sql`coalesce(${articles.publishedAt}, ${articles.createdAt})`))
      .limit(12),
    db
      .select({
        slug: subjects.slug,
        name: subjects.name,
        code: subjects.code,
        semester: subjects.semester,
      })
      .from(subjects)
      .where(eq(subjects.programme, subject.programme))
      .orderBy(asc(subjects.semester), asc(subjects.name)),
  ]);

  const idx = siblingRows.findIndex((s) => s.slug === subject.slug);
  const adjacentSubjects = {
    prev: idx > 0 ? siblingRows[idx - 1] : null,
    next: idx >= 0 && idx < siblingRows.length - 1 ? siblingRows[idx + 1] : null,
  };

  const hydratedUnits: HydratedSyllabusUnit[] = unitRows.map((u) => ({
    ...u,
    topics: parseTags(u.topics),
  }));

  const solutionsByResource: Record<string, PaperSolutionRow[]> = {};
  for (const sol of solutionRows) {
    (solutionsByResource[sol.resourceId] ??= []).push(sol);
  }

  return {
    subject,
    resources: resourceList,
    syllabusUnits: hydratedUnits,
    solvedQuestions: questionRows as SolvedQuestionRow[],
    solutionsByResource,
    relatedArticles: articleRows.map((a) => ({
      ...a,
      authorVerifiedBadge: a.authorVerifiedBadge === 1,
      authorYellowBadge: a.authorYellowBadge === 1,
    })),
    adjacentSubjects,
  };
}

export async function listPublicPapersWithSolutions(filters: {
  subject?: string;
  programme?: string;
  university?: string;
  examYear?: number;
  page?: number;
  pageSize?: number;
} = {}) {
  const db = await getDb();
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 1), 100);
  const page = Math.max(1, filters.page ?? 1);
  const conditions = [eq(resources.kind, "paper"), eq(resources.status, "published")];
  if (filters.subject) conditions.push(eq(subjects.slug, filters.subject));
  if (filters.programme) conditions.push(eq(subjects.programme, filters.programme));
  if (filters.university) {
    const m = or(eq(resources.university, filters.university), eq(subjects.university, filters.university));
    if (m) conditions.push(m);
  }
  if (filters.examYear) conditions.push(eq(resources.academicYear, filters.examYear));
  const where = and(...conditions);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(where);
  const total = Number(countRow?.count ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);

  const paperRows = await db
    .select({ resource: resources, subject: subjects })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(where)
    .orderBy(desc(resources.academicYear), desc(resources.createdAt))
    .limit(pageSize)
    .offset((safePage - 1) * pageSize);

  const paperIds = paperRows.map((r) => r.resource.id);
  const solRows =
    paperIds.length > 0
      ? await db
          .select()
          .from(paperSolutions)
          .where(sql`${paperSolutions.resourceId} IN (${sql.join(paperIds.map((id) => sql`${id}`), sql`, `)})`)
      : [];

  const solMap = new Map<string, PaperSolutionRow[]>();
  for (const s of solRows) {
    const arr = solMap.get(s.resourceId) ?? [];
    arr.push(s);
    solMap.set(s.resourceId, arr);
  }

  return {
    items: paperRows.map((r) => ({
      paper: toCatalog(r),
      solutions: solMap.get(r.resource.id) ?? [],
    })),
    total,
    page: safePage,
    pageCount,
    pageSize,
  };
}

export async function listPublicSolvedQuestions(filters: {
  subject?: string;
  programme?: string;
  marks?: number;
  examYear?: number;
  unitId?: string;
  q?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const db = await getDb();
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 1), 100);
  const page = Math.max(1, filters.page ?? 1);
  const conditions = [eq(solvedQuestions.status, "published")];
  if (filters.subject) conditions.push(eq(subjects.slug, filters.subject));
  if (filters.programme) conditions.push(eq(subjects.programme, filters.programme));
  if (filters.marks) conditions.push(eq(solvedQuestions.marks, filters.marks));
  if (filters.examYear) conditions.push(eq(solvedQuestions.examYear, filters.examYear));
  if (filters.unitId) conditions.push(eq(solvedQuestions.syllabusUnitId, filters.unitId));
  if (filters.q) {
    const term = likePattern(filters.q);
    const m = or(like(solvedQuestions.question, term), like(solvedQuestions.answerMarkdown, term));
    if (m) conditions.push(m);
  }
  const where = and(...conditions);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(solvedQuestions)
    .innerJoin(subjects, eq(solvedQuestions.subjectId, subjects.id))
    .where(where);
  const total = Number(countRow?.count ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);

  const rows = await db
    .select({
      question: solvedQuestions,
      subject: subjects,
      unit: syllabusUnits,
    })
    .from(solvedQuestions)
    .innerJoin(subjects, eq(solvedQuestions.subjectId, subjects.id))
    .leftJoin(syllabusUnits, eq(solvedQuestions.syllabusUnitId, syllabusUnits.id))
    .where(where)
    .orderBy(desc(solvedQuestions.examYear), asc(solvedQuestions.marks), desc(solvedQuestions.createdAt))
    .limit(pageSize)
    .offset((safePage - 1) * pageSize);

  return {
    items: rows.map((r) => ({
      ...r.question,
      subject: {
        slug: r.subject.slug,
        name: r.subject.name,
        code: r.subject.code,
        programme: r.subject.programme,
        semester: r.subject.semester,
      },
      unit: r.unit
        ? { id: r.unit.id, unitNumber: r.unit.unitNumber, title: r.unit.title }
        : null,
    })),
    total,
    page: safePage,
    pageCount,
    pageSize,
  };
}
