import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, MessageSquareWarning } from "lucide-react";
import { ReportForm } from "@/components/report/report-form";
import { getCurrentUser } from "@/lib/auth";
import { pageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Report a problem",
  description: "Let the BlackStudy team know about bugs, broken links, content issues, or ideas.",
  path: "/report",
});

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, sp] = await Promise.all([getCurrentUser(), searchParams]);
  const fromPath = typeof sp.from === "string" ? sp.from : "";

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:py-14">
      <Link
        href="/feed"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-paper"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        Back to Feed
      </Link>

      <div className="mt-5 mb-6 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-forest/70 text-lime">
          <MessageSquareWarning className="size-5" aria-hidden />
        </span>
        <div>
          <h1 className="font-serif text-3xl tracking-[-0.02em] text-paper">
            Report a problem
          </h1>
          <p className="mt-1 text-sm text-muted">
            Something broken or confusing? Share a quick note — no spam, reviewed by the team.
          </p>
        </div>
      </div>

      <ReportForm defaultEmail={user?.email ?? undefined} defaultPageUrl={fromPath} />
    </div>
  );
}
