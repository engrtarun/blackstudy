import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Legacy `/dashboard` route now redirects straight to the creator's own
 * Instagram-style public profile where all profile & article CRUD lives.
 */
export default async function DashboardRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");
  if (!user.hasPassword) redirect("/start?next=/dashboard");

  const sp = await searchParams;
  const rawTab = typeof sp.tab === "string" ? sp.tab : "";
  const deleted = sp.deleted === "1";

  const params = new URLSearchParams();
  if (rawTab === "profile") {
    params.set("edit", "profile");
  } else if (rawTab === "account") {
    params.set("edit", "account");
  } else if (rawTab === "notifications" || rawTab === "alerts") {
    params.set("tab", "alerts");
  } else if (
    rawTab === "articles" ||
    rawTab === "drafts" ||
    rawTab === "pending" ||
    rawTab === "published" ||
    rawTab === "archive" ||
    rawTab === "diary" ||
    deleted
  ) {
    params.set("tab", "articles");
  }
  if (deleted) {
    params.set("deleted", "1");
  }

  const qs = params.toString();
  redirect(qs ? `/u/${user.username}?${qs}` : `/u/${user.username}`);
}
