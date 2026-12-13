"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  deleteFeedPromo,
  listFeedPromos,
  saveFeedPromo,
  swapFeedPromoPositions,
} from "@/db/feed-promos";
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
 * Insert or update one /feed promo unit. New promos land at the end of the
 * list; edits keep their slot, so saving copy never reshuffles the wall.
 */
export async function saveFeedPromoAction(formData: FormData) {
  if (!(await getAdminSession())) redirect("/admin/login");
  if (!(await assertSameOrigin())) redirect(`${PATH}?error=origin`);

  const idRaw = formData.get("id");
  const id = typeof idRaw === "string" && idRaw.trim() ? Number(idRaw) : null;
  if (id !== null && !Number.isInteger(id)) redirect(`${PATH}?error=promo`);

  const href = text(formData, "href", 2000);
  const eyebrow = text(formData, "eyebrow", 60);
  const title = text(formData, "title", 120);
  const blurb = text(formData, "blurb", 80);
  const cta = text(formData, "cta", 40);
  if (!href || !eyebrow || !title || !blurb || !cta) redirect(`${PATH}?error=promo`);

  const rows = await listFeedPromos();
  const existing = id === null ? undefined : rows.find((row) => row.id === id);
  const nextPosition = rows.reduce((max, row) => Math.max(max, row.position), 0) + 1;

  await saveFeedPromo({
    id: existing?.id,
    position: existing?.position ?? nextPosition,
    enabled: formData.get("enabled") === "on",
    href,
    eyebrow,
    title,
    blurb,
    cta,
    caption: text(formData, "caption", 120),
    imageUrl: text(formData, "imageUrl", 2000),
  });

  revalidatePath("/feed");
  revalidatePath(PATH);
  redirect(`${PATH}?done=promo`);
}

export async function deleteFeedPromoAction(formData: FormData) {
  if (!(await getAdminSession())) redirect("/admin/login");
  if (!(await assertSameOrigin())) redirect(`${PATH}?error=origin`);

  const id = Number(formData.get("id"));
  if (Number.isInteger(id)) await deleteFeedPromo(id);

  revalidatePath("/feed");
  revalidatePath(PATH);
  redirect(`${PATH}?done=promo`);
}

/** Move a promo one slot up or down by swapping positions with its neighbour. */
export async function moveFeedPromoAction(formData: FormData) {
  if (!(await getAdminSession())) redirect("/admin/login");
  if (!(await assertSameOrigin())) redirect(`${PATH}?error=origin`);

  const id = Number(formData.get("id"));
  const direction = formData.get("direction") === "up" ? "up" : "down";
  if (Number.isInteger(id)) {
    const rows = await listFeedPromos();
    const index = rows.findIndex((row) => row.id === id);
    const target = index + (direction === "up" ? -1 : 1);
    if (index >= 0 && target >= 0 && target < rows.length) {
      await swapFeedPromoPositions(rows[index].id, rows[target].id);
      revalidatePath("/feed");
    }
  }

  revalidatePath(PATH);
  redirect(`${PATH}?done=promo`);
}
