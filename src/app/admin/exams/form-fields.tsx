import type { ExamPaperRow, ExamSessionRow } from "@/db/schema";
import { createPaper, createSession, updatePaper, updateSession } from "@/lib/actions/admin-exams";
import { Button } from "@/components/ui/button";

/** Shared label + input wrapper so the session and paper forms match. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label mb-2 block text-muted">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1.5 text-xs text-muted/60">{hint}</p> : null}
    </div>
  );
}

export function FormActions({ submitLabel }: { submitLabel: string }) {
  return (
    <div className="flex flex-wrap gap-3 border-t border-line pt-5">
      <Button type="submit">{submitLabel}</Button>
      <a
        href="/admin/exams"
        className="inline-flex items-center justify-center rounded-sm border border-line px-4 text-sm text-muted transition-colors hover:border-paper/40 hover:text-paper"
      >
        Cancel
      </a>
    </div>
  );
}

export function SessionForm({ session }: { session?: ExamSessionRow }) {
  return (
    <form action={session ? updateSession : createSession} className="space-y-5">
      {session ? <input type="hidden" name="id" value={session.id} /> : null}
      <Field label="Label" htmlFor="session-label" hint="Shown in the banner and on /exams.">
        <input
          id="session-label"
          name="label"
          required
          maxLength={120}
          defaultValue={session?.label ?? ""}
          className="field"
          placeholder="BCA Semester 3, December 2026"
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Programme" htmlFor="session-programme">
          <input
            id="session-programme"
            name="programme"
            required
            maxLength={60}
            defaultValue={session?.programme ?? "BCA"}
            className="field"
          />
        </Field>
        <Field label="Semester" htmlFor="session-semester">
          <input
            id="session-semester"
            name="semester"
            type="number"
            min={1}
            max={24}
            required
            defaultValue={session?.semester ?? 3}
            className="field"
          />
        </Field>
      </div>
      <Field
        label="Time zone"
        htmlFor="session-timezone"
        hint="IANA name used for the countdown and the calendar file."
      >
        <input
          id="session-timezone"
          name="timeZone"
          required
          maxLength={60}
          defaultValue={session?.timeZone ?? "Asia/Kolkata"}
          className="field"
        />
      </Field>
      <FormActions submitLabel={session ? "Save session" : "Add session"} />
    </form>
  );
}

export function PaperForm({
  paper,
  sessionId,
  subjects,
}: {
  paper?: ExamPaperRow;
  sessionId: string;
  subjects: { id: string; slug: string; name: string }[];
}) {
  const value = paper?.subjectSlug ?? "";
  return (
    <form action={paper ? updatePaper : createPaper} className="space-y-5">
      {paper ? <input type="hidden" name="id" value={paper.id} /> : null}
      <input type="hidden" name="sessionId" value={paper?.sessionId ?? sessionId} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Paper code" htmlFor="paper-code">
          <input
            id="paper-code"
            name="code"
            required
            maxLength={30}
            defaultValue={paper?.code ?? ""}
            className="field"
            placeholder="0322301"
          />
        </Field>
        <Field label="Date" htmlFor="paper-date" hint="YYYY-MM-DD">
          <input
            id="paper-date"
            name="date"
            type="date"
            required
            defaultValue={paper?.date ?? ""}
            className="field"
          />
        </Field>
      </div>
      <Field label="Subject name" htmlFor="paper-subject">
        <input
          id="paper-subject"
          name="subject"
          required
          maxLength={120}
          defaultValue={paper?.subject ?? ""}
          className="field"
          placeholder="Database Management Systems"
        />
      </Field>
      <Field
        label="Catalog subject"
        htmlFor="paper-slug"
        hint="Leave empty if this subject is not in the library catalog."
      >
        <select
          id="paper-slug"
          name="subjectSlug"
          defaultValue={value}
          className="field"
        >
          <option value="">None</option>
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.slug}>
              {subject.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Start (24h)" htmlFor="paper-start">
          <input
            id="paper-start"
            name="start"
            type="time"
            required
            defaultValue={paper?.start ?? "09:30"}
            className="field"
          />
        </Field>
        <Field label="End (24h)" htmlFor="paper-end">
          <input
            id="paper-end"
            name="end"
            type="time"
            required
            defaultValue={paper?.end ?? "12:30"}
            className="field"
          />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Marks" htmlFor="paper-marks">
          <input
            id="paper-marks"
            name="marks"
            type="number"
            min={0}
            max={10000}
            required
            defaultValue={paper?.marks ?? 70}
            className="field"
          />
        </Field>
        <Field label="Minutes" htmlFor="paper-duration">
          <input
            id="paper-duration"
            name="durationMinutes"
            type="number"
            min={0}
            max={1440}
            required
            defaultValue={paper?.durationMinutes ?? 180}
            className="field"
          />
        </Field>
        <Field label="Order" htmlFor="paper-order" hint="Sort position in the list.">
          <input
            id="paper-order"
            name="sortOrder"
            type="number"
            min={0}
            max={999}
            required
            defaultValue={paper?.sortOrder ?? 0}
            className="field"
          />
        </Field>
      </div>
      <FormActions submitLabel={paper ? "Save paper" : "Add paper"} />
    </form>
  );
}
