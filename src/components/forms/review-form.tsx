"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { submitReview } from "@/lib/actions/reviews";
import { idleState } from "@/lib/validation";
import { FormMessage, FieldError, Honeypot } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { TurnstileField, useTurnstileResetKey } from "@/components/forms/turnstile-field";
import { AvatarCircle, type ThreadViewer } from "@/components/discussions/thread-tree";
import { AuthorBadge } from "@/components/ui/author-badge";

export function ReviewForm({
  resourceId,
  startedAt,
  siteKey,
  viewer = null,
  nextPath = "/reviews",
}: {
  resourceId?: string;
  startedAt: number;
  siteKey: string | null;
  viewer?: ThreadViewer;
  nextPath?: string;
}) {
  const [state, action, pending] = useActionState(submitReview, idleState);
  const turnstileResetKey = useTurnstileResetKey(state);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  if (!viewer) {
    const encodedNext = encodeURIComponent(nextPath);
    return (
      <div className="space-y-4 rounded-xl border border-line bg-forest/40 p-5">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-lime">
            Account required to review
          </p>
          <h3 className="mt-1 text-base font-medium text-paper">Sign in to post a review</h3>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Reading notes, PYQs, articles, and reviews stays open with zero login. Sign in or create a free ID to write a review or join discussions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/login?next=${encodedNext}`}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-lime px-4 text-sm font-medium text-ink transition-colors hover:bg-lime-soft"
          >
            Sign in
          </Link>
          <Link
            href={`/signup?next=${encodedNext}`}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-line bg-card px-4 text-sm font-medium text-paper transition-colors hover:border-lime/50 hover:text-lime"
          >
            Create free ID
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form ref={formRef} action={action} className="relative space-y-5" aria-busy={pending}>
      <Honeypot />
      <input type="hidden" name="startedAt" value={startedAt} />
      {resourceId ? <input type="hidden" name="resourceId" value={resourceId} /> : null}

      <FormMessage state={state} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-forest/45 px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <AvatarCircle name={viewer.name} avatarUrl={viewer.avatarUrl} avatarUrlSecondary={viewer.avatarUrlSecondary} size={32} />
          <div>
            <p className="inline-flex items-center gap-1.5 text-sm font-medium text-paper">
              <span>{viewer.name}</span>
              <AuthorBadge verified={viewer.verifiedBadge} yellow={viewer.yellowBadge} size="xs" />
            </p>
            <p className="text-xs text-muted">@{viewer.username}</p>
          </div>
        </div>
        {viewer.verifiedBadge ? (
          <span className="rounded-full border border-[#1D9BF0]/30 bg-[#1D9BF0]/10 px-2.5 py-0.5 font-mono text-[11px] text-[#7AC7FF]">
            Verified · Ranks at top
          </span>
        ) : viewer.yellowBadge ? (
          <span className="rounded-full border border-[#E7B84B]/35 bg-[#E7B84B]/10 px-2.5 py-0.5 font-mono text-[11px] text-[#E7B84B]">
            Verified · Ranks at top
          </span>
        ) : null}
      </div>

      <div>
        <label htmlFor="review-course" className="field-label mb-2 block">
          Course <span className="font-normal text-muted">(optional)</span>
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

      <fieldset>
        <legend className="field-label mb-2">Rating</legend>
        {/* Five equal 44px tap boxes: full width on a phone, no tiny targets. */}
        <div className="grid grid-cols-5 gap-2">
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
              <span className="flex h-11 items-center justify-center rounded-sm border border-line font-mono text-sm text-muted transition-colors peer-checked:border-lime peer-checked:bg-lime peer-checked:text-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-lime">
                {value}
              </span>
            </label>
          ))}
        </div>
        <FieldError errors={state.errors} name="rating" id="review-rating-error" />
      </fieldset>

      <div>
        <label htmlFor="review-body" className="field-label mb-2 block">
          What helped you? What did not?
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
        <p id="review-body-hint" className="mt-1.5 text-sm text-muted">
          Up to 600 characters. Goes live at once, checked after.
        </p>
        <FieldError errors={state.errors} name="body" id="review-body-error" />
      </div>

      <TurnstileField siteKey={siteKey} resetKey={turnstileResetKey} />

      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pendingLabel="Publishing…">Publish review</SubmitButton>
        <p className="text-sm text-muted">
          Posted as <span className="font-medium text-paper">@{viewer.username}</span>.{" "}
          {viewer.verifiedBadge || viewer.yellowBadge
            ? "Verified reviews float to the top."
            : "Reviews support replies and reporting."}
        </p>
      </div>
    </form>
  );
}
