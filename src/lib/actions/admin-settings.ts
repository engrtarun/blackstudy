"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSiteSettings, putSiteSetting } from "@/db/site-queries";
import { assertSameOrigin, getAdminSession } from "@/lib/security";
import { SUBJECT_SLUG_PATTERN, siteSettingsInputSchema } from "@/lib/validation/admin-site";

const SETTINGS_PATH = "/admin/settings";

export async function saveSiteSettings(formData: FormData) {
  if (!(await getAdminSession())) redirect("/admin/login");
  if (!(await assertSameOrigin())) redirect(`${SETTINGS_PATH}?error=origin`);

  const parsed = siteSettingsInputSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${SETTINGS_PATH}?error=invalid`);

  const slugs = parsed.data.subjectCards
    .split(",")
    .map((slug) => slug.trim())
    .filter(Boolean);
  if (slugs.some((slug) => !SUBJECT_SLUG_PATTERN.test(slug))) {
    redirect(`${SETTINGS_PATH}?error=slug`);
  }

  const current = await getSiteSettings();
  await putSiteSetting("counter_target", parsed.data.counterTarget);
  await putSiteSetting("counter_start", parsed.data.counterStart);
  await putSiteSetting("counter_end", parsed.data.counterEnd);
  // Only re-date the real count when the number actually changes. Saving an
  // unrelated field must not reset the projection back to the base.
  if (parsed.data.counterBase !== current.counterBase) {
    await putSiteSetting("counter_base", parsed.data.counterBase);
  }
  await putSiteSetting("subject_cards", slugs);

  // The homepage reads both keys on every render.
  revalidatePath("/", "layout");
  redirect(`${SETTINGS_PATH}?done=saved`);
}
