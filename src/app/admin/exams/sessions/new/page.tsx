import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getAdminSession } from "@/lib/security";
import { SessionForm } from "../../form-fields";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New exam session",
  robots: { index: false, follow: false },
};

export default async function NewSessionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <p className="label text-muted/60">Schedule</p>
        <h1 className="mt-2 font-serif text-3xl text-paper">New session</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          One session is one exam period, for example one semester&apos;s end-semester exams. Add its
          papers after the session exists.
        </p>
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
        <SessionForm />
      </div>
    </div>
  );
}
