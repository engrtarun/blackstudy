import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { getSiteSettings, listSubjectSlugOptions } from "@/db/site-queries";
import { getAdminSession } from "@/lib/security";
import { saveSiteSettings } from "@/lib/actions/admin-settings";
import { siteUserStats } from "@/lib/site-users";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Site settings",
  robots: { index: false, follow: false },
};

const errorMessages: Record<string, string> = {
  origin: "That request could not be verified. Reload and try again.",
  invalid: "Some fields were not valid. Check the form and try again.",
  slug:
    "Subject cards must be slugs from the list below: lowercase letters, numbers and dashes, separated by commas.",
};

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const done = typeof sp.done === "string" ? sp.done : null;
  const error = typeof sp.error === "string" ? sp.error : null;

  const [settings, subjects] = await Promise.all([getSiteSettings(), listSubjectSlugOptions()]);
  // Server-rendered preview: the helper reads the clock once for this render.
  const counterPreview = siteUserStats(
    undefined,
    settings.counterTarget,
    settings.counterStart,
    settings.counterEnd,
    settings.counterBase,
    settings.counterBaseAt,
  );

  return (
    <div className="space-y-8">
      <div>
        <p className="label text-muted/60">Homepage</p>
        <h1 className="mt-2 font-serif text-3xl text-paper md:text-4xl">Site settings</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
          The homepage numbers and subject cards. The exam banner text comes from the exam
          session label — edit it under{" "}
          <Link href="/admin/exams" className="text-lime hover:text-paper">
            Exam schedule
          </Link>
          .
        </p>
      </div>

      {done ? (
        <div className="flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          Settings saved.
        </div>
      ) : null}
      {error ? (
        <div className="flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {errorMessages[error] ?? "That action could not be completed. Reload and try again."}
        </div>
      ) : null}

      <form action={saveSiteSettings} className="space-y-6 rounded-lg border border-line bg-forest/40 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="counter-base" className="label mb-2 block text-muted">
              Users so far
            </label>
            <input
              id="counter-base"
              name="counterBase"
              type="number"
              min={0}
              max={1000000}
              required
              defaultValue={settings.counterBase}
              className="field"
            />
            <p className="mt-1.5 text-xs leading-relaxed text-muted/60">
              The real count today. The counter starts here and grows to the target. Update it
              after a spike or a quiet month.
            </p>
          </div>
          <div>
            <label htmlFor="counter-target" className="label mb-2 block text-muted">
              Counter target
            </label>
            <input
              id="counter-target"
              name="counterTarget"
              type="number"
              min={0}
              max={1000000}
              required
              defaultValue={settings.counterTarget}
              className="field"
            />
            <p className="mt-1.5 text-xs leading-relaxed text-muted/60">
              The number the counter reaches on the target date, then stops.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="counter-start" className="label mb-2 block text-muted">
              Count from
            </label>
            <input
              id="counter-start"
              name="counterStart"
              type="date"
              required
              defaultValue={settings.counterStart}
              className="field"
            />
          </div>
          <div>
            <label htmlFor="counter-end" className="label mb-2 block text-muted">
              Target date
            </label>
            <input
              id="counter-end"
              name="counterEnd"
              type="date"
              required
              defaultValue={settings.counterEnd}
              className="field"
            />
          </div>
        </div>
        <p className="text-xs leading-relaxed text-muted/60">
          The number follows the exact clock. Saved campaign right now:{" "}
          <span className="font-mono text-paper">
            {counterPreview.value} / {settings.counterTarget}
          </span>
          . When you save a new &quot;Users so far&quot;, the line restarts from this moment, and
          an open homepage catches up on its next replay.
        </p>

        <div>
          <label htmlFor="subject-cards" className="label mb-2 block text-muted">
            Subject cards
          </label>
          <input
            id="subject-cards"
            name="subjectCards"
            type="text"
            maxLength={2000}
            defaultValue={settings.subjectCards.join(", ")}
            className="field"
            placeholder="dbms, python-programming, software-engineering"
          />
          <p className="mt-1.5 text-xs leading-relaxed text-muted/60">
            Comma-separated slugs, in display order. Leave empty to show the exam-session subjects
            instead (this is the default).
          </p>
          <p className="mt-2 break-all font-mono text-[0.6875rem] leading-relaxed text-muted/50">
            Available: {subjects.map((subject) => subject.slug).join(", ")}
          </p>
        </div>

        <div className="border-t border-line pt-5">
          <Button type="submit">Save settings</Button>
        </div>
      </form>
    </div>
  );
}
