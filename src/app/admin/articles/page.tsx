import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { listAdminArticles } from "@/db/article-queries";
import { moderateArticle } from "@/lib/actions/admin-articles";
import { getAdminSession } from "@/lib/security";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatIstDateTime, isFutureSlot } from "@/lib/article-schedule";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Moderate articles",
  robots: { index: false, follow: false },
};

export default async function AdminArticlesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const status =
    sp.status === "pending" ||
    sp.status === "published" ||
    sp.status === "scheduled" ||
    sp.status === "draft" ||
    sp.status === "rejected"
      ? sp.status
      : undefined;

  const items = await listAdminArticles(status);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label text-muted/60">Moderation</p>
          <h1 className="mt-2 font-serif text-3xl text-paper">Community articles</h1>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { label: "All", href: "/admin/articles", active: !status },
            { label: "Pending review", href: "/admin/articles?status=pending", active: status === "pending" },
            { label: "Scheduled", href: "/admin/articles?status=scheduled", active: status === "scheduled" },
            { label: "Published", href: "/admin/articles?status=published", active: status === "published" },
            { label: "Drafts", href: "/admin/articles?status=draft", active: status === "draft" },
            { label: "Rejected", href: "/admin/articles?status=rejected", active: status === "rejected" },
          ].map((tab) => (
            <Link
              key={tab.label}
              href={tab.href}
              className={`rounded-sm border px-3 py-1.5 text-xs ${
                tab.active
                  ? "border-lime/40 bg-card text-lime"
                  : "border-line text-muted hover:text-paper"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>
      </div>

      {sp.error === "cover-required" ? (
        <p className="rounded-md border border-line bg-forest/60 px-4 py-3 text-sm text-paper">
          That article has no cover image. Ask the author to add one before approving it.
        </p>
      ) : null}

      {items.length > 0 ? (
        <ul className="border-b border-line">
          {items.map((article) => (
            <li
              key={article.id}
              className="flex flex-col gap-4 border-t border-line py-5 lg:flex-row lg:items-start lg:justify-between"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    tone={
                      article.status === "published" || article.status === "scheduled"
                        ? "lime"
                        : article.status === "rejected"
                          ? "warning"
                          : "neutral"
                    }
                  >
                    {article.status}
                  </Badge>
                  {article.subject ? <Badge>{article.subject.code}</Badge> : null}
                  <Link
                    href={`/u/${article.author.username}`}
                    target="_blank"
                    className="label text-muted hover:text-lime"
                  >
                    @{article.author.username}
                  </Link>
                  <span className="label text-muted">· {formatDate(article.createdAt)}</span>
                </div>
                <p className="font-serif text-xl text-paper">
                  <Link href={`/articles/${article.slug}`} className="hover:text-lime">
                    {article.title}
                  </Link>
                </p>
                <p className="line-clamp-2 text-sm text-muted">{article.summary}</p>
                {article.scheduledFor &&
                (article.status === "scheduled" || article.status === "pending") ? (
                  <p className="label text-lime">
                    Requested slot: {formatIstDateTime(article.scheduledFor)}
                  </p>
                ) : null}
                {article.rejectionReason ? (
                  <p className="text-xs text-[#e0a093]">Reason: {article.rejectionReason}</p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {article.status === "scheduled" ? (
                  <form action={moderateArticle}>
                    <input type="hidden" name="id" value={article.id} />
                    <input type="hidden" name="decision" value="publish_now" />
                    <Button type="submit" size="sm" variant="primary">
                      Publish now
                    </Button>
                  </form>
                ) : article.status !== "published" ? (
                  <form action={moderateArticle}>
                    <input type="hidden" name="id" value={article.id} />
                    <input type="hidden" name="decision" value="publish" />
                    <Button type="submit" size="sm" variant="primary">
                      {article.status === "pending" && isFutureSlot(article.scheduledFor)
                        ? "Approve & keep slot"
                        : "Approve & publish"}
                    </Button>
                  </form>
                ) : (
                  <form action={moderateArticle}>
                    <input type="hidden" name="id" value={article.id} />
                    <input type="hidden" name="decision" value="unpublish" />
                    <Button type="submit" size="sm" variant="outline">
                      Unpublish
                    </Button>
                  </form>
                )}

                {article.status !== "rejected" ? (
                  <form action={moderateArticle} className="flex items-center gap-1.5">
                    <input type="hidden" name="id" value={article.id} />
                    <input type="hidden" name="decision" value="reject" />
                    <input
                      type="text"
                      name="rejectionReason"
                      maxLength={200}
                      placeholder="Rejection reason…"
                      className="h-8 w-44 rounded-sm border border-line bg-forest px-2.5 text-xs text-paper outline-none focus:border-lime"
                    />
                    <Button type="submit" size="sm" variant="outline">
                      Reject
                    </Button>
                  </form>
                ) : null}

                <form action={moderateArticle}>
                  <input type="hidden" name="id" value={article.id} />
                  <input type="hidden" name="decision" value="delete" />
                  <Button type="submit" size="sm" variant="danger">
                    Delete
                  </Button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-line py-8 text-sm text-muted">
          No community articles in this view yet.
        </p>
      )}
    </div>
  );
}
