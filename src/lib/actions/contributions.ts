"use server";

import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { captureServerEvent } from "@/lib/posthog-server";
import { contributions, subjects } from "@/db/schema";
import {
  assertSameOrigin,
  getClientIp,
  hashIp,
  looksAutomated,
  rateLimit,
  turnstileRejected,
} from "@/lib/security";
import {
  contributionSubmissionSchema,
  fieldErrors,
  type ActionState,
} from "@/lib/validation";

export async function submitContribution(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const parsed = contributionSubmissionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  const input = parsed.data;
  if (looksAutomated(formData.get("website"), formData.get("startedAt"))) {
    return { status: "error", message: "That submission looked automated. Try again from the form." };
  }

  const ip = await getClientIp();
  const limit = await rateLimit("contribution", ip, 3, 3600);
  if (!limit.allowed) {
    return {
      status: "error",
      message: `You have sent several suggestions already. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minutes.`,
    };
  }

  if (await turnstileRejected(formData.get("cf-turnstile-response"), ip)) {
    return { status: "error", message: "The spam check did not pass. Please try again." };
  }

  const db = await getDb();
  const [subject] = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(eq(subjects.id, input.subjectId))
    .limit(1);
  if (!subject) {
    return { status: "error", message: "Choose a subject from the list." };
  }

  try {
    await db.insert(contributions).values({
      id: crypto.randomUUID(),
      kind: input.kind,
      title: input.title,
      description: input.description,
      url: input.url,
      subjectId: subject.id,
      contributorName: input.contributorName,
      status: "pending",
      ipHash: await hashIp(ip),
      createdAt: new Date().toISOString(),
    });
  } catch {
    return { status: "error", message: "The suggestion could not be saved right now." };
  }

  // Anyone can suggest a resource. Attribute it when signed in, else personless.
  const user = await getCurrentUser().catch(() => null);
  await captureServerEvent({
    distinctId: user?.id,
    event: "contribution_submitted",
    properties: { kind: input.kind, subject_id: subject.id },
  });

  return {
    status: "success",
    message:
      "Received. A maintainer will check the link and the copyright position before it appears in the library.",
  };
}
