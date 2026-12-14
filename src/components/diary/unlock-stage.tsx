"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Clock3, KeyRound, LockKeyhole, ShieldCheck } from "lucide-react";
import { startAuthentication } from "@simplewebauthn/browser";
import { DiaryBook } from "@/components/diary/diary-book";
import { PinPad } from "@/components/diary/pin-pad";
import { FormMessage } from "@/components/forms/form-parts";
import { SubmitButton } from "@/components/forms/submit-button";
import { Wordmark } from "@/components/wordmark";
import { idleState, type ActionState } from "@/lib/validation";
import { lockClock } from "@/lib/diary-pin";
import { diaryAutoLockSentence } from "@/lib/diary-auto-lock";
import { unlockDiary, unlockDiaryWithPassword } from "@/lib/actions/diary-lock";
import {
  finishBiometricUnlockAction,
  startBiometricUnlock,
} from "@/lib/actions/diary-biometric";

/** Long enough for the cover to swing open, short enough to feel instant. */
const OPENING_MS = 760;

const quietLink =
  "inline-flex items-center gap-1.5 text-muted underline underline-offset-4 transition-colors hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card";

/**
 * The lock stage. The heading and the book set the scene; the plate is the
 * only place that takes input. A correct PIN opens the cover first, then the
 * route changes, so the diary never appears while the book is still shut.
 */
