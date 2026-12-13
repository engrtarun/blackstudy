"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteVideoAsset } from "@/lib/github-videos";
import { assertSameOrigin, getAdminSession } from "@/lib/security";

const PATH = "/admin/feed";

/**
 * Remove one video from the GitHub release. The row that used it keeps its
 * saved URL: the feed's `<video onError>` falls back to the poster, and the
 * slot form can be pointed at a new upload from the library.
 */
export async function deleteFeedVideoAction(formData: FormData) {
  if (!(await getAdminSession())) redirect("/admin/login");
  if (!(await assertSameOrigin())) redirect(`${PATH}?error=origin`);

  const assetId = Number(formData.get("assetId"));
  const result = await deleteVideoAsset(assetId);
  revalidatePath(PATH);
  redirect(result.ok ? `${PATH}?done=video-deleted` : `${PATH}?error=video-delete`);
}
