"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { submitReview } from "@/lib/actions/reviews";
import { idleState } from "@/lib/validation";
import { FormMessage, FieldError, Honeypot } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { TurnstileField } from "@/components/forms/turnstile-field";

export function ReviewForm({
  resourceId,
  startedAt,
  siteKey,
}: {
  resourceId?: string;
  startedAt: number;
  siteKey: string | null;
}) {
  const [state, action, pending] = useActionState(submitReview, idleState);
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
      {resourceId ? <input type="hidden" name="resourceId" value={resourceId} /> : null}

      <FormMessage state={state} />

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="review-name" className="label mb-2 block text-muted">
            Your name
          </label>
          <input
            id="review-name"
            name="name"
            type="text"
            required
            minLength={2}
            maxLength={40}
            autoComplete="name"
            placeholder="Aditi Sharma"
            className="field"
            aria-invalid={Boolean(state.errors?.name) || undefined}
            aria-describedby={state.errors?.name ? "review-name-error" : undefined}
          />
          <FieldError errors={state.errors} name="name" id="review-name-error" />
        </div>
        <div>
          <label htmlFor="review-course" className="label mb-2 block text-muted">
            Course <span className="normal-case tracking-normal text-muted/60">(optional)</span>
          </label>
          <input
            id="review-course"
            name="course"
            type="text"
            maxLength={60}
            placeholder="BCA, 3rd semester"
            className="field"
          />
        </div>
      </div>

      <fieldset>
        <legend className="label mb-2 text-muted">Rating</legend>
        <div className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className="cursor-pointer">
              <input
                type="radio"
                name="rating"
                value={value}
                defaultChecked={value === 5}
                className="peer sr-only"
                aria-label={`${value} out of 5`}
              />
              <span className="flex size-9 items-center justify-center rounded-sm border border-line font-mono text-sm text-muted transition-colors peer-checked:border-lime peer-checked:bg-lime peer-checked:text-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-lime">
                {value}
              </span>
            </label>
          ))}
        </div>
        <FieldError errors={state.errors} name="rating" id="review-rating-error" />
      </fieldset>

      <div>
        <label htmlFor="review-body" className="label mb-2 block text-muted">
          What should another student know?
        </label>
        <textarea
          id="review-body"
          name="body"
          required
          minLength={10}
          maxLength={600}
          rows={4}
          placeholder="The BCNF examples match what our teacher asks for. Read unit 3 before the internal."
          className="field resize-y"
          aria-invalid={Boolean(state.errors?.body) || undefined}
          aria-describedby={state.errors?.body ? "review-body-error" : "review-body-hint"}
        />
        <p id="review-body-hint" className="mt-1.5 text-xs text-muted/60">
          Up to 600 characters. Published immediately, moderated afterwards.
        </p>
        <FieldError errors={state.errors} name="body" id="review-body-error" />
      </div>

      <TurnstileField siteKey={siteKey} />

      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Publishing…">Publish review</SubmitButton>
        <p className="text-xs text-muted/60">
          No account needed. We store a salted hash of your IP for rate limiting, never the IP.
        </p>
      </div>
    </form>
  );
}
