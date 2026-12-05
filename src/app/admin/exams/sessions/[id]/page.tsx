import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AlertTriangle, Trash2 } from "lucide-react";
import { getExamSession } from "@/db/site-queries";
import { getAdminSession } from "@/lib/security";
import { deleteSession } from "@/lib/actions/admin-exams";
import { Button } from "@/components/ui/button";
import { SessionForm } from "../../form-fields";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Edit exam session",
  robots: { index: false, follow: false },
};

export default async function EditSessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");
  const { id } = await params;
  const session = await getExamSession(id);
  if (!session) notFound();

  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <p className="label text-muted/60">
          <Link href="/admin/exams" className="hover:text-lime">
            Exam schedule
          </Link>{" "}
          · Edit
        </p>
        <h1 className="mt-2 font-serif text-3xl text-paper">{session.label}</h1>
      </div>
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {error === "origin"
            ? "That request could not be verified. Reload and try again."
            : "Some fields were not valid. Check the form and try again."}
        </div>
      ) : null}
      <div className="rounded-lg border border-line bg-forest/40 p-5">
        <SessionForm session={session} />
      </div>

      <div className="rounded-lg border border-[#5c3029] bg-[#2a1714] p-5">
        <h2 className="font-serif text-xl text-paper">Delete this session</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#f0c5ba]">
          Deleting removes the session and every paper in it. The site falls back to the built-in
          schedule if no sessions remain.
        </p>
        <form action={deleteSession} className="mt-4">
          <input type="hidden" name="id" value={session.id} />
          <Button type="submit" variant="danger" size="sm">
            <Trash2 className="size-3" aria-hidden />
            Delete session
          </Button>
        </form>
      </div>
    </div>
  );
}
