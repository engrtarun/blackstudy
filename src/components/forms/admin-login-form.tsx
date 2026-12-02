"use client";

import { useActionState } from "react";
import { loginAdmin } from "@/lib/actions/admin";
import { idleState } from "@/lib/validation";
import { FormMessage } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(loginAdmin, idleState);

  return (
    <form action={action} className="space-y-5" aria-busy={pending}>
      <FormMessage state={state} />
      <div>
        <label htmlFor="admin-password" className="label mb-2 block text-muted">
          Admin password
        </label>
        <input
          id="admin-password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="field"
          placeholder="••••••••••••"
        />
      </div>
      <SubmitButton pendingLabel="Checking…">Open admin</SubmitButton>
      <p className="text-xs leading-relaxed text-muted/60">
        Attempts are rate-limited per IP. The session cookie is HttpOnly, scoped to /admin, and
        expires after eight hours.
      </p>
    </form>
  );
}
