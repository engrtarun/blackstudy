"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import type { z } from "zod";
import { getDb } from "@/db";
import { subjects } from "@/db/schema";
import {
  countResourcesForSubject,
  getSubjectForAdmin,
  uniqueSubjectSlug,
} from "@/db/admin-queries";
import { assertSameOrigin, getAdminSession } from "@/lib/security";
import { fieldErrors } from "@/lib/validation";
import { recordIdSchema, subjectFormSchema } from "@/lib/validation/admin-catalog";
import { slugify } from "@/lib/utils";
import { queueIndexNow } from "@/lib/indexnow";

const LIST_PATH = "/admin/subjects";

async function guardAdmin() {
  if (!(await assertSameOrigin())) redirect(`${LIST_PATH}?error=origin`);
  if (!(await getAdminSession())) redirect("/admin/login");
}

function redirectInvalid(backTo: string, error: z.ZodError): never {
  const fields = Object.keys(fieldErrors(error)).join(",");
  return redirect(`${backTo}?error=invalid&fields=${encodeURIComponent(fields)}`);
}

function revalidateSubjects() {
  revalidatePath(LIST_PATH);
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/subjects");
  revalidatePath("/courses");
  revalidatePath("/sitemap.xml");
}

export async function createSubject(formData: FormData): Promise<void> {
  await guardAdmin();

  const parsed = subjectFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirectInvalid(`${LIST_PATH}/new`, parsed.error);
  const input = parsed.data;

  const base = slugify(input.name) || slugify(input.code) || "subject";
  const slug = await uniqueSubjectSlug(base);
  const db = await getDb();
  const now = new Date().toISOString();

  const indexingStatus = input.indexingStatus ?? (input.indexable ? "indexable" : "noindex");
  const isIndexable = indexingStatus === "indexable";

  try {
    await db.insert(subjects).values({
      id: crypto.randomUUID(),
      slug,
      name: input.name,
      code: input.code,
      programme: input.programme,
      university: input.university,
      semester: input.semester,
      description: input.description,
      syllabusUrl: input.syllabusUrl,
      academicYear: input.academicYear,
      indexable: isIndexable,
      indexingStatus,
      createdAt: now,
      updatedAt: now,
    });
  } catch {
    redirect(`${LIST_PATH}/new?error=save`);
  }

  if (isIndexable) {
    await queueIndexNow([`/subjects/${slug}`], "published").catch(() => undefined);
  }

  revalidateSubjects();
  redirect(`${LIST_PATH}?done=created`);
}

export async function updateSubject(formData: FormData): Promise<void> {
  await guardAdmin();

  const idParsed = recordIdSchema.safeParse(formData.get("id"));
  if (!idParsed.success) redirect(`${LIST_PATH}?error=missing`);
  const id = idParsed.data;

  const existing = await getSubjectForAdmin(id);
  if (!existing) redirect(`${LIST_PATH}?error=missing`);

  const parsed = subjectFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirectInvalid(`${LIST_PATH}/${id}`, parsed.error);
  const input = parsed.data;

  const indexingStatus = input.indexingStatus ?? (input.indexable ? "indexable" : "noindex");
  const isIndexable = indexingStatus === "indexable";

  const db = await getDb();
  try {
    // The slug is a public URL and is deliberately absent from this set.
    await db
      .update(subjects)
      .set({
        name: input.name,
        code: input.code,
        programme: input.programme,
        university: input.university,
        semester: input.semester,
        description: input.description,
        syllabusUrl: input.syllabusUrl,
        academicYear: input.academicYear,
        indexable: isIndexable,
        indexingStatus,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(subjects.id, existing.id));
  } catch {
    redirect(`${LIST_PATH}/${id}?error=save`);
  }

  if (isIndexable) {
    await queueIndexNow([`/subjects/${existing.slug}`], "updated").catch(() => undefined);
  } else if (existing.indexable) {
    await queueIndexNow([`/subjects/${existing.slug}`], "deleted").catch(() => undefined);
  }

  revalidateSubjects();
  revalidatePath(`${LIST_PATH}/${id}`);
  revalidatePath(`/subjects/${existing.slug}`);
  redirect(`${LIST_PATH}/${id}?done=saved`);
}

export async function deleteSubject(formData: FormData): Promise<void> {
  await guardAdmin();

  const idParsed = recordIdSchema.safeParse(formData.get("id"));
  if (!idParsed.success) redirect(`${LIST_PATH}?error=missing`);
  const id = idParsed.data;

  const resourceCount = await countResourcesForSubject(id);
  if (resourceCount > 0) {
    redirect(`${LIST_PATH}?error=in-use&count=${resourceCount}`);
  }

  const existing = await getSubjectForAdmin(id);
  if (!existing) redirect(`${LIST_PATH}?error=missing`);

  const db = await getDb();
  let deleted = 0;
  try {
    const rows = await db
      .delete(subjects)
      .where(eq(subjects.id, id))
      .returning({ id: subjects.id });
    deleted = rows.length;
  } catch {
    // The row gained a resource between the count and the delete: the FK
    // restriction still protects it, so report the same class of problem.
    redirect(`${LIST_PATH}?error=delete-failed`);
  }
  if (deleted === 0) redirect(`${LIST_PATH}?error=missing`);

  await queueIndexNow([`/subjects/${existing.slug}`], "deleted").catch(() => undefined);

  revalidateSubjects();
  redirect(`${LIST_PATH}?done=deleted`);
}
