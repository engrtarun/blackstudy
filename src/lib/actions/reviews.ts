"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { resources, reviews } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { captureServerEvent } from "@/lib/posthog-server";
import {
  assertSameOrigin,
  getClientIp,
  hashIp,
  looksAutomated,
  rateLimit,
  turnstileRejected,
} from "@/lib/security";
import {
  fieldErrors,
  reviewSubmissionSchema,
  type ActionState,
} from "@/lib/validation";

export async function submitReview(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Sign in with your account to add a review." };
  }

  formData.set("name", user.name);

  const parsed = reviewSubmissionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  const input = parsed.data;
  if (looksAutomated(formData.get("website"), formData.get("startedAt"))) {
    return { status: "error", message: "That submission looked automated. Try again from the form." };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("review", ip, 4, 3600);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `You have posted several reviews already. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  if (await turnstileRejected(formData.get("cf-turnstile-response"), ip)) {
    return { status: "error", message: "The spam check did not pass. Please try again." };
  }

  const db = await getDb();
  let slug: string | null = null;
  if (input.resourceId) {
    const [resource] = await db
      .select({ slug: resources.slug })
      .from(resources)
      .where(and(eq(resources.id, input.resourceId), eq(resources.status, "published")))
      .limit(1);
    if (!resource) {
      return { status: "error", message: "That resource is no longer available." };
    }
    slug = resource.slug;
  }

  try {
    await db.insert(reviews).values({
      id: crypto.randomUUID(),
      resourceId: input.resourceId || null,
      userId: user.id,
      avatarUrl: user.avatarUrl ?? null,
      name: user.name,
      course: input.course ?? null,
      rating: input.rating,
      body: input.body,
      status: "approved",
      ipHash: await hashIp(ip),
      createdAt: new Date().toISOString(),
    });
  } catch {
    return { status: "error", message: "The review could not be saved right now." };
  }

  revalidatePath("/reviews");
  revalidatePath("/");
  if (slug) revalidatePath(`/library/${slug}`);

  await captureServerEvent({
    distinctId: user.id,
    event: "review_submitted",
    properties: { rating: input.rating, resource_slug: slug, has_resource: Boolean(slug) },
  });

  return {
    status: "success",
    message: "Published. Thank you — reviews are moderated after posting, not before.",
  };
}
