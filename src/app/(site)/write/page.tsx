import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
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

  const needsFirstApproval =
    user.role !== "trusted" &&
    !user.verifiedBadge &&
    dashboardData.counts.published === 0 &&
    editable?.status !== "published" &&
    editable?.status !== "scheduled";

  return (
    <div className="min-h-[calc(100dvh-4rem)] pb-14">
      <ArticleEditor
        subjects={subjects}
        existingSeries={existingSeries}
        collaboratorCandidates={collaboratorCandidates}
        // eslint-disable-next-line react-hooks/purity
        startedAt={Date.now()}
        siteKey={siteKey}
        initial={editable}
        needsFirstApproval={needsFirstApproval}
        authorUsername={user.username}
      />
    </div>
  );
}
