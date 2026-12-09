"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import {
  contributions,
  mediaUploads,
  paperSolutions,
  resources,
  reviews,
  subjects,
} from "@/db/schema";
import { purgeHiddenContent, touchSubject } from "@/db/queries";
import {
  adminConfig,
  assertSameOrigin,
  clearAdminSessionCookie,
  createSessionToken,
  getAdminSession,
  getClientIp,
  rateLimit,
  setAdminSessionCookie,
  verifyAdminPassword,
} from "@/lib/security";
import {
  adminLoginSchema,
  contributionDecisionSchema,
  purgeSchema,
  reviewDecisionSchema,
  type ActionState,
} from "@/lib/validation";
import { slugify, youtubeId } from "@/lib/utils";
import { queueIndexNow } from "@/lib/indexnow";
import { absoluteUrl } from "@/lib/seo/site";

const LOGIN_PATH = "/admin/login";

async function requireAdmin() {
  if (!(await getAdminSession())) redirect(LOGIN_PATH);
}

async function guardOrigin() {
  if (!(await assertSameOrigin())) redirect("/admin?error=origin");
}

export async function loginAdmin(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const config = await adminConfig();
  if (!config.enabled) {
    return {
      status: "error",
      message: "Admin is not configured on this deployment. Set ADMIN_PASSWORD and ADMIN_SESSION_SECRET.",
    };
  }

  const parsed = adminLoginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Enter the admin password." };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("admin-login", ip, 5, 900);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `Too many attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  const valid = await verifyAdminPassword(parsed.data.password, config.password ?? "");
  if (!valid) {
    return { status: "error", message: "That password is not correct." };
  }

  const token = await createSessionToken(config.secret ?? "");
  await setAdminSessionCookie(token);
  redirect("/admin");
}

export async function logoutAdmin() {
  if (await assertSameOrigin()) {
    await clearAdminSessionCookie();
  }
  redirect(LOGIN_PATH);
}

