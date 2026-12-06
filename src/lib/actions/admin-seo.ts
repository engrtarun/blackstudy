"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { listDueLinkChecks, recordLinkCheck } from "@/db/seo-queries";
import { flushIndexNow, indexNowKey } from "@/lib/indexnow";
import { checkExternalLink, safeLinkHost } from "@/lib/link-audit";
import { assertSameOrigin, getAdminSession } from "@/lib/security";

/**
 * Admin-only IndexNow flush. The queue is filled by publish/update actions;
 * this is the manual retry path when a submission fails or the key was rotated.
 */
export async function flushIndexNowAction(): Promise<void> {
  if (!(await assertSameOrigin())) redirect("/admin/seo?error=origin");
  if (!(await getAdminSession())) redirect("/admin/login");
  if (!indexNowKey()) redirect("/admin/seo?error=key");

  const result = await flushIndexNow(1000);
  revalidatePath("/admin/seo");

  const params = new URLSearchParams({
    [result.ok ? "done" : "error"]: result.ok ? "sent" : "flush",
    count: String(result.sent),
    message: result.message.slice(0, 180),
  });
  redirect(`/admin/seo?${params.toString()}`);
}

/**
 * Check a small batch of due external links. Six links are enough to keep the
 * request short and stay well under the Workers subrequest limit (a link can
 * follow four redirects), while one host is never checked twice in a run.
 */
export async function checkResourceLinksAction(): Promise<void> {
  if (!(await assertSameOrigin())) redirect("/admin/seo?error=origin");
  if (!(await getAdminSession())) redirect("/admin/login");

  const due = await listDueLinkChecks(60);
  const seenHosts = new Set<string>();
  const selected: typeof due = [];
  let blocked = 0;

  for (const row of due) {
    const host = safeLinkHost(row.externalUrl);
    if (!host) {
      blocked += 1;
      continue;
    }
    if (seenHosts.has(host)) continue;
    seenHosts.add(host);
    selected.push(row);
    if (selected.length >= 6) break;
  }

  if (selected.length === 0) {
    redirect(
      `/admin/seo?${new URLSearchParams({
        done: "links",
        message:
          "No safe, due links to check. Fix any blocked URL (private host, port or credentials) in the resource editor.",
      }).toString()}`,
    );
  }

  const checkedAt = new Date().toISOString().slice(0, 10);
  const results = await Promise.all(
    selected.map(async (row) => ({
      row,
      outcome: await checkExternalLink(row.externalUrl),
    })),
  );

  let working = 0;
  let redirected = 0;
  let unavailable = 0;
  let inconclusive = 0;

  for (const { row, outcome } of results) {
    if (outcome.conclusive) {
      await recordLinkCheck(row.id, { status: outcome.status, checkedAt });
      if (outcome.status === "working") working += 1;
      else if (outcome.status === "redirected") redirected += 1;
      else unavailable += 1;
    } else {
      await recordLinkCheck(row.id, { checkedAt });
      inconclusive += 1;
    }
  }

  revalidatePath("/admin/seo");
  revalidatePath("/library");

  // Link status does not change sitemap membership; only verificationStatus
  // does. Revalidating /sitemap.xml here would suggest otherwise.
  const message = `${results.length} checked: ${working} working, ${redirected} redirected, ${unavailable} unavailable, ${inconclusive} inconclusive.${
    blocked > 0 ? ` ${blocked} skipped (unsafe URL).` : ""
  }`;
  redirect(
    `/admin/seo?${new URLSearchParams({
      done: "links",
      count: String(results.length),
      message,
    }).toString()}`,
  );
}
