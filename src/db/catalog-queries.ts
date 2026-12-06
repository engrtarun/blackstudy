import "server-only";
import { and, asc, desc, eq, like, or, sql } from "drizzle-orm";
import { getDb } from "./index";
import { resources, subjects, syllabusUnits, type Subject } from "./schema";
import { programmeSlug } from "@/lib/courses";
import { likePattern } from "@/lib/sql-like";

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
export async function listProgrammeSummaries(): Promise<ProgrammeSummary[]> {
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

export async function getProgrammeOverview(slug: string): Promise<ProgrammeOverview | null> {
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

  const matching = rows.filter((row) => programmeSlug(row.subject.programme) === slug);
  if (matching.length === 0) return null;

  const name = matching[0].subject.programme;
  const universities = new Map<string, Map<number, SubjectWithCount[]>>();
  let resourceCount = 0;
  let lastUpdated = "";

  for (const row of matching) {
    const subject: SubjectWithCount = {
      ...row.subject,
      resourceCount: Number(row.resourceCount ?? 0),
    };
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
    semesters: [...new Set(matching.map((row) => row.subject.semester))].sort((a, b) => a - b),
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

export async function listUniversitySummaries(): Promise<UniversitySummary[]> {
  const db = await getDb();
  const rows = await db
    .select({
      university: subjects.university,
      programme: subjects.programme,
      semester: subjects.semester,
    })
    .from(subjects)
    .where(eq(subjects.indexable, true));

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

/** Syllabus units for one subject, newest academic year first. */
export async function getSyllabusUnits(subjectId: string) {
  const db = await getDb();
  return db
    .select()
    .from(syllabusUnits)
    .where(eq(syllabusUnits.subjectId, subjectId))
    .orderBy(desc(syllabusUnits.academicYear), asc(syllabusUnits.unitNumber));
}