export function DiaryUnlockStage({
  title,
  pageCount,
  changedLabel,
  nextPath,
  lockedForSeconds,
  autoLockSeconds,
  hasPassword,
  biometricAvailable,
}: {
  title: string;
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
  const [biometricError, setBiometricError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const openTimer = useRef<number | null>(null);
  const router = useRouter();

  const blocked = cooldown > 0;
  const busy = pending !== null || opening;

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
    openTimer.current = window.setTimeout(
      () => {
        router.replace(next);
        router.refresh();
      },
      reduced ? 90 : OPENING_MS,
    );
  }

  async function submitPin(formData: FormData) {
    if (busy) return;
    setPending("pin");
    setBiometricError(null);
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
        message: "The lock did not answer. Check your connection and try again.",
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
        message: "The lock did not answer. Check your connection and try again.",
      });
    } finally {
      setPending(null);
    }
  }

  async function biometricUnlock() {
    if (busy) return;
    setPending("biometric");
    setBiometricError(null);
    try {
      const start = await startBiometricUnlock();
      if (!start.ok) {
        setBiometricError(start.message);
        return;
      }
      if (start.alreadyOpen || !start.options) {
        finishOpening(nextPath);
        return;
      }
      const response = await startAuthentication({ optionsJSON: start.options });
      const finish = await finishBiometricUnlockAction({ response });
      if (!finish.ok) {
        setBiometricError(finish.message);
        return;
      }
      finishOpening(nextPath);
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      setBiometricError(
        name === "NotAllowedError" || name === "AbortError"
          ? "The device prompt was cancelled. Use your PIN or try again."
          : "This device could not unlock the diary. Use your PIN.",
      );
    } finally {
      setPending(null);
    }
  }

  const hint = blocked
    ? "Too many tries. Use your password, or wait for the timer below."
    : pending === "biometric"
      ? "Waiting for your device…"
      : biometricAvailable
        ? "Type your PIN, or use this device's fingerprint or face."
        : "Five free tries. After that the wait grows; your pages are never deleted.";

  return (
    <div className="diary-stage" data-diary-stage="" data-opening={opening ? "" : undefined}>
      <div aria-hidden="true" className="diary-stage-light" />
      <div aria-hidden="true" className="diary-stage-vignette" />
      <div aria-hidden="true" className="diary-stage-grain" />

      <div className="diary-stage-in relative z-10 mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-5 pb-8 pt-5 md:px-8">
        <header className="diary-stage-head flex items-center justify-between gap-4">
          <Link
            href="/"
            aria-label="BlackStudy home"
            className="rounded-sm text-paper/85 transition-colors hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 focus-visible:ring-offset-4 focus-visible:ring-offset-ink"
          >
            <Wordmark decorative className="h-4 w-auto md:h-[1.15rem]" />
          </Link>
          <Link
            href="/diary"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-sm border border-line px-3 text-xs text-muted transition-colors hover:border-lime/40 hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Diary
          </Link>
        </header>

        <div className="grid flex-1 items-center gap-6 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-16 lg:py-12">
          <section data-stage-copy="" className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <div className="flex w-full items-center gap-4 lg:block">
              <DiaryBook
                title={title}
                state={opening ? "opening" : "closed"}
                joltKey={joltKey}
                className="shrink-0 lg:mb-10"
              />
              <div className="min-w-0 flex-1 text-left">
                <p className="eyebrow text-lime">Private diary</p>
                <h1 className="mt-2 max-w-[15ch] font-serif text-[2rem] leading-[1.04] text-paper text-balance sm:text-4xl lg:mt-3 lg:text-6xl">
                  The book is closed.
                </h1>
              </div>
            </div>
            <p className="mt-4 max-w-[36ch] text-sm leading-7 text-muted">
              Only your four digits open it. Signing in is not enough, and nobody here can read
              your PIN.
            </p>

            <dl className="mt-7 hidden w-full max-w-sm grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-line lg:grid">
              <div className="bg-ink px-4 py-3">
                <dt className="label">Pages waiting</dt>
                <dd className="mt-1 font-serif text-2xl leading-none text-paper">{pageCount}</dd>
              </div>
              <div className="bg-ink px-4 py-3">
                <dt className="label">PIN changed</dt>
                <dd className="mt-1 font-mono text-sm leading-none text-paper">
                  {changedLabel ?? "Recently"}
                </dd>
              </div>
            </dl>
          </section>

          <section
            data-stage-plate=""
            aria-labelledby="unlock-title"
            className="mx-auto w-full max-w-[420px] rounded-[10px] border border-line bg-card p-5 shadow-[0_50px_90px_-70px_rgba(0,0,0,1)] md:p-6"
          >
            <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
              <h2
                id="unlock-title"
                className="flex min-w-0 items-center gap-2 text-sm font-medium text-paper"
              >
                <LockKeyhole className="size-4 shrink-0 text-lime" aria-hidden />
                <span className="truncate">
                  {mode === "pin" ? "Enter your PIN" : "Enter your password"}
                </span>
              </h2>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                {mode === "pin" ? "4 digits" : "account"}
              </span>
            </div>

            {mode === "pin" ? (
              <>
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
                    biometricLabel="Unlock with fingerprint or face"
                    onBiometric={biometricAvailable ? biometricUnlock : undefined}
                    hint={hint}
                    footer={
                      <SubmitButton
                        className="w-full"
                        pendingLabel="Opening…"
                        variant="primary"
                        disabled={blocked || opening}
                      >
                        Open diary
                      </SubmitButton>
                    }
                  />
                </form>

                {blocked ? (
                  <div className="mt-4">
                    <p role="alert" className="sr-only">
                      Too many tries. Use your account password, or wait for the timer.
                    </p>
                    <div className="h-px overflow-hidden bg-line">
                      <div
                        className="h-px origin-left bg-lime transition-transform duration-1000 ease-linear"
                        style={{
                          transform: `scaleX(${Math.min(1, cooldown / cooldownTotal)})`,
                        }}
                      />
                    </div>
                    <p className="mt-2 flex items-center justify-center gap-1.5 font-mono text-[11px] tabular-nums text-muted">
                      <Clock3 className="size-3" aria-hidden />
                      Try again in {lockClock(cooldown)}
                    </p>
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <form action={submitPassword} className="mt-5 space-y-4">
                  <input type="hidden" name="next" value={nextPath} />
                  <label className="block text-xs text-muted" htmlFor="diary-password">
                    Account password
                  </label>
                  <input
                    id="diary-password"
                    name="password"
                    type="password"
                    required
                    autoComplete="current-password"
                    spellCheck={false}
                    className="min-h-11 w-full rounded-sm border border-line bg-forest px-3 text-paper outline-none transition-colors focus:border-lime focus-visible:ring-2 focus-visible:ring-lime/30"
                  />
                  <p className="text-[11px] leading-5 text-muted">
                    The password opens the diary. It never reveals or changes your PIN.
                  </p>
                  <SubmitButton className="w-full" pendingLabel="Opening…" variant="primary">
                    Open with password
                  </SubmitButton>
                </form>
              </>
            )}

            {mode === "pin" ? (
              <p className="mt-3 text-center text-[11px] tabular-nums text-muted lg:hidden">
                {pageCount === 0
                  ? "The first page is still blank."
                  : `${pageCount} ${pageCount === 1 ? "page" : "pages"} waiting behind this lock.`}
              </p>
            ) : null}

            <div className="mt-4 space-y-2">
              {state.retryAfterSeconds ? null : <FormMessage state={state} />}
              {biometricError ? (
                <p role="status" className="text-xs leading-5 text-[#f0c5ba]">
                  {biometricError}
                </p>
              ) : null}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-xs">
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
                    Use account password
                  </button>
                  <Link href="/diary/lock/recover" className={quietLink}>
                    Forgot your PIN?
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
                    Back to PIN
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

        <p className="flex items-start justify-center gap-2 border-t border-line pt-4 text-[11px] leading-5 text-muted lg:justify-start">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-lime" aria-hidden />
          <span className="max-w-[62ch]">
            Five wrong tries start a short wait. Nothing is ever deleted, and the account password
            always works. {diaryAutoLockSentence(autoLockSeconds)}
          </span>
        </p>
      </div>
    </div>
  );
}
