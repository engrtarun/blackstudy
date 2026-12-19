"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ArrowLeft, Clock3, KeyRound, LockKeyhole } from "lucide-react";
import { DiaryBook } from "@/components/diary/diary-book";
import { PinPad } from "@/components/diary/pin-pad";
import { SolidFaceUnlock } from "@/components/diary/solid-face-unlock";
import { FormMessage } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { Wordmark } from "@/components/wordmark";
import { idleState, type ActionState } from "@/lib/validation";
import { lockClock } from "@/lib/diary-pin";
import { unlockDiary, unlockDiaryWithPassword } from "@/lib/actions/diary-lock";

/** Long enough for the cover to swing open, short enough to feel instant. */
const OPENING_MS = 740;

const quietLink =
  "inline-flex items-center gap-1.5 text-[var(--dt-muted)] underline underline-offset-4 transition-colors hover:text-[var(--dt-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60";

export function DiaryUnlockStage({
  title,
  coverUrl,
  pageCount,
  changedLabel,
  nextPath,
  lockedForSeconds,
  hasPassword,
  biometricAvailable,
}: {
  title: string;
  coverUrl?: string | null;
  pageCount: number;
  changedLabel: string | null;
  nextPath: string;
  lockedForSeconds: number;
  autoLockSeconds: number;
  hasPassword: boolean;
  biometricAvailable: boolean;
}) {
  const [mode, setMode] = useState<"pin" | "password">("pin");
  const [pin, setPin] = useState("");
  const [state, setState] = useState<ActionState>(idleState);
  const [pending, setPending] = useState<"pin" | "password" | "biometric" | null>(null);
  const [cooldown, setCooldown] = useState(lockedForSeconds);
  const [cooldownTotal, setCooldownTotal] = useState(Math.max(lockedForSeconds, 1));
  const [shakeKey, setShakeKey] = useState(0);
  const [joltKey, setJoltKey] = useState(0);
  const [opening, setOpening] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const openTimer = useRef<number | null>(null);

  const blocked = cooldown > 0;
  const busy = pending !== null || opening;

  // GSAP entrance choreography matching the inside diary aesthetic.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".diary-unlock-head", { y: -12, opacity: 0, duration: 0.45 })
        .from(
          ".diary-unlock-book-wrap",
          { y: 24, scale: 0.96, opacity: 0, duration: 0.72, ease: "expo.out" },
          "-=0.28",
        )
        .from(
          ".diary-unlock-meta",
          { y: 12, opacity: 0, duration: 0.45, stagger: 0.06 },
          "-=0.4",
        )
        .from(
          ".diary-unlock-plate",
          { y: 20, scale: 0.985, opacity: 0, duration: 0.62, ease: "expo.out" },
          "-=0.52",
        );

      // Subtle living breath on the ember radial glow behind the cover.
      gsap.to(".diary-timeline-glow", {
        opacity: 0.72,
        scale: 1.04,
        duration: 4.5,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });
    }, stage);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    if (!blocked) return;
    const id = window.setInterval(() => {
      setCooldown((seconds) => (seconds <= 1 ? 0 : seconds - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [blocked]);

  useEffect(
    () => () => {
      if (openTimer.current) window.clearTimeout(openTimer.current);
    },
    [],
  );

  function finishOpening(next: string) {
    setOpening(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced && stageRef.current) {
      gsap.to(".diary-unlock-plate", {
        opacity: 0,
        y: 10,
        scale: 0.98,
        duration: 0.36,
        ease: "power2.in",
      });
    }
    openTimer.current = window.setTimeout(
      () => {
        window.location.replace(next);
      },
      reduced ? 90 : OPENING_MS,
    );
  }

  async function submitPin(formData: FormData) {
    if (busy) return;
    setPending("pin");
    try {
      const result = await unlockDiary(idleState, formData);
      setState(result);
      if (result.status === "success" && result.redirectTo) {
        finishOpening(result.redirectTo);
        return;
      }
      setPin("");
      setShakeKey((key) => key + 1);
      setJoltKey((key) => key + 1);
      if (result.retryAfterSeconds) {
        setCooldown(result.retryAfterSeconds);
        setCooldownTotal(result.retryAfterSeconds);
      }
    } catch {
      setState({
        status: "error",
        message: "Could not reach the lock. Try again.",
      });
    } finally {
      setPending(null);
    }
  }

  async function submitPassword(formData: FormData) {
    if (busy) return;
    setPending("password");
    try {
      const result = await unlockDiaryWithPassword(idleState, formData);
      setState(result);
      if (result.status === "success" && result.redirectTo) {
        finishOpening(result.redirectTo);
        return;
      }
    } catch {
      setState({
        status: "error",
        message: "Could not reach the lock. Try again.",
      });
    } finally {
      setPending(null);
    }
  }

  const hint = blocked
    ? "Too many tries. Wait or use your password."
    : pending === "biometric"
      ? "Waiting for your device…"
      : undefined;

  return (
    <div
      ref={stageRef}
      className="diary-timeline-shell diary-unlock-shell relative min-h-dvh overflow-x-clip"
      data-opening={opening ? "" : undefined}
    >
      <div aria-hidden="true" className="diary-timeline-glow" />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-5 pb-10 pt-5 md:px-8">
        <header className="diary-unlock-head flex items-center justify-between gap-4">
          <Link
            href="/"
            aria-label="BlackStudy home"
            className="rounded-sm text-[var(--dt-text)]/85 transition-colors hover:text-[var(--dt-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60"
          >
            <Wordmark decorative className="h-4 w-auto md:h-[1.15rem]" />
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3.5 text-xs text-[var(--dt-muted)] transition-colors hover:border-[var(--dt-accent)]/50 hover:text-[var(--dt-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--dt-accent)]/60"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Back
          </Link>
        </header>

        <div className="grid flex-1 items-center gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,390px)] lg:gap-16 lg:py-10">
          {/* Closed cover showcase — generous clearance so the ribbon never touches text */}
          <section className="flex flex-col items-center text-center">
            <div className="diary-unlock-book-wrap pb-8 sm:pb-10 lg:pb-12">
              <DiaryBook
                title={title}
                coverUrl={coverUrl}
                state={opening ? "opening" : "closed"}
                joltKey={joltKey}
                className="diary-book--ember shrink-0"
              />
            </div>

            <h1 className="diary-unlock-meta font-serif text-3xl tracking-[-0.02em] text-[var(--dt-text)] sm:text-4xl">
              {title}
            </h1>
            <p className="diary-unlock-meta mt-2 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--dt-muted)]">
              <LockKeyhole className="size-3 text-[var(--dt-accent)]" aria-hidden />
              <span>{biometricAvailable ? "PIN · Password · Biometric" : "Locked"}</span>
            </p>
            <span className="sr-only">
              {pageCount} pages locked{changedLabel ? `, PIN updated ${changedLabel}` : ""}.
            </span>
          </section>

          {/* Compact unlock card matched to the inside diary palette */}
          <section
            aria-labelledby="unlock-title"
            className="diary-unlock-plate mx-auto w-full max-w-[390px] rounded-[24px] border border-[var(--dt-line-strong)] bg-[var(--dt-card)] p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--dt-line)] pb-4">
              <h2
                id="unlock-title"
                className="flex min-w-0 items-center gap-2 text-sm font-medium text-[var(--dt-text)]"
              >
                <LockKeyhole className="size-4 shrink-0 text-[var(--dt-accent)]" aria-hidden />
                <span className="truncate">
                  {mode === "pin" ? "Enter PIN" : "Enter password"}
                </span>
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--dt-muted)]">
                {mode === "pin" ? "4 digits" : "account"}
              </span>
            </div>

            {mode === "pin" ? (
              <>
                {biometricAvailable ? (
                  <div className="mt-4">
                    <SolidFaceUnlock
                      disabled={busy || blocked}
                      onBusyChange={(active) => setPending(active ? "biometric" : null)}
                      onSuccess={() => finishOpening(nextPath)}
                    />
                  </div>
                ) : null}

                <form ref={formRef} action={submitPin} className="mt-5">
                  <input type="hidden" name="pin" value={pin} />
                  <input type="hidden" name="next" value={nextPath} />
                  <PinPad
                    value={pin}
                    onChange={setPin}
                    onComplete={() => formRef.current?.requestSubmit()}
                    disabled={busy || blocked}
                    autoFocus
                    tone={state.status === "error" ? "error" : "idle"}
                    shakeKey={shakeKey}
                    hint={hint}
                    footer={
                      <button
                        type="submit"
                        disabled={blocked || opening || busy}
                        className="min-h-11 w-full rounded-full bg-[var(--dt-accent)] px-5 text-sm font-semibold text-white transition-transform active:scale-[0.985] disabled:opacity-45"
                      >
                        {pending === "pin" || opening ? "Opening…" : "Open diary"}
                      </button>
                    }
                  />
                </form>

                {blocked ? (
                  <div className="mt-4">
                    <div className="h-px overflow-hidden bg-[var(--dt-line)]">
                      <div
                        className="h-px origin-left bg-[var(--dt-accent)] transition-transform duration-1000 ease-linear"
                        style={{
                          transform: `scaleX(${Math.min(1, cooldown / cooldownTotal)})`,
                        }}
                      />
                    </div>
                    <p className="mt-2 flex items-center justify-center gap-1.5 font-mono text-[11px] tabular-nums text-[var(--dt-muted)]">
                      <Clock3 className="size-3" aria-hidden />
                      {lockClock(cooldown)}
                    </p>
                  </div>
                ) : null}
              </>
            ) : (
              <form action={submitPassword} className="mt-5 space-y-4">
                <input type="hidden" name="next" value={nextPath} />
                <label className="block text-xs text-[var(--dt-muted)]" htmlFor="diary-password">
                  Account password
                  <input
                    id="diary-password"
                    name="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    spellCheck={false}
                    className="mt-2 min-h-11 w-full rounded-xl border border-[var(--dt-line)] bg-[var(--dt-surface)] px-3.5 text-sm text-[var(--dt-text)] outline-none transition-colors focus:border-[var(--dt-accent)]"
                  />
                </label>
                <SubmitButton
                  className="w-full !rounded-full !bg-[var(--dt-accent)] !text-white"
                  pendingLabel="Opening…"
                  variant="primary"
                >
                  Open diary
                </SubmitButton>
              </form>
            )}

            <div className="mt-4 space-y-2">
              {state.retryAfterSeconds ? null : <FormMessage state={state} />}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--dt-line)] pt-4 text-xs">
              {mode === "pin" ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("password");
                      setState(idleState);
                      setPin("");
                    }}
                    className={quietLink}
                  >
                    <KeyRound className="size-3.5" aria-hidden />
                    Password
                  </button>
                  <Link href="/diary/lock/recover" className={quietLink}>
                    Forgot PIN?
                  </Link>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("pin");
                      setState(idleState);
                    }}
                    className={quietLink}
                  >
                    Use PIN
                  </button>
                  {hasPassword ? (
                    <Link href="/forgot-password?next=/diary" className={quietLink}>
                      Forgot password?
                    </Link>
                  ) : null}
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