export async function decideContribution(formData: FormData) {
  await guardOrigin();
  await requireAdmin();

  const parsed = contributionDecisionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/contributions?error=invalid");

  const db = await getDb();
  const [contribution] = await db
    .select()
    .from(contributions)
    .where(eq(contributions.id, parsed.data.id))
    .limit(1);

  if (!contribution || contribution.status !== "pending") {
    redirect("/admin/contributions?error=missing");
  }

  if (parsed.data.decision === "reject") {
    // The status predicate makes rejection a one-way claim: a second admin
    // (or a double submit) cannot overwrite a decision that already landed.
    const rejected = await db
      .update(contributions)
      .set({ status: "rejected", reviewedAt: new Date().toISOString() })
      .where(and(eq(contributions.id, contribution.id), eq(contributions.status, "pending")))
      .returning({ id: contributions.id });
    if (rejected.length === 0) redirect("/admin/contributions?error=missing");
    revalidatePath("/admin/contributions");
    revalidatePath("/admin");
    redirect("/admin/contributions?done=rejected");
  }

  if (!contribution.subjectId) {
    redirect("/admin/contributions?error=subject");
  }

  const [subject] = await db
    .select()
    .from(subjects)
    .where(eq(subjects.id, contribution.subjectId))
    .limit(1);
  if (!subject) redirect("/admin/contributions?error=subject");

  // Claim the pending row before inserting anything. D1 serialises writes, so
  // exactly one concurrent request can move the row out of `pending`; the
  // losers see zero returned rows and stop before creating a resource.
  const resourceId = `contribution-${contribution.id}`;
  const now = new Date().toISOString();
  const claimed = await db
    .update(contributions)
    .set({ status: "approved", publishedResourceId: resourceId, reviewedAt: now })
    .where(
      and(
        eq(contributions.id, contribution.id),
        eq(contributions.status, "pending"),
        isNull(contributions.publishedResourceId),
      ),
    )
    .returning({ id: contributions.id });

  if (claimed.length === 0) redirect("/admin/contributions?error=missing");

  const base = slugify(contribution.title) || "resource";
  const slug = `${base}-${crypto.randomUUID().slice(0, 6)}`;

  try {
    await db.insert(resources).values({
      id: resourceId,
      slug,
      kind: contribution.kind,
      title: contribution.title,
      description: contribution.description,
      subjectId: subject.id,
      semester: subject.semester,
      tags: "[]",
      externalUrl: contribution.url,
      youtubeId: contribution.kind === "video" ? youtubeId(contribution.url) : null,
      contributorName: contribution.contributorName,
      status: "published",
      featured: false,
      createdAt: now,
      updatedAt: now,
    });

    // The export's freshness guard reads the subject's updatedAt, so a new
    // resource has to move it or the subject page keeps serving the old
    // manifest and this approval stays invisible until the next sync.
    await touchSubject(subject.id, now);

    // A paper and its answer key are approved as one unit. The solution link
    // is optional: a question paper is still useful on its own, so a failure
    // here must not roll back the published resource.
    if (contribution.kind === "paper") {
      let solutionLink = contribution.solutionUrl;
      if (!solutionLink && contribution.solutionMediaId) {
        const [media] = await db
          .select({ url: mediaUploads.url })
          .from(mediaUploads)
          .where(eq(mediaUploads.id, contribution.solutionMediaId))
          .limit(1);
        if (media?.url) solutionLink = absoluteUrl(media.url);
      }
      if (solutionLink) {
        await db
          .insert(paperSolutions)
          .values({
            id: `contribution-solution-${contribution.id}`,
            resourceId,
            subjectId: subject.id,
            title: `${contribution.title} — answer key`,
            solutionType: /marking|scheme/i.test(solutionLink)
              ? "marking_scheme"
              : "worked_pdf",
            solutionUrl: solutionLink,
            summary: "Community-submitted solution, reviewed with the question paper.",
            examYear: contribution.examYear ?? null,
            verifiedStatus: "unverified",
            createdAt: now,
            updatedAt: now,
          })
          .catch(() => undefined);
      }
    }
  } catch {
    // Roll the claim back so the suggestion stays actionable instead of being
    // marked approved with no published resource.
    await db
      .update(contributions)
      .set({ status: "pending", publishedResourceId: null, reviewedAt: null })
      .where(
        and(
          eq(contributions.id, contribution.id),
          eq(contributions.status, "approved"),
          eq(contributions.publishedResourceId, resourceId),
        ),
      );
    redirect("/admin/contributions?error=save");
  }

  await queueIndexNow([`/library/${slug}`, `/subjects/${subject.slug}`], "published").catch(
    () => undefined,
  );

  revalidatePath("/");
  revalidatePath("/library");
  revalidatePath("/sitemap.xml");
  revalidatePath("/admin/contributions");
  revalidatePath("/admin");
  revalidatePath(`/library/${slug}`);
  revalidatePath(`/subjects/${subject.slug}`);
  redirect("/admin/contributions?done=approved");
}

export async function moderateReview(formData: FormData) {
  await guardOrigin();
  await requireAdmin();

  const parsed = reviewDecisionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin/reviews?error=invalid");

  const db = await getDb();
  const [review] = await db
    .select({ id: reviews.id, resourceId: reviews.resourceId, resourceSlug: resources.slug })
    .from(reviews)
    .leftJoin(resources, eq(reviews.resourceId, resources.id))
    .where(eq(reviews.id, parsed.data.id))
    .limit(1);

  if (!review) redirect("/admin/reviews?error=missing");

  await db
    .update(reviews)
    .set({ status: parsed.data.decision === "hide" ? "rejected" : "approved" })
    .where(eq(reviews.id, review.id));

  revalidatePath("/reviews");
  revalidatePath("/admin/reviews");
  revalidatePath("/admin");
  if (review.resourceSlug) revalidatePath(`/library/${review.resourceSlug}`);
  redirect(`/admin/reviews?done=${parsed.data.decision}`);
}

export async function purgeHidden(formData: FormData) {
  await guardOrigin();
  await requireAdmin();

  const parsed = purgeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/admin?error=invalid");

  const result = await purgeHiddenContent(30);
  revalidatePath("/admin");
  revalidatePath("/admin/reviews");
  revalidatePath("/admin/contributions");
  redirect(`/admin?purged=${result.reviews + result.contributions}`);
}
