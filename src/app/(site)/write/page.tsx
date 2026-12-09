import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  getCollaboratorCandidateUsers,
  getEditableArticleById,
  getUserDashboardArticles,
  getUserSeriesOptions,
} from "@/db/article-queries";
import { getSubjectsForSelect } from "@/db/queries";
import { getCurrentUser } from "@/lib/auth";
import { getTurnstileSiteKey } from "@/lib/security";
import { ArticleEditor } from "@/components/forms/article-editor";
import { Eyebrow } from "@/components/ui/section";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Write an article",
  robots: { index: false, follow: false },
};

export default async function WriteArticlePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/write");
  if (!user.hasPassword) redirect("/start?next=/write");

  const sp = await searchParams;
  const editId = typeof sp.edit === "string" ? sp.edit.trim() : undefined;

  const [subjects, siteKey, editable, dashboardData, existingSeries, collaboratorCandidates] =
    await Promise.all([
      getSubjectsForSelect(),
      getTurnstileSiteKey(),
      editId ? getEditableArticleById(editId, user.id) : Promise.resolve(null),
      getUserDashboardArticles(user.id),
      getUserSeriesOptions(user.id),
      getCollaboratorCandidateUsers(user.id),
    ]);

  if (editId && !editable) notFound();

  // Mirrors `canPublishDirectly` in saveArticle: trusted role, Verified badge,
  // or an already-live article all skip moderation — the button copy must not
  // promise an approval that will never happen.
  const needsFirstApproval =
    user.role !== "trusted" &&
    !user.verifiedBadge &&
    dashboardData.counts.published === 0 &&
    editable?.status !== "published" &&
    editable?.status !== "scheduled";

  return (
    <>
      <section className="border-b border-line px-5 py-8 md:px-10 md:py-12">
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href={`/u/${user.username}`}
              className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-paper"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              Back to profile
            </Link>
            <Link href={`/u/${user.username}`} className="label text-lime hover:underline">
              /u/{user.username}
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow>{editable ? "Edit article" : "New article"}</Eyebrow>
              <h1 className="mt-3 font-serif text-3xl leading-[1.08] tracking-[-0.02em] text-paper md:text-5xl">
                {editable ? "Update your article" : "Write an article"}
              </h1>
            </div>
            <p className="label text-muted">
              Writing as <span className="text-paper">@{user.username}</span>
            </p>
          </div>
        </div>
      </section>

      <section className="px-5 py-8 md:px-10 md:py-12">
        <div className="mx-auto max-w-4xl">
          <ArticleEditor
            subjects={subjects}
            existingSeries={existingSeries}
            collaboratorCandidates={collaboratorCandidates}
            // eslint-disable-next-line react-hooks/purity
            startedAt={Date.now()}
            siteKey={siteKey}
            initial={editable}
            needsFirstApproval={needsFirstApproval}
          />
        </div>
      </section>
    </>
  );
}
