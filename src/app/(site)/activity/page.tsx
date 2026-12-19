import type { Metadata } from "next";
import Link from "next/link";
import { ActivityHub } from "@/components/activity/activity-hub";
import { getUserActivityData } from "@/db/activity-queries";
import { getCurrentUser } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Your activity",
  description: "Review your saved items, comments, reposts, reviews, and drafts in one place.",
  path: "/activity",
});

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, sp] = await Promise.all([getCurrentUser(), searchParams]);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="rounded-2xl border border-line bg-forest/40 p-8">
          <h1 className="font-serif text-2xl text-paper">Your activity</h1>
          <p className="mt-2 text-sm text-muted">
            Sign in to view your comments, reposts, reviews, drafts, and saved study shelf.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/login?next=/activity"
              className="inline-flex h-10 items-center rounded-lg bg-lime px-5 text-sm font-bold text-ink hover:bg-lime/90"
            >
              Sign in
            </Link>
            <Link
              href="/signup?next=/activity"
              className="inline-flex h-10 items-center rounded-lg border border-line px-5 text-sm font-semibold text-paper hover:bg-card"
            >
              Create account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const data = await getUserActivityData(user.id);
  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center text-sm text-muted">
        Could not load account activity.
      </div>
    );
  }

  const rawCategory = typeof sp.section === "string" ? sp.section : "interactions";
  const initialCategory =
    rawCategory === "content" || rawCategory === "history" ? rawCategory : "interactions";

  const rawTab = typeof sp.tab === "string" ? sp.tab : "saved";
  const initialTab =
    rawTab === "comments" || rawTab === "reposts" || rawTab === "reviews" ? rawTab : "saved";

  return (
    <ActivityHub
      data={data}
      initialCategory={initialCategory}
      initialTab={initialTab}
    />
  );
}
