import { Bot, ShieldCheck, LockKeyhole } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Two operator switches, rendered exactly as they will behave: the human
 * operator is on for this session; the AI operator is off and cannot be
 * switched on until the decision engine, spend cap and audit trail exist.
 * Nothing here is a placeholder action — the disabled state is the feature.
 */

const plannedPowers = ["Marketing", "Virality", "Moderation", "Publishing", "Replies"];
const gates = [
  "Every AI action is written to the audit ledger before it runs.",
  "A hard spend cap per day, enforced in the Worker, not in the prompt.",
  "Dry-run first: proposals land in the same queues a human reviews.",
  "Any human action overrides the AI immediately and stops the loop.",
];

function Switch({ on, label }: { on: boolean; label: string }) {
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <span
        className={cn(
          "font-mono text-[0.65rem] uppercase tracking-[0.14em]",
          on ? "text-lime" : "text-muted",
        )}
      >
        {on ? "On" : "Off"}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 cursor-not-allowed items-center rounded-full border-2 transition-colors",
          on ? "border-lime bg-lime/25" : "border-paper/30 bg-ink",
        )}
      >
        <span
          className={cn(
            "size-5 rounded-full transition-transform",
            on ? "translate-x-[22px] bg-lime" : "translate-x-0.5 bg-paper/70",
          )}
        />
      </button>
    </div>
  );
}

export function OperatorModes() {
  return (
    <div className="space-y-8">
      <div className="divide-y divide-line border-y border-line">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 py-5">
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="size-4 text-lime" aria-hidden />
              <h2 className="text-sm font-medium text-paper">Admin operator</h2>
              <span className="rounded-full border border-lime/30 px-2 py-0.5 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-lime">
                On
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted">
              You. One shared password, an eight-hour signed cookie, and every privileged read or
              write lands in the ledger. This switch reflects the current session; it is not a
              setting you can turn off while signed in.
            </p>
          </div>
          <Switch on label="Admin operator" />
        </div>

        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 py-5">
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Bot className="size-4 text-muted" aria-hidden />
              <h2 className="text-sm font-medium text-paper">AI operator</h2>
              <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[0.62rem] uppercase tracking-[0.12em] text-muted">
                Not ready
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted">
              It will read the same queues as you and decide what to publish, answer or leave alone
              — on your behalf, inside the limits you set. The switch and its password field are
              built. The decision engine is not installed, so it stays off and no AI session can be
              opened.
            </p>

            <div className="mt-4">
              <p className="label text-muted">Decision areas</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {plannedPowers.map((power) => (
                  <span
                    key={power}
                    className="rounded-full border border-line px-2.5 py-1 text-[0.7rem] text-muted"
                  >
                    {power}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-[0.7rem] leading-4 text-muted">
                Names only. No marketing, virality or moderation routine exists yet.
              </p>
            </div>
          </div>
          <Switch on={false} label="AI operator" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div>
          <label htmlFor="ai-operator-password" className="label mb-2 block text-muted">
            AI operator password
          </label>
          <div className="relative">
            <input
              id="ai-operator-password"
              type="password"
              disabled
              autoComplete="off"
              placeholder="Reserved — not set"
              className="field pr-11 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <LockKeyhole
              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
          </div>
          <p className="mt-2 max-w-md text-xs leading-5 text-muted">
            Separate from the admin password on purpose. It is stored as a Worker secret, never in
            D1, and rotating it must cancel every AI session the same way the admin secret does.
          </p>
        </div>

        <div>
          <p className="label text-muted">What it will have to respect</p>
          <ul className="mt-2 space-y-1.5 text-xs leading-5 text-muted">
            {gates.map((gate) => (
              <li key={gate} className="flex gap-2">
                <span className="mt-2 size-1 shrink-0 rounded-full bg-lime/70" aria-hidden />
                {gate}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
