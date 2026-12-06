import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { ActionState } from "@/lib/validation";

export function FormMessage({ state }: { state: ActionState }) {
  if (state.status === "idle" || !state.message) return null;
  const success = state.status === "success" || state.status === "otp";
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        success
          ? "flex gap-3 rounded-sm border border-lime/30 bg-lime/5 px-4 py-3 text-sm text-paper"
          : "flex gap-3 rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]"
      }
    >
      {success ? (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />
      ) : (
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      )}
      <p>{state.message}</p>
    </div>
  );
}

export function FieldError({
  errors,
  name,
  id,
}: {
  errors?: Record<string, string[]>;
  name: string;
  id: string;
}) {
  const message = errors?.[name]?.[0];
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-sm text-[#e0a093]">
      {message}
    </p>
  );
}

export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
      <label htmlFor="website">Website</label>
      <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
    </div>
  );
}
