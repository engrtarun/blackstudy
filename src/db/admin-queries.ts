import "server-only";
import { and, asc, desc, eq, like, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "./index";
import { resources, reviews, subjects, type Resource, type Subject } from "./schema";
import { likePattern } from "@/lib/sql-like";

/** A subject row with every resource attached to it, published or not. */
export type AdminSubject = Subject & { resourceCount: number };

export async function listSubjectsForAdmin(): Promise<AdminSubject[]> {
  const db = await getDb();
  const rows = await db
    .select({
      subject: subjects,
      resourceCount: sql<number>`count(${resources.id})`,
    })
    .from(subjects)
    .leftJoin(resources, eq(resources.subjectId, subjects.id))
    .groupBy(subjects.id)
    .orderBy(asc(subjects.semester), asc(subjects.name));

  return rows.map((row) => ({ ...row.subject, resourceCount: row.resourceCount }));
}

export async function getSubjectForAdmin(id: string): Promise<Subject | null> {
  const db = await getDb();
  const [subject] = await db.select().from(subjects).where(eq(subjects.id, id)).limit(1);
  return subject ?? null;
}

/**
 * `subjects -> resources` is ON DELETE RESTRICT, so a delete has to know the
 * count first and explain it instead of failing on the foreign key.
 */
export async function countResourcesForSubject(subjectId: string): Promise<number> {
  const db = await getDb();
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(resources)
    .where(eq(resources.subjectId, subjectId));
  return row?.count ?? 0;
}

/** Reviews cascade on delete, so the count decides whether history survives. */
export async function countReviewsForResource(resourceId: string): Promise<number> {
  const db = await getDb();
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(reviews)
    .where(eq(reviews.resourceId, resourceId));
  return row?.count ?? 0;
}

export async function subjectSlugExists(slug: string): Promise<boolean> {
  const db = await getDb();
  const [row] = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(eq(subjects.slug, slug))
    .limit(1);
  return Boolean(row);
}

export async function resourceSlugExists(slug: string): Promise<boolean> {
  const db = await getDb();
  const [row] = await db
    .select({ id: resources.id })
    .from(resources)
    .where(eq(resources.slug, slug))
    .limit(1);
  return Boolean(row);
}

/** `my-subject`, `my-subject-2`, `my-subject-3`… until the slug is free. */
async function nextSlug(base: string, exists: (slug: string) => Promise<boolean>): Promise<string> {
  let candidate = base;
  let suffix = 1;
  while (await exists(candidate)) {
    suffix += 1;
    candidate = `${base}-${suffix}`;
  }
  return candidate;
}

export async function uniqueSubjectSlug(base: string): Promise<string> {
  return nextSlug(base, subjectSlugExists);
}

export async function uniqueResourceSlug(base: string): Promise<string> {
  return nextSlug(base, resourceSlugExists);
}

export type AdminResourceFilters = {
  status?: Resource["status"];
  kind?: Resource["kind"];
  semester?: number;
  q?: string;
  page?: number;
  pageSize?: number;
};

export type AdminResourceRow = Resource & { subjectName: string; subjectSlug: string };

export type AdminResourceListResult = {
  items: AdminResourceRow[];
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
};

/**
 * Admin counterpart of `listResources`: no status filter by default (the
 * caller decides), newest edit first, and it returns the raw `tags` string so
 * the edit form can round-trip it through its comma-separated input.
 */
export async function listAdminResources(
  filters: AdminResourceFilters = {},
): Promise<AdminResourceListResult> {
  const db = await getDb();
  const pageSize = filters.pageSize ?? 20;
  const page = Math.max(1, filters.page ?? 1);

  const conditions: SQL[] = [];
  if (filters.status) conditions.push(eq(resources.status, filters.status));
  if (filters.kind) conditions.push(eq(resources.kind, filters.kind));
  if (filters.semester) conditions.push(eq(resources.semester, filters.semester));
  if (filters.q) {
    const term = likePattern(filters.q);
    const search = or(
      like(resources.title, term),
      like(resources.description, term),
      like(resources.tags, term),
      like(resources.chapter, term),
      like(resources.topic, term),
      like(subjects.name, term),
      like(subjects.code, term),
    );
    if (search) conditions.push(search);
  }
  const where = and(...conditions);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(where);

  const total = countRow?.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);

  const rows = await db
    .select({ resource: resources, subjectName: subjects.name, subjectSlug: subjects.slug })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(where)
    .orderBy(desc(resources.updatedAt), desc(resources.createdAt))
    .limit(pageSize)
    .offset((safePage - 1) * pageSize);

  const items: AdminResourceRow[] = rows.map((row) => ({
    ...row.resource,
    subjectName: row.subjectName,
    subjectSlug: row.subjectSlug,
  }));

  return { items, total, page: safePage, pageCount, pageSize };
}

export type AdminResourceDetail = {
  resource: Resource;
  subjectName: string;
  reviewCount: number;
};

export async function getAdminResourceById(id: string): Promise<AdminResourceDetail | null> {
  const db = await getDb();
  const [row] = await db
    .select({ resource: resources, subjectName: subjects.name })
    .from(resources)
    .innerJoin(subjects, eq(resources.subjectId, subjects.id))
    .where(eq(resources.id, id))
    .limit(1);
  if (!row) return null;

  const reviewCount = await countReviewsForResource(id);
  return { resource: row.resource, subjectName: row.subjectName, reviewCount };
}

export async function listSubjectSemesters(): Promise<number[]> {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ semester: subjects.semester })
    .from(subjects)
    .orderBy(asc(subjects.semester));
  return rows.map((row) => row.semester);
}
