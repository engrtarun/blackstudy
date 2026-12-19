"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Send } from "lucide-react";
import {
  submitProblemReport,
  type ReportProblemState,
} from "@/lib/actions/report-problem";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  { id: "bug", label: "Bug / broken page" },
  { id: "content", label: "Content issue" },
  { id: "account", label: "Account / login" },
  { id: "feature", label: "Feature idea" },
  { id: "other", label: "Other" },
] as const;

const INITIAL_STATE: ReportProblemState = {
  ok: false,
  message: "",
};

export function ReportForm({
  defaultEmail,
  defaultPageUrl = "",
}: {
  defaultEmail?: string;
  defaultPageUrl?: string;
}) {
  const [category, setCategory] = useState<string>("bug");
  const [state, formAction, pending] = useActionState(
    submitProblemReport,
    INITIAL_STATE,
  );

  if (state.ok) {
    return (
      <div className="rounded-2xl border border-lime/30 bg-forest/50 p-8 text-center">
        <CheckCircle2 className="mx-auto size-10 text-lime" aria-hidden />
        <h2 className="mt-4 font-serif text-2xl text-paper">Thanks for reporting</h2>
        <p className="mt-2 text-sm text-muted">{state.message}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/feed"
            className="inline-flex h-10 items-center rounded-lg bg-lime px-5 text-sm font-bold text-ink hover:bg-lime/90"
          >
            Back to Feed
          </Link>
          <Link
            href="/activity"
            className="inline-flex h-10 items-center rounded-lg border border-line px-5 text-sm font-semibold text-paper hover:bg-card"
          >
            Your activity
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="space-y-5 rounded-2xl border border-line bg-forest/40 p-6 sm:p-7"
    >
      <input type="hidden" name="category" value={category} />

      <div className="space-y-2">
        <label className="field-label">What went wrong?</label>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((item) => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCategory(item.id)}
                aria-pressed={active}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  active
                    ? "border-lime bg-lime/15 text-lime"
                    : "border-line bg-ink/70 text-muted hover:text-paper",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="report-description" className="field-label">
          Describe the issue
        </label>
        <textarea
          id="report-description"
          name="description"
          required
          minLength={10}
          maxLength={2000}
          rows={5}
          placeholder="Briefly explain what happened, what you expected, and how to reproduce it…"
          className="field min-h-[120px] resize-y"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="report-page-url" className="field-label">
            Page URL <span className="text-muted">(optional)</span>
          </label>
          <input
            id="report-page-url"
            name="pageUrl"
            type="text"
            defaultValue={defaultPageUrl}
            placeholder="/feed/resources or article link"
            className="field"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="report-email" className="field-label">
            Contact email <span className="text-muted">(optional)</span>
          </label>
          <input
            id="report-email"
            name="contactEmail"
            type="email"
            defaultValue={defaultEmail ?? ""}
            placeholder="you@example.com"
            className="field"
          />
        </div>
      </div>

      {state.message && !state.ok ? (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
          {state.message}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="text-xs text-muted">
          Reports go directly to the BlackStudy team audit log.
        </p>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-lime px-5 text-sm font-bold text-ink transition-colors hover:bg-lime/90 disabled:cursor-wait disabled:opacity-60"
        >
          <Send className="size-4" aria-hidden />
          {pending ? "Sending…" : "Send report"}
        </button>
      </div>
    </form>
  );
}
