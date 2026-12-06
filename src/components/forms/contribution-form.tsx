"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { submitContribution } from "@/lib/actions/contributions";
import { idleState } from "@/lib/validation";
import { FormMessage, FieldError, Honeypot } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { TurnstileField, useTurnstileResetKey } from "@/components/forms/turnstile-field";

type SubjectOption = {
  id: string;
  name: string;
  code: string;
  semester: number;
  programme: string;
};

export function ContributionForm({
  subjects,
  startedAt,
  siteKey,
}: {
  subjects: SubjectOption[];
  startedAt: number;
  siteKey: string | null;
}) {
  const [state, action, pending] = useActionState(submitContribution, idleState);
  const turnstileResetKey = useTurnstileResetKey(state);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  return (
    <form ref={formRef} action={action} className="relative space-y-5" aria-busy={pending}>
      <Honeypot />
      <input type="hidden" name="startedAt" value={startedAt} />

      <FormMessage state={state} />

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contribution-kind" className="field-label mb-2 block">
            What are you sending?
          </label>
          <select id="contribution-kind" name="kind" required className="field" defaultValue="note">
            <option value="note">Notes</option>
            <option value="paper">Question paper</option>
            <option value="video">Video or playlist</option>
            <option value="resource">Book or reference</option>
          </select>
          <FieldError errors={state.errors} name="kind" id="contribution-kind-error" />
        </div>
        <div>
          <label htmlFor="contribution-subject" className="field-label mb-2 block">
            Subject
          </label>
          <select
            id="contribution-subject"
            name="subjectId"
            required
            className="field"
            defaultValue=""
            aria-invalid={Boolean(state.errors?.subjectId) || undefined}
          >
            <option value="" disabled>
              Choose a subject
            </option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                Sem {subject.semester} · {subject.code} · {subject.name}
              </option>
            ))}
          </select>
          <FieldError errors={state.errors} name="subjectId" id="contribution-subject-error" />
        </div>
      </div>

      <div>
        <label htmlFor="contribution-title" className="field-label mb-2 block">
          What is it called?
        </label>
        <input
          id="contribution-title"
          name="title"
          type="text"
          required
          minLength={4}
          maxLength={120}
          placeholder="DBMS unit 3 notes with solved BCNF questions"
          className="field"
          aria-invalid={Boolean(state.errors?.title) || undefined}
          aria-describedby={state.errors?.title ? "contribution-title-error" : undefined}
        />
        <FieldError errors={state.errors} name="title" id="contribution-title-error" />
      </div>

      <div>
        <label htmlFor="contribution-url" className="field-label mb-2 block">
          Link to the material
        </label>
        <input
          id="contribution-url"
          name="url"
          type="url"
          inputMode="url"
          required
          maxLength={2000}
          placeholder="https://example.edu/notes/dbms-unit-3.pdf"
          className="field"
          aria-invalid={Boolean(state.errors?.url) || undefined}
          aria-describedby="contribution-url-hint"
        />
        <p id="contribution-url-hint" className="mt-1.5 text-sm text-muted">
          A direct https link. No short links, affiliate links or uploads.
        </p>
        <FieldError errors={state.errors} name="url" id="contribution-url-error" />
      </div>

      <div>
        <label htmlFor="contribution-description" className="field-label mb-2 block">
          Why did it help?
        </label>
        <textarea
          id="contribution-description"
          name="description"
          required
          minLength={20}
          maxLength={600}
          rows={4}
          placeholder="Covers normalisation with solved examples, and the last section has the 2024 paper questions with answers."
          className="field resize-y"
          aria-invalid={Boolean(state.errors?.description) || undefined}
          aria-describedby={
            state.errors?.description ? "contribution-description-error" : "contribution-description-hint"
          }
        />
        <p id="contribution-description-hint" className="mt-1.5 text-sm text-muted">
          Say what it covers, who made it, and why it is better than the textbook for this unit.
        </p>
        <FieldError errors={state.errors} name="description" id="contribution-description-error" />
      </div>

      <div className="max-w-sm">
        <label htmlFor="contribution-name" className="field-label mb-2 block">
          Name to credit
        </label>
        <input
          id="contribution-name"
          name="contributorName"
          type="text"
          required
          minLength={2}
          maxLength={40}
          autoComplete="name"
          placeholder="Your name, or a nickname"
          className="field"
          aria-invalid={Boolean(state.errors?.contributorName) || undefined}
        />
        <FieldError errors={state.errors} name="contributorName" id="contribution-name-error" />
      </div>

      <TurnstileField siteKey={siteKey} resetKey={turnstileResetKey} />

      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Sending…">Send for review</SubmitButton>
        <p className="text-sm text-muted">
          Your suggestion stays private until it is approved. No account is made.
        </p>
      </div>
    </form>
  );
}
