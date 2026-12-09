"use client";

import { useActionState } from "react";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { confirmPasswordReset, requestPasswordReset } from "@/lib/actions/password-reset";
import { idleState } from "@/lib/validation";
import { FieldError, FormMessage, Honeypot } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { TurnstileField, useTurnstileResetKey } from "@/components/forms/turnstile-field";

function SuccessNote({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="rounded-md border border-[#3f5a2a] bg-[#1a2415] px-3 py-2 text-sm text-[#d7e8c4]"
    >
      {children}
    </p>
  );
}

export function ForgotPasswordForm({
  startedAt,
  siteKey,
  nextPath,
}: {
  startedAt: number;
  siteKey: string | null;
  nextPath: string;
}) {
  const [state, action, pending] = useActionState(requestPasswordReset, idleState);
  const turnstileResetKey = useTurnstileResetKey(state);

  if (state.status === "otp" && state.challengeId) {
    return (
      <div className="space-y-5">
        <SuccessNote>{state.message}</SuccessNote>
        <ResetPasswordForm challengeId={state.challengeId} nextPath={nextPath} />
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" aria-busy={pending}>
      <Honeypot />
      <input type="hidden" name="startedAt" value={startedAt} />
      <input type="hidden" name="next" value={nextPath} />

      <div>
        <label htmlFor="reset-email" className="field-label mb-2 block">
          Account Gmail
        </label>
        <input
          id="reset-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          maxLength={120}
          placeholder="you@gmail.com"
          className="field"
        />
        <FieldError errors={state.errors} name="email" id="reset-email-error" />
      </div>

      <TurnstileField siteKey={siteKey} resetKey={turnstileResetKey} />
      <FormMessage state={state} />

      <SubmitButton pendingLabel="Sending code…">
        <KeyRound className="size-4" aria-hidden />
        Send reset code
      </SubmitButton>

      <p className="text-xs text-muted">
        Remembered it?{" "}
        <Link href="/login" className="text-lime hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({
  challengeId,
  nextPath = "/articles",
}: {
  challengeId: string;
  nextPath?: string;
}) {
  const [state, action, pending] = useActionState(confirmPasswordReset, idleState);

  return (
    <form action={action} className="space-y-4" aria-busy={pending}>
      <input type="hidden" name="challengeId" value={challengeId} />
      <input type="hidden" name="next" value={nextPath} />

      <div>
        <label htmlFor="reset-code" className="field-label mb-2 block">
          6-digit code
        </label>
        <input
          id="reset-code"
          name="code"
          type="text"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          placeholder="123456"
          className="field tracking-[0.4em]"
        />
        <FieldError errors={state.errors} name="code" id="reset-code-error" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="reset-password" className="field-label mb-2 block">
            New password
          </label>
          <input
            id="reset-password"
            name="password"
            type="password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            className="field"
          />
          <FieldError errors={state.errors} name="password" id="reset-password-error" />
        </div>
        <div>
          <label htmlFor="reset-confirm" className="field-label mb-2 block">
            Confirm new password
          </label>
          <input
            id="reset-confirm"
            name="confirmPassword"
            type="password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            className="field"
          />
          <FieldError errors={state.errors} name="confirmPassword" id="reset-confirm-error" />
        </div>
      </div>

      <FormMessage state={state} />

      <SubmitButton pendingLabel="Updating password…">Set new password</SubmitButton>

      <p className="text-xs text-muted">
        Code expired?{" "}
        <Link href="/forgot-password" className="text-lime hover:underline">
          Request a new one
        </Link>
      </p>
    </form>
  );
}
