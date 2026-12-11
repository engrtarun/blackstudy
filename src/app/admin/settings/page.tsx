import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSiteSettings, listSubjectSlugOptions } from "@/db/site-queries";
import { getAdminSession } from "@/lib/security";
import { saveSiteSettings } from "@/lib/actions/admin-settings";
import { siteUserStats } from "@/lib/site-users";
import { Button } from "@/components/ui/button";
import { AdminNotice, AdminPageHeader } from "@/components/admin/admin-ui";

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
      <AdminPageHeader
        eyebrow="Homepage"
        title="Site settings"
        description="The homepage counter and subject cards. Exam banner text comes from the exam session label."
        actions={
          <Link href="/admin/exams" className="text-xs text-muted hover:text-lime">
            Exam schedule →
          </Link>
        }
      />

      {done ? <AdminNotice tone="success">Settings saved.</AdminNotice> : null}
      {error ? (
        <AdminNotice tone="danger">
          {errorMessages[error] ?? "That action could not be completed. Reload and try again."}
        </AdminNotice>
      ) : null}

      <form action={saveSiteSettings} className="space-y-6 border-y border-line py-6">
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
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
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
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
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
        <p className="text-xs leading-relaxed text-muted">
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
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            Comma-separated slugs, in display order. Leave empty to show the exam-session subjects
            instead (this is the default).
          </p>
          <p className="mt-2 break-all font-mono text-[0.6875rem] leading-relaxed text-muted">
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
