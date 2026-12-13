"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getFeedRowOrder, putFeedRowOrder } from "@/db/site-queries";
import { isFeedRowKey, moveFeedRow } from "@/lib/feed-rows";
import { assertSameOrigin, getAdminSession } from "@/lib/security";

const PATH = "/admin/feed";

/** Move one /feed shelf one step up or down in the saved row order. */
export async function moveFeedRowAction(formData: FormData) {
  if (!(await getAdminSession())) redirect("/admin/login");
  if (!(await assertSameOrigin())) redirect(`${PATH}?error=origin`);

  const key = formData.get("row");
  const direction = formData.get("direction") === "up" ? "up" : "down";
  if (isFeedRowKey(key)) {
    const order = await getFeedRowOrder();
    await putFeedRowOrder(moveFeedRow(order, key, direction));
    revalidatePath("/feed");
  }

  revalidatePath(PATH);
  redirect(`${PATH}?done=rows`);
}
