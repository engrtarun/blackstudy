"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { articles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { persistArticle } from "@/lib/article-service";
import { queueIndexNow } from "@/lib/indexnow";
import { captureServerEvent } from "@/lib/posthog-server";
import { assertSameOrigin, getClientIp, looksAutomated } from "@/lib/security";
import { fieldErrors, type ActionState } from "@/lib/validation";
import { articleDeleteSchema, articleSubmissionSchema } from "@/lib/validation/articles";

export async function saveArticle(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!(await assertSameOrigin())) {
    return { status: "error", message: "That request could not be verified. Reload and try again." };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { status: "error", message: "Sign in first to save or publish an article." };
  }

  const parsed = articleSubmissionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: "error", message: "Check the highlighted fields.", errors: fieldErrors(parsed.error) };
  }

  const input = parsed.data;
  if (looksAutomated(formData.get("website"), formData.get("startedAt"))) {
    return { status: "error", message: "That submission looked automated. Reload the page and try again." };
  }

  const result = await persistArticle({
    author: user,
    ip: await getClientIp(),
    input,
    turnstileToken: formData.get("cf-turnstile-response"),
  });
  if (!result.ok) {
    return { status: "error", message: result.message, ...(result.errors ? { errors: result.errors } : {}) };
  }

  await captureServerEvent({
    distinctId: user.id,
    event: "article_saved",
    properties: {
      intent: input.intent,
      status: result.status,
      needs_review: result.needsReview,
      article_slug: result.slug,
    },
  });

  redirect(result.url);
}

export async function deleteUserArticle(formData: FormData) {
  if (!(await assertSameOrigin())) {
    redirect("/articles?error=origin");
  }

  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/articles");
  }

  const parsed = articleDeleteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    redirect(`/u/${user.username}?tab=archive&error=invalid`);
  }

  const db = await getDb();
  const [deleted] = await db
    .delete(articles)
    .where(and(eq(articles.id, parsed.data.id), eq(articles.authorId, user.id)))
    .returning({ slug: articles.slug });

  revalidatePath("/articles");
  revalidatePath(`/u/${user.username}`);
  if (deleted?.slug) {
    revalidatePath(`/articles/${deleted.slug}`);
    await queueIndexNow([`/articles/${deleted.slug}`], "deleted").catch(() => undefined);
  }
  revalidatePath("/sitemap.xml");
  redirect(`/u/${user.username}?tab=archive&deleted=1`);
}
