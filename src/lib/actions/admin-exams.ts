"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { examPapers, examSessions, subjects } from "@/db/schema";
import { queueIndexNow } from "@/lib/indexnow";
import { assertSameOrigin, getAdminSession } from "@/lib/security";
import { examPaperInputSchema, examSessionInputSchema } from "@/lib/validation/admin-site";

const EXAMS_PATH = "/admin/exams";

async function guard(base: string) {
  if (!(await getAdminSession())) redirect("/admin/login");
  if (!(await assertSameOrigin())) redirect(`${base}?error=origin`);
}

/** The homepage, the /exams page and the ICS feed all read this data. */
function revalidateExamPages() {
  revalidatePath("/", "layout");
  revalidatePath("/exams");
}

export async function createSession(formData: FormData) {
  await guard(`${EXAMS_PATH}/sessions/new`);
  const parsed = examSessionInputSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${EXAMS_PATH}/sessions/new?error=invalid`);

  const db = await getDb();
  await db.insert(examSessions).values({
    id: crypto.randomUUID(),
    programme: parsed.data.programme,
    semester: parsed.data.semester,
    label: parsed.data.label,
    timeZone: parsed.data.timeZone,
    createdAt: new Date().toISOString(),
  });

  revalidateExamPages();
  await queueIndexNow(["/exams"], "updated").catch(() => undefined);
  redirect(`${EXAMS_PATH}?done=session`);
}

export async function updateSession(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await guard(`${EXAMS_PATH}`);
  if (!id) redirect(`${EXAMS_PATH}?error=missing`);

  const parsed = examSessionInputSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${EXAMS_PATH}/sessions/${id}?error=invalid`);

  const db = await getDb();
  const updated = await db
    .update(examSessions)
    .set({
      programme: parsed.data.programme,
      semester: parsed.data.semester,
      label: parsed.data.label,
      timeZone: parsed.data.timeZone,
    })
    .where(examSessionId(id))
    .returning({ id: examSessions.id });
  if (updated.length === 0) redirect(`${EXAMS_PATH}?error=missing`);

  revalidateExamPages();
  await queueIndexNow(["/exams"], "updated").catch(() => undefined);
  redirect(`${EXAMS_PATH}?done=session`);
}

export async function deleteSession(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await guard(EXAMS_PATH);
  if (!id) redirect(`${EXAMS_PATH}?error=missing`);

  // Deleting the session removes its papers (ON DELETE CASCADE). The admin
  // page states that next to the button.
  const db = await getDb();
  const deleted = await db
    .delete(examSessions)
    .where(examSessionId(id))
    .returning({ id: examSessions.id });
  if (deleted.length === 0) redirect(`${EXAMS_PATH}?error=missing`);

  revalidateExamPages();
  redirect(`${EXAMS_PATH}?done=session-deleted`);
}

export async function createPaper(formData: FormData) {
  const input = examPaperInputSchema.safeParse(Object.fromEntries(formData));
  await guard(`${EXAMS_PATH}/papers/new`);
  if (!input.success) redirect(`${EXAMS_PATH}/papers/new?error=invalid`);

  const db = await getDb();
  if (!(await sessionExists(input.data.sessionId))) {
    redirect(`${EXAMS_PATH}/papers/new?error=session`);
  }
  if (input.data.subjectSlug && !(await subjectExists(input.data.subjectSlug))) {
    redirect(`${EXAMS_PATH}/papers/new?error=subject`);
  }

  await db.insert(examPapers).values({
    id: crypto.randomUUID(),
    sessionId: input.data.sessionId,
    code: input.data.code,
    subject: input.data.subject,
    subjectSlug: input.data.subjectSlug || null,
    date: input.data.date,
    start: input.data.start,
    end: input.data.end,
    marks: input.data.marks,
    durationMinutes: input.data.durationMinutes,
    sortOrder: input.data.sortOrder,
  });

  revalidateExamPages();
  await queueIndexNow(["/exams"], "updated").catch(() => undefined);
  redirect(`${EXAMS_PATH}?done=paper`);
}

export async function updatePaper(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const input = examPaperInputSchema.safeParse(Object.fromEntries(formData));
  await guard(EXAMS_PATH);
  if (!id) redirect(`${EXAMS_PATH}?error=missing`);
  if (!input.success) redirect(`${EXAMS_PATH}/papers/${id}?error=invalid`);

  const db = await getDb();
  if (!(await sessionExists(input.data.sessionId))) {
    redirect(`${EXAMS_PATH}?error=missing`);
  }
  if (input.data.subjectSlug && !(await subjectExists(input.data.subjectSlug))) {
    redirect(`${EXAMS_PATH}/papers/${id}?error=subject`);
  }

  const updated = await db
    .update(examPapers)
    .set({
      sessionId: input.data.sessionId,
      code: input.data.code,
      subject: input.data.subject,
      subjectSlug: input.data.subjectSlug || null,
      date: input.data.date,
      start: input.data.start,
      end: input.data.end,
      marks: input.data.marks,
      durationMinutes: input.data.durationMinutes,
      sortOrder: input.data.sortOrder,
    })
    .where(examPaperId(id))
    .returning({ id: examPapers.id });
  if (updated.length === 0) redirect(`${EXAMS_PATH}?error=missing`);

  revalidateExamPages();
  await queueIndexNow(["/exams"], "updated").catch(() => undefined);
  redirect(`${EXAMS_PATH}?done=paper`);
}

export async function deletePaper(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  await guard(EXAMS_PATH);
  if (!id) redirect(`${EXAMS_PATH}?error=missing`);

  const db = await getDb();
  const deleted = await db
    .delete(examPapers)
    .where(examPaperId(id))
    .returning({ id: examPapers.id });
  if (deleted.length === 0) redirect(`${EXAMS_PATH}?error=missing`);

  revalidateExamPages();
  redirect(`${EXAMS_PATH}?done=paper-deleted`);
}

function examSessionId(id: string) {
  return eq(examSessions.id, id);
}

function examPaperId(id: string) {
  return eq(examPapers.id, id);
}

async function sessionExists(id: string) {
  const db = await getDb();
  const [row] = await db
    .select({ id: examSessions.id })
    .from(examSessions)
    .where(examSessionId(id))
    .limit(1);
  return Boolean(row);
}

async function subjectExists(slug: string) {
  const db = await getDb();
  const [row] = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(eq(subjects.slug, slug))
    .limit(1);
  return Boolean(row);
}
