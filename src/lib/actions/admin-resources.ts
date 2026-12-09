"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import type { z } from "zod";
import { getDb } from "@/db";
import { resources, subjects } from "@/db/schema";
import {
  countReviewsForResource,
  getAdminResourceById,
  uniqueResourceSlug,
} from "@/db/admin-queries";
import { touchSubject } from "@/db/queries";
import { assertSameOrigin, getAdminSession } from "@/lib/security";
import { queueIndexNow } from "@/lib/indexnow";
import { fieldErrors } from "@/lib/validation";
import { recordIdSchema, resourceFormSchema } from "@/lib/validation/admin-catalog";
import { slugify, youtubeId } from "@/lib/utils";

const LIST_PATH = "/admin/resources";

async function guardAdmin() {
  if (!(await assertSameOrigin())) redirect(`${LIST_PATH}?error=origin`);
  if (!(await getAdminSession())) redirect("/admin/login");
}

function redirectInvalid(backTo: string, error: z.ZodError): never {
  const fields = Object.keys(fieldErrors(error)).join(",");
  return redirect(`${backTo}?error=invalid&fields=${encodeURIComponent(fields)}`);
}

function revalidateResources() {
  revalidatePath(LIST_PATH);
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/library");
  revalidatePath("/notes");
  revalidatePath("/papers");
  revalidatePath("/videos");
  revalidatePath("/resources");
  revalidatePath("/sitemap.xml");
}

export async function createResource(formData: FormData): Promise<void> {
  await guardAdmin();

  const parsed = resourceFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirectInvalid(`${LIST_PATH}/new`, parsed.error);
  const input = parsed.data;

  const db = await getDb();
  const [subject] = await db
    .select()
    .from(subjects)
    .where(eq(subjects.id, input.subjectId))
    .limit(1);
  if (!subject) redirect(`${LIST_PATH}/new?error=subject`);

  const base = slugify(input.title) || "resource";
  const slug = await uniqueResourceSlug(base);
  const now = new Date().toISOString();
  const tags = input.tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 12);

  try {
    await db.insert(resources).values({
      id: crypto.randomUUID(),
      slug,
      kind: input.kind,
      title: input.title,
      description: input.description,
      subjectId: subject.id,
      syllabusUnitId: input.syllabusUnitId ?? null,
      semester: subject.semester,
      chapter: input.chapter,
      topic: input.topic,
      tags: JSON.stringify(tags),
      externalUrl: input.externalUrl,
      youtubeId: input.youtubeId || (input.kind === "video" ? youtubeId(input.externalUrl) : null),
      channel: input.channel,
      difficulty: input.difficulty,
      recommendationReason: input.recommendationReason,
      university: input.university,
      examType: input.examType,
      academicYear: input.academicYear,
      maxMarks: input.maxMarks,
      contributorName: input.contributorName || "Maintainers",
      status: input.status,
      featured: input.featured,
      sourcePublisher: input.sourcePublisher,
      sourceInstitution: input.sourceInstitution,
      sourceAuthor: input.sourceAuthor,
      licence: input.licence,
      copyrightStatus: input.copyrightStatus,
      verificationStatus: input.verificationStatus,
      lastVerifiedAt: input.lastVerifiedAt,
      nextReviewAt: input.nextReviewAt,
      linkStatus: input.linkStatus,
      linkCheckedAt: input.linkCheckedAt,
      createdAt: now,
      updatedAt: now,
    });
  } catch {
    redirect(`${LIST_PATH}/new?error=save`);
  }

  await touchSubject(subject.id);

  if (input.status === "published") {
    await queueIndexNow([`/library/${slug}`], "published").catch(() => undefined);
  }

  revalidateResources();
  redirect(`${LIST_PATH}?done=created`);
}

