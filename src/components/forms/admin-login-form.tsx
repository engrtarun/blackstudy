"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { loginAdmin } from "@/lib/actions/admin";
import { idleState } from "@/lib/validation";
import { FormMessage } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";

export function AdminLoginForm() {
  const [state, action, pending] = useActionState(loginAdmin, idleState);
  const [reveal, setReveal] = useState(false);

  return (
    <form action={action} className="space-y-5" aria-busy={pending}>
      <FormMessage state={state} />
      <div>
        <label htmlFor="admin-password" className="label mb-2 block text-muted">
          Admin password
        </label>
        <div className="relative">
          <input
            id="admin-password"
            name="password"
            type={reveal ? "text" : "password"}
            required
            autoComplete="current-password"
            className="field pr-11"
            placeholder="••••••••••••"
          />
          <button
            type="button"
            onClick={() => setReveal((current) => !current)}
            aria-label={reveal ? "Hide password" : "Show password"}
            title={reveal ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted transition-colors hover:text-paper"
          >
            {reveal ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SubmitButton pendingLabel="Checking…">Open admin</SubmitButton>
        <Button
          variant="outline"
          className="border-line bg-card/60 text-muted/60 hover:border-paper/20 hover:text-muted/80"
        >
          Continue as provider
        </Button>
      </div>
      <p className="text-xs leading-relaxed text-muted/60">
        Attempts are rate-limited per IP. The session cookie is HttpOnly, scoped to /admin, and
        expires after eight hours.
      </p>
    </form>
  );
}
