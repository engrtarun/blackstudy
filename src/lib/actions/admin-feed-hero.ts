"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { saveHeroSlot, swapHeroSlots } from "@/db/hero-slots";
import { HERO_AUTO_KEYS, HERO_SLOT_COUNT } from "@/lib/feed-hero-slots";
import { assertSameOrigin, getAdminSession } from "@/lib/security";

const PATH = "/admin/feed";

/** Trimmed single-line copy, or null when the field is blank. */
function text(form: FormData, key: string, max = 500): string | null {
  const value = form.get(key);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

/**
 * Upsert one of the nine /feed hero slots. Auto slots only need `autoKey`;
 * custom slots must at least carry a title and an href, otherwise the slide
 * would be skipped on the wall anyway.
 */
export async function saveHeroSlotAction(formData: FormData) {
  if (!(await getAdminSession())) redirect("/admin/login");
  if (!(await assertSameOrigin())) redirect(`${PATH}?error=origin`);

  const position = Number(formData.get("position"));
  if (!Number.isInteger(position) || position < 1 || position > HERO_SLOT_COUNT) {
    redirect(`${PATH}?error=position`);
  }

  const source = formData.get("source") === "custom" ? "custom" : "auto";
  const autoKeyRaw = text(formData, "autoKey", 40);
  const autoKey =
    autoKeyRaw && (HERO_AUTO_KEYS as readonly string[]).includes(autoKeyRaw)
      ? autoKeyRaw
      : null;
  if (source === "auto" && !autoKey) redirect(`${PATH}?error=auto`);
  if (source === "custom" && (!text(formData, "title") || !text(formData, "href", 2000))) {
    redirect(`${PATH}?error=custom`);
  }

  await saveHeroSlot({
    position,
    enabled: formData.get("enabled") === "on",
    source,
    autoKey,
    eyebrow: text(formData, "eyebrow", 80),
    title: text(formData, "title", 160),
    dek: text(formData, "dek", 400),
    href: text(formData, "href", 2000),
    cta: text(formData, "cta", 40),
    imageUrl: text(formData, "imageUrl", 2000),
    videoUrl: text(formData, "videoUrl", 2000),
    chip: text(formData, "chip", 40),
    meta: text(formData, "meta", 120),
  });

  revalidatePath("/feed");
  revalidatePath(PATH);
  redirect(`${PATH}?done=${position}`);
}

/**
 * Move one hero slot up or down by swapping its contents with the neighbour.
 * The direction arrives as a bound argument: a React `formAction` button does
 * not add its own name/value to the submitted FormData, so reading
 * `formData.get("direction")` would always be null. Only `position` is read
 * from the form — the other fields are ignored on purpose.
 */
export async function moveHeroSlotAction(direction: "up" | "down", formData: FormData) {
  if (!(await getAdminSession())) redirect("/admin/login");
  if (!(await assertSameOrigin())) redirect(`${PATH}?error=origin`);

  const position = Number(formData.get("position"));
  const target = position + (direction === "up" ? -1 : 1);
  if (
    Number.isInteger(position) &&
    position >= 1 &&
    position <= HERO_SLOT_COUNT &&
    target >= 1 &&
    target <= HERO_SLOT_COUNT
  ) {
    await swapHeroSlots(position, target);
    revalidatePath("/feed");
  }
  revalidatePath(PATH);
  redirect(`${PATH}?done=order`);
}
