"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { paperSolutions, resources, solvedQuestions, subjects, syllabusUnits } from "@/db/schema";
import { queueIndexNow } from "@/lib/indexnow";
import { assertSameOrigin, getAdminSession } from "@/lib/security";
import { slugify, youtubeId } from "@/lib/utils";

const uuidSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);

const optionalUrl = z
  .string()
  .trim()
  .max(2000)
  .transform((v) => (v ? v : null))
  .refine((v) => {
    if (!v) return true;
    try {
      const u = new URL(v);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  });

const optionalDate = z
  .string()
  .trim()
  .max(10)
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v));

const syllabusUnitSchema = z.object({
  subjectId: uuidSchema,
  academicYear: z.string().trim().min(2).max(20),
  unitNumber: z.coerce.number().int().min(1).max(30),
  title: z.string().trim().min(2).max(160),
  topics: z.string().max(2000).default(""),
  sourceUrl: optionalUrl,
  effectiveFrom: optionalDate.optional(),
  effectiveUntil: optionalDate.optional(),
  changesFromPrevious: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v ? v : null))
    .optional(),
  isActive: z
    .union([z.literal("on"), z.literal("true"), z.literal("yes")])
    .optional()
    .transform((v) => Boolean(v)),
});

const solvedQuestionSchema = z.object({
  subjectId: uuidSchema,
  syllabusUnitId: z
    .string()
    .trim()
    .transform((v) => (v ? v : null))
    .nullable()
    .optional(),
  academicYear: z
    .string()
    .trim()
    .max(20)
    .transform((v) => (v ? v : null))
    .optional(),
  examYear: z
    .string()
    .trim()
    .max(10)
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1990 && v <= 2100))
    .optional(),
  marks: z.coerce.number().int().min(1).max(100),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  question: z.string().trim().min(8).max(2000),
  answerMarkdown: z.string().trim().min(10).max(12000),
  sourceLabel: z
    .string()
    .trim()
    .max(200)
    .transform((v) => (v ? v : null))
    .optional(),
  sourceUrl: optionalUrl.optional(),
  verifiedStatus: z.enum(["unverified", "community_reviewed", "verified"]).default("verified"),
});

const paperSolutionSchema = z.object({
  resourceId: uuidSchema,
  title: z.string().trim().min(3).max(200),
  solutionType: z
    .enum(["marking_scheme", "worked_pdf", "video_walkthrough", "community_notes"])
    .default("worked_pdf"),
  solutionUrl: z
    .string()
    .trim()
    .url()
    .max(2000)
    .refine((v) => v.startsWith("https://") || v.startsWith("http://")),
  summary: z
    .string()
    .trim()
    .max(600)
    .transform((v) => (v ? v : null))
    .optional(),
  examYear: z
    .string()
    .trim()
    .max(10)
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1990 && v <= 2100))
    .optional(),
  verifiedStatus: z.enum(["unverified", "verified", "official"]).default("verified"),
});

async function requireAdminContext(backTo: string) {
  if (!(await assertSameOrigin())) redirect(`${backTo}?error=origin`);
  if (!(await getAdminSession())) redirect("/admin/login");
}

