"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, LockKeyhole, ShieldOff, Clock3 } from "lucide-react";
import { FormMessage } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { idleState } from "@/lib/validation";
import {
  changeDiaryPin,
  completeDiaryPinRecovery,
  removeDiaryPin,
  setDiaryAutoLock,
  setDiaryPin,
} from "@/lib/actions/diary-lock";
import { DIARY_AUTO_LOCK_OPTIONS } from "@/lib/diary-auto-lock";

const pinInputClass =
  "mt-2 min-h-11 w-40 rounded-sm border border-line bg-forest px-3 text-center font-mono text-lg tracking-[0.55em] text-paper outline-none focus:border-lime";

function PinField({
  name,
  label,
  autoComplete = "new-password",
}: {
  name: string;
  label: string;
  autoComplete?: string;
}) {
  return (
    <label className="block text-sm text-muted">
      {label}
      <input
        name={name}
        type="password"
        inputMode="numeric"
        pattern="[0-9]{4}"
        minLength={4}
        maxLength={4}
        required
        autoComplete={autoComplete}
        placeholder="••••"
        className={pinInputClass}
      />
    </label>
  );
}

function PasswordField({ label = "Account password" }: { label?: string }) {
  return (
    <label className="block text-sm text-muted">
      {label}
      <input
        name="password"
        type="password"
        required
        autoComplete="current-password"
        className="mt-2 min-h-11 w-full max-w-sm rounded-sm border border-line bg-forest px-3 text-paper outline-none focus:border-lime"
      />
    </label>
  );
}

function useResetOnSuccess(state: { status: string }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status !== "success") return;
    ref.current?.reset();
    router.refresh();
  }, [state, router]);
  return ref;
}

export function SetDiaryPinForm() {
  const [state, action] = useActionState(setDiaryPin, idleState);
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="mt-5 space-y-4">
      <div className="flex flex-wrap gap-4">
        <PinField name="pin" label="Choose a PIN" />
        <PinField name="confirmPin" label="Type it again" />
      </div>
      <PasswordField label="Confirm with your account password" />
      <p className="text-xs leading-5 text-muted">
        Avoid birthdays, repeated digits and straight lines like 1234. Five wrong tries start a
        short wait; your pages are never deleted.
      </p>
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Saving PIN…" variant="primary">
        <LockKeyhole className="size-4" aria-hidden />
        Lock my diary
      </SubmitButton>
    </form>
  );
}

export function ChangeDiaryPinForm() {
  const [state, action] = useActionState(changeDiaryPin, idleState);
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="mt-5 space-y-4">
      <div className="flex flex-wrap gap-4">
        <PinField name="currentPin" label="Current PIN" autoComplete="current-password" />
        <PinField name="pin" label="New PIN" />
        <PinField name="confirmPin" label="New PIN again" />
      </div>
      <PasswordField label="Account password confirms the change" />
      <p className="text-xs leading-5 text-muted">
        Changing the PIN closes the book on your other devices and revokes every open AI request.
      </p>
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Changing PIN…" variant="primary">
        <KeyRound className="size-4" aria-hidden />
        Save new PIN
      </SubmitButton>
    </form>
  );
}

export function AutoLockForm({ current }: { current: number }) {
  const [state, action] = useActionState(setDiaryAutoLock, idleState);
  const router = useRouter();
  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state, router]);

  return (
    <form action={action} className="mt-5 space-y-4">
      <fieldset>
        <legend className="sr-only">When the book closes</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {DIARY_AUTO_LOCK_OPTIONS.map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-start gap-3 rounded-md border border-line bg-forest/40 p-3 transition-colors hover:border-paper/30 has-[:checked]:border-lime/60 has-[:checked]:bg-lime/5"
            >
              <input
                type="radio"
                name="autoLockSeconds"
                value={option.value}
                defaultChecked={current === option.value}
                className="mt-0.5 size-4 shrink-0 accent-lime"
              />
              <span>
                <span className="block text-sm text-paper">{option.label}</span>
                <span className="mt-0.5 block text-xs leading-5 text-muted">{option.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="text-xs leading-5 text-muted">
        Saving a new close time locks the book now, so a shorter window never inherits the old one.
      </p>
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Saving close time…" variant="primary">
        <Clock3 className="size-4" aria-hidden />
        Save close time
      </SubmitButton>
    </form>
  );
}

export function RemoveDiaryPinForm() {
  const [state, action] = useActionState(removeDiaryPin, idleState);
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="mt-5 space-y-4">
      <div className="flex flex-wrap gap-4">
        <PinField name="currentPin" label="Current PIN" autoComplete="current-password" />
      </div>
      <PasswordField label="Account password" />
      <p className="text-xs leading-5 text-muted">
        Removing the lock means a signed-in session can open the diary without a PIN. Your pages
        stay exactly where they are.
      </p>
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Removing lock…" variant="danger">
        <ShieldOff className="size-4" aria-hidden />
        Remove the PIN
      </SubmitButton>
    </form>
  );
}

export function CompleteRecoveryForm({ maskedEmail }: { maskedEmail?: string }) {
  const [state, action] = useActionState(completeDiaryPinRecovery, idleState);
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="mt-5 space-y-4">
      <p className="text-sm leading-6 text-muted">
        The email code was verified{maskedEmail ? ` for ${maskedEmail}` : ""}. Choose a new PIN.
        This replaces the old one; it cannot reveal it.
      </p>
      <div className="flex flex-wrap gap-4">
        <PinField name="pin" label="New PIN" />
        <PinField name="confirmPin" label="New PIN again" />
      </div>
      <FormMessage state={state} />
      <SubmitButton pendingLabel="Saving…" variant="primary">
        <LockKeyhole className="size-4" aria-hidden />
        Save new PIN
      </SubmitButton>
    </form>
  );
}
