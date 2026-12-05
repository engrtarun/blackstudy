import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { listExamSessions, listSubjectSlugOptions } from "@/db/site-queries";
import { getAdminSession } from "@/lib/security";
import { PaperForm } from "../../form-fields";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New exam paper",
  robots: { index: false, follow: false },
};

export default async function NewPaperPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;
  const wanted = typeof sp.session === "string" ? sp.session : null;

  const [sessions, subjects] = await Promise.all([listExamSessions(), listSubjectSlugOptions()]);
  if (sessions.length === 0) notFound();
  const session = sessions.find((item) => item.id === wanted) ?? sessions[0];

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <p className="label text-muted/60">
          <Link href="/admin/exams" className="hover:text-lime">
            Exam schedule
          </Link>{" "}
          · New paper
        </p>
        <h1 className="mt-2 font-serif text-3xl text-paper">New paper</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Added to: {session.label}
        </p>
      </div>
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error === "origin"
            ? "That request could not be verified. Reload and try again."
            : error === "subject"
              ? "That catalog subject does not exist. Pick one from the list."
              : error === "session"
                ? "Choose an existing session for this paper."
                : "Some fields were not valid. Check the form and try again."}
        </div>
      ) : null}
      <div className="rounded-lg border border-line bg-forest/40 p-5">
        <PaperForm sessionId={session.id} subjects={subjects} />
      </div>
    </div>
  );
}