export async function createSyllabusUnit(formData: FormData) {
  const subjectIdRaw = String(formData.get("subjectId") ?? "");
  const backTo = `/admin/subjects/${subjectIdRaw}`;
  await requireAdminContext(backTo);

  const parsed = syllabusUnitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${backTo}?error=invalid`);
  const input = parsed.data;

  const db = await getDb();
  const [subject] = await db
    .select({ id: subjects.id, slug: subjects.slug })
    .from(subjects)
    .where(eq(subjects.id, input.subjectId))
    .limit(1);
  if (!subject) redirect("/admin/subjects?error=missing");

  const topicsList = input.topics
    .split(/[,\n]/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 24);
  const now = new Date().toISOString();

  await db
    .insert(syllabusUnits)
    .values({
      id: crypto.randomUUID(),
      subjectId: subject.id,
      academicYear: input.academicYear,
      unitNumber: input.unitNumber,
      title: input.title,
      topics: JSON.stringify(topicsList),
      sourceUrl: input.sourceUrl,
      effectiveFrom: input.effectiveFrom ?? null,
      effectiveUntil: input.effectiveUntil ?? null,
      changesFromPrevious: input.changesFromPrevious ?? null,
      isActive: input.isActive,
      lastVerifiedAt: now.slice(0, 10),
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: [syllabusUnits.subjectId, syllabusUnits.academicYear, syllabusUnits.unitNumber],
      set: {
        title: input.title,
        topics: JSON.stringify(topicsList),
        sourceUrl: input.sourceUrl,
        effectiveFrom: input.effectiveFrom ?? null,
        effectiveUntil: input.effectiveUntil ?? null,
        changesFromPrevious: input.changesFromPrevious ?? null,
        isActive: input.isActive,
        lastVerifiedAt: now.slice(0, 10),
      },
    });

  await db
    .update(subjects)
    .set({ updatedAt: now })
    .where(eq(subjects.id, subject.id));

  await queueIndexNow([`/subjects/${subject.slug}`], "updated").catch(() => undefined);
  revalidatePath(`/admin/subjects/${subject.id}`);
  revalidatePath(`/subjects/${subject.slug}`);
  redirect(`/admin/subjects/${subject.id}?done=saved`);
}

export async function deleteSyllabusUnit(formData: FormData) {
  const subjectId = String(formData.get("subjectId") ?? "");
  const unitId = String(formData.get("unitId") ?? "");
  await requireAdminContext(`/admin/subjects/${subjectId}`);
  if (!uuidSchema.safeParse(unitId).success) redirect(`/admin/subjects/${subjectId}?error=missing`);

  const db = await getDb();
  await db.delete(syllabusUnits).where(eq(syllabusUnits.id, unitId));
  revalidatePath(`/admin/subjects/${subjectId}`);
  redirect(`/admin/subjects/${subjectId}?done=saved`);
}

export async function createSolvedQuestion(formData: FormData) {
  const subjectIdRaw = String(formData.get("subjectId") ?? "");
  const backTo = `/admin/subjects/${subjectIdRaw}`;
  await requireAdminContext(backTo);

  const parsed = solvedQuestionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${backTo}?error=invalid`);
  const input = parsed.data;

  const db = await getDb();
  const [subject] = await db
    .select({ id: subjects.id, slug: subjects.slug })
    .from(subjects)
    .where(eq(subjects.id, input.subjectId))
    .limit(1);
  if (!subject) redirect("/admin/subjects?error=missing");

  const now = new Date().toISOString();
  const baseSlug = slugify(input.question.slice(0, 64)) || "question";
  const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 6)}`;

  await db.insert(solvedQuestions).values({
    id: crypto.randomUUID(),
    slug,
    subjectId: subject.id,
    syllabusUnitId: input.syllabusUnitId ?? null,
    academicYear: input.academicYear ?? null,
    examYear: input.examYear ?? null,
    marks: input.marks,
    difficulty: input.difficulty,
    question: input.question,
    answerMarkdown: input.answerMarkdown,
    sourceLabel: input.sourceLabel ?? null,
    sourceUrl: input.sourceUrl ?? null,
    verifiedStatus: input.verifiedStatus,
    status: "published",
    createdAt: now,
    updatedAt: now,
  });

  await db.update(subjects).set({ updatedAt: now }).where(eq(subjects.id, subject.id));
  await queueIndexNow([`/subjects/${subject.slug}`], "updated").catch(() => undefined);
  revalidatePath(`/admin/subjects/${subject.id}`);
  revalidatePath(`/subjects/${subject.slug}`);
  redirect(`/admin/subjects/${subject.id}?done=saved`);
}

export async function deleteSolvedQuestion(formData: FormData) {
  const subjectId = String(formData.get("subjectId") ?? "");
  const questionId = String(formData.get("questionId") ?? "");
  await requireAdminContext(`/admin/subjects/${subjectId}`);
  if (!uuidSchema.safeParse(questionId).success) redirect(`/admin/subjects/${subjectId}?error=missing`);

  const db = await getDb();
  await db.delete(solvedQuestions).where(eq(solvedQuestions.id, questionId));
  revalidatePath(`/admin/subjects/${subjectId}`);
  redirect(`/admin/subjects/${subjectId}?done=saved`);
}

export async function createPaperSolution(formData: FormData) {
  const resourceIdRaw = String(formData.get("resourceId") ?? "");
  const backTo = `/admin/resources/${resourceIdRaw}`;
  await requireAdminContext(backTo);

  const parsed = paperSolutionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${backTo}?error=invalid`);
  const input = parsed.data;

  const db = await getDb();
  const [resource] = await db
    .select({
      id: resources.id,
      slug: resources.slug,
      subjectId: resources.subjectId,
    })
    .from(resources)
    .where(eq(resources.id, input.resourceId))
    .limit(1);
  if (!resource) redirect("/admin/resources?error=missing");

  const now = new Date().toISOString();
  await db.insert(paperSolutions).values({
    id: crypto.randomUUID(),
    resourceId: resource.id,
    subjectId: resource.subjectId,
    title: input.title,
    solutionType: input.solutionType,
    solutionUrl: input.solutionUrl,
    youtubeId:
      input.solutionType === "video_walkthrough" ? youtubeId(input.solutionUrl) : null,
    summary: input.summary ?? null,
    examYear: input.examYear ?? null,
    verifiedStatus: input.verifiedStatus,
    createdAt: now,
    updatedAt: now,
  });

  await queueIndexNow([`/library/${resource.slug}`], "updated").catch(() => undefined);
  revalidatePath(`/admin/resources/${resource.id}`);
  revalidatePath(`/library/${resource.slug}`);
  redirect(`/admin/resources/${resource.id}?done=saved`);
}

export async function deletePaperSolution(formData: FormData) {
  const resourceId = String(formData.get("resourceId") ?? "");
  const solutionId = String(formData.get("solutionId") ?? "");
  await requireAdminContext(`/admin/resources/${resourceId}`);
  if (!uuidSchema.safeParse(solutionId).success) redirect(`/admin/resources/${resourceId}?error=missing`);

  const db = await getDb();
  await db.delete(paperSolutions).where(eq(paperSolutions.id, solutionId));
  revalidatePath(`/admin/resources/${resourceId}`);
  redirect(`/admin/resources/${resourceId}?done=saved`);
}
