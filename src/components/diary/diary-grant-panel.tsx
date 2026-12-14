"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Bot, Check, Clock3, KeyRound, ShieldCheck, X } from "lucide-react";
import { idleState } from "@/lib/validation";
import { decideDiaryGrant, revokeAllDiaryGrantsAction } from "@/lib/actions/diary-lock";
import { FormMessage } from "@/components/forms/form-parts";
import { useNow } from "@/lib/use-now";

const toolCopy: Record<string, string> = {
  search_my_diary: "Read and search diary pages",
  create_my_diary_entry: "Add a page to the diary",
};

function timeLeft(iso: string, now: number) {
  const seconds = Math.max(0, Math.ceil((Date.parse(iso) - now) / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

export function DiaryGrantPanel({
  pending,
  active,
  lockEnabled,
}: {
  pending: Array<{
    id: string;
    toolName: string;
    requestedAt: string;
    expiresAt: string;
    clientLabel: string;
    tokenPrefix: string;
  }>;
  active: Array<{ id: string; toolName: string; approvedAt: string | null; expiresAt: string }>;
  lockEnabled: boolean;
}) {
  const [state, action] = useActionState(decideDiaryGrant, idleState);
  const router = useRouter();
  const now = useNow(1_000);

  useEffect(() => {
    if (state.status === "success") router.refresh();
  }, [state, router]);

  if (!pending.length && !active.length) {
    return (
      <p className="mt-4 text-sm leading-6 text-muted">
        No AI client is waiting. When one asks for diary access, the request appears here and
        nothing is shared until you approve it.
      </p>
    );
  }

  return (
    <div className="mt-5 space-y-4">
      <FormMessage state={state} />

      {pending.map((grant) => (
        <div key={grant.id} className="rounded-lg border border-lime/30 bg-lime/[0.04] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-lime/25 bg-lime/10 text-lime">
                <Bot className="size-4" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-medium text-paper">{grant.clientLabel} is asking</p>
                <p className="mt-0.5 text-xs text-muted">
                  {toolCopy[grant.toolName] ?? grant.toolName} · token {grant.tokenPrefix}…
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                  <Clock3 className="size-3" aria-hidden />
                  {now ? `Request expires in ${timeLeft(grant.expiresAt, now)}` : "Request is waiting"}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-lime/30 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-lime">
              Waiting
            </span>
          </div>

          <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
            <input type="hidden" name="grantId" value={grant.id} />
            {lockEnabled ? (
              <label className="block text-xs text-muted">
                Your diary PIN
                <input
                  name="pin"
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]{4}"
                  minLength={4}
                  maxLength={4}
                  required
                  autoComplete="current-password"
                  placeholder="••••"
                  className="mt-1.5 block min-h-10 w-32 rounded-sm border border-line bg-forest px-3 text-center font-mono tracking-[0.4em] text-paper outline-none focus:border-lime"
                />
              </label>
            ) : (
              <p className="max-w-sm text-xs leading-5 text-muted">
                No PIN is set, so approving this request is enough. Add a PIN in diary lock settings
                to require one here too.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                name="decision"
                value="approve"
                className="inline-flex min-h-10 items-center gap-2 rounded-sm bg-lime px-4 text-sm font-semibold text-ink"
              >
                <Check className="size-4" aria-hidden />
                Approve for 10 minutes
              </button>
              <button
                name="decision"
                value="deny"
                className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-line px-3 text-sm text-muted hover:text-paper"
              >
                <X className="size-4" aria-hidden />
                Deny
              </button>
            </div>
          </form>
          <p className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-muted">
            <KeyRound className="mt-0.5 size-3 shrink-0" aria-hidden />
            The PIN is checked here and never sent to the AI client. The client receives a
            ten-minute permission that this page can revoke.
          </p>
        </div>
      ))}

      {active.length ? (
        <div className="rounded-lg border border-line p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-medium text-paper">
              <ShieldCheck className="size-4 text-lime" aria-hidden />
              Active AI access
            </p>
            <form action={revokeAllDiaryGrantsAction}>
              <button className="min-h-8 rounded-sm border border-line px-2.5 text-xs text-muted hover:text-paper">
                Revoke all
              </button>
            </form>
          </div>
          <ul className="mt-2 divide-y divide-line">
            {active.map((grant) => (
              <li key={grant.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                <span className="text-paper">{toolCopy[grant.toolName] ?? grant.toolName}</span>
                <span className="font-mono text-muted">{now ? `ends in ${timeLeft(grant.expiresAt, now)}` : "active"}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
