"use client";

import { useActionState } from "react";
import Link from "next/link";
import { MailCheck, ShieldQuestion } from "lucide-react";
import { idleState } from "@/lib/validation";
import { FieldError, FormMessage, Honeypot } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { TurnstileField, useTurnstileResetKey } from "@/components/forms/turnstile-field";
import {
  requestDiaryPinRecovery,
  verifyDiaryPinRecovery,
} from "@/lib/actions/diary-lock";

export function DiaryRecoveryForm({
  startedAt,
  siteKey,
}: {
  startedAt: number;
  siteKey: string | null;
}) {
  const [state, action] = useActionState(requestDiaryPinRecovery, idleState);
  const turnstileResetKey = useTurnstileResetKey(state);

  if (state.status === "otp" && state.challengeId) {
    return (
      <div className="space-y-5">
        <p
          role="status"
          className="flex gap-3 rounded-md border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper"
        >
          <MailCheck className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
          <span>{state.message}</span>
        </p>
        <VerifyRecoveryCodeForm challengeId={state.challengeId} />
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <Honeypot />
      <input type="hidden" name="startedAt" value={startedAt} />
      <p className="text-sm leading-6 text-muted">
        We will send a six-digit code to the email on your account. It can only start a new PIN;
        it cannot open a page or show the old PIN.
      </p>
      <TurnstileField siteKey={siteKey} resetKey={turnstileResetKey} />
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Sending code…" variant="primary">
        <MailCheck className="size-4" aria-hidden />
        Email me a recovery code
      </SubmitButton>
      <p className="text-xs leading-5 text-muted">
        Remembered the PIN?{" "}
        <Link href="/diary/unlock" className="text-lime underline underline-offset-4">
          Go back to unlock
        </Link>
        . The account password also opens the diary without a code.
      </p>
    </form>
  );
}

function VerifyRecoveryCodeForm({ challengeId }: { challengeId: string }) {
  const [state, action, pending] = useActionState(verifyDiaryPinRecovery, idleState);
  return (
    <form action={action} className="space-y-4" aria-busy={pending}>
      <input type="hidden" name="challengeId" value={challengeId} />
      <div>
        <label htmlFor="diary-recovery-code" className="text-sm text-muted">
          6-digit code
        </label>
        <input
          id="diary-recovery-code"
          name="code"
          type="text"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          placeholder="123456"
          className="mt-2 min-h-11 w-full max-w-xs rounded-sm border border-line bg-forest px-3 font-mono text-lg tracking-[0.4em] text-paper outline-none focus:border-lime"
        />
        <FieldError
          errors={state.errors}
          name="code"
          id="diary-recovery-code-error"
        />
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Checking code…" variant="primary">
        <ShieldQuestion className="size-4" aria-hidden />
        Verify code
      </SubmitButton>
      <p className="text-xs leading-5 text-muted">
        Wrong code more than five times? Go back and request a new one. Codes expire after 15
        minutes.
      </p>
    </form>
  );
}