export async function updateResource(formData: FormData): Promise<void> {
  await guardAdmin();

  const idParsed = recordIdSchema.safeParse(formData.get("id"));
  if (!idParsed.success) redirect(`${LIST_PATH}?error=missing`);
  const id = idParsed.data;

  const existing = await getAdminResourceById(id);
  if (!existing) redirect(`${LIST_PATH}?error=missing`);

  const parsed = resourceFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirectInvalid(`${LIST_PATH}/${id}`, parsed.error);
  const input = parsed.data;

  const db = await getDb();
  const [subject] = await db
    .select()
    .from(subjects)
    .where(eq(subjects.id, input.subjectId))
    .limit(1);
  if (!subject) redirect(`${LIST_PATH}/${id}?error=subject`);

  const tags = input.tags
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 12);

  try {
    // `slug` and `createdAt` are absent on purpose: the slug is the public
    // URL and the created date is provenance.
    await db
      .update(resources)
      .set({
        kind: input.kind,
        title: input.title,
        description: input.description,
        subjectId: subject.id,
        syllabusUnitId: input.syllabusUnitId ?? null,
        semester: subject.semester,
        chapter: input.chapter,
        topic: input.topic,
        tags: JSON.stringify(tags),
        externalUrl: input.externalUrl,
        youtubeId:
          input.youtubeId || (input.kind === "video" ? youtubeId(input.externalUrl) : null),
        channel: input.channel,
        difficulty: input.difficulty,
        recommendationReason: input.recommendationReason,
        university: input.university,
        examType: input.examType,
        academicYear: input.academicYear,
        maxMarks: input.maxMarks,
        contributorName: input.contributorName || "Maintainers",
        status: input.status,
        featured: input.featured,
        sourcePublisher: input.sourcePublisher,
        sourceInstitution: input.sourceInstitution,
        sourceAuthor: input.sourceAuthor,
        licence: input.licence,
        copyrightStatus: input.copyrightStatus,
        verificationStatus: input.verificationStatus,
        lastVerifiedAt: input.lastVerifiedAt,
        nextReviewAt: input.nextReviewAt,
        linkStatus: input.linkStatus,
        linkCheckedAt: input.linkCheckedAt,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(resources.id, id));
  } catch {
    redirect(`${LIST_PATH}/${id}?error=save`);
  }

  // Both subjects changed if the resource moved between them.
  await touchSubject(subject.id);
  if (existing.resource.subjectId !== subject.id) {
    await touchSubject(existing.resource.subjectId);
  }

  await queueIndexNow([`/library/${existing.resource.slug}`], "updated").catch(() => undefined);

  revalidateResources();
  revalidatePath(`/library/${existing.resource.slug}`);
  redirect(`${LIST_PATH}/${id}?done=saved`);
}

export async function deleteResource(formData: FormData): Promise<void> {
  await guardAdmin();

  const idParsed = recordIdSchema.safeParse(formData.get("id"));
  if (!idParsed.success) redirect(`${LIST_PATH}?error=missing`);
  const id = idParsed.data;

  const reviewCount = await countReviewsForResource(id);
  if (reviewCount > 0) {
    redirect(`${LIST_PATH}?error=has-reviews&count=${reviewCount}`);
  }

  const db = await getDb();
  const [target] = await db
    .select({ slug: resources.slug, subjectId: resources.subjectId })
    .from(resources)
    .where(eq(resources.id, id))
    .limit(1);
  if (!target) redirect(`${LIST_PATH}?error=missing`);

  let deleted = 0;
  try {
    const rows = await db
      .delete(resources)
      .where(eq(resources.id, id))
      .returning({ id: resources.id });
    deleted = rows.length;
  } catch {
    redirect(`${LIST_PATH}?error=delete-failed`);
  }
  if (deleted === 0) redirect(`${LIST_PATH}?error=missing`);

  await touchSubject(target.subjectId);

  await queueIndexNow([`/library/${target.slug}`], "deleted").catch(() => undefined);

  revalidateResources();
  redirect(`${LIST_PATH}?done=deleted`);
}

export async function toggleResourceFeatured(formData: FormData): Promise<void> {
  await guardAdmin();

  const idParsed = recordIdSchema.safeParse(formData.get("id"));
  if (!idParsed.success) redirect(`${LIST_PATH}?error=missing`);
  const id = idParsed.data;

  const db = await getDb();
  const [row] = await db
    .select({ id: resources.id, slug: resources.slug, featured: resources.featured, subjectId: resources.subjectId })
    .from(resources)
    .where(eq(resources.id, id))
    .limit(1);
  if (!row) redirect(`${LIST_PATH}?error=missing`);

  try {
    await db
      .update(resources)
      .set({ featured: !row.featured, updatedAt: new Date().toISOString() })
      .where(eq(resources.id, row.id));
  } catch {
    redirect(`${LIST_PATH}?error=save`);
  }

  // `featured` decides the order the subject page renders resources in, so the
  // manifest is wrong without this even though no text changed.
  await touchSubject(row.subjectId);

  revalidateResources();
  revalidatePath(`/library/${row.slug}`);
  redirect(`${LIST_PATH}?done=featured`);
}
