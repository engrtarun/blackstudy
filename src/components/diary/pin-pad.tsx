"use client";

import { useEffect, useId, useRef } from "react";
import { Delete, Fingerprint, LockKeyhole } from "lucide-react";
import { cn } from "@/lib/utils";

export type PinTone = "idle" | "error" | "ok";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

const keyFocus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime/70 focus-visible:ring-offset-2 focus-visible:ring-offset-card";
const keyBase =
  "min-h-12 touch-manipulation rounded-sm border border-line bg-card font-mono text-lg text-paper transition-colors hover:border-lime/50 hover:text-lime disabled:opacity-40";

/**
 * Four visible slots over one real input, plus a keypad that also works with a
 * physical keyboard. The PIN is never rendered as text: slots show a dot.
 */
export function PinPad({
  value,
  onChange,
  onComplete,
  label = "4-digit PIN",
  hint,
  tone = "idle",
  shakeKey = 0,
  disabled = false,
  autoFocus = false,
  biometricLabel,
  onBiometric,
  footer,
}: {
  value: string;
  onChange: (next: string) => void;
  onComplete?: (pin: string) => void;
  label?: string;
  hint?: string;
  tone?: PinTone;
  shakeKey?: number;
  disabled?: boolean;
  autoFocus?: boolean;
  biometricLabel?: string;
  onBiometric?: () => void;
  footer?: React.ReactNode;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const previousLength = useRef(value.length);
  const completeRef = useRef(onComplete);

  useEffect(() => {
    completeRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!autoFocus) return;
    // A phone keyboard that opens on arrival shoves the pad out of view; a
    // hardware pointer is the case where autofocus actually saves a tap.
    if (!window.matchMedia("(pointer: fine)").matches) return;
    inputRef.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (value.length === 4 && previousLength.current < 4) completeRef.current?.(value);
    previousLength.current = value.length;
  }, [value]);

  function set(next: string) {
    const digits = next.replace(/\D/g, "").slice(0, 4);
    onChange(digits);
  }

  function press(key: string) {
    if (disabled) return;
    inputRef.current?.focus();
    if (value.length < 4) set(`${value}${key}`);
  }

  return (
    <div className="select-none">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        type="tel"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        maxLength={4}
        value={value}
        disabled={disabled}
        onChange={(event) => set(event.currentTarget.value)}
        onPaste={(event) => {
          event.preventDefault();
          set(event.clipboardData.getData("text"));
        }}
        className="sr-only"
        aria-describedby={hint ? `${id}-hint` : undefined}
      />

      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => inputRef.current?.focus()}
        className="mx-auto block w-full max-w-[19rem] rounded-[10px] border border-line bg-ink/55 p-3"
      >
        <span
          key={shakeKey}
          className={cn(
            "flex items-center justify-center gap-3",
            tone === "error" && shakeKey > 0 && "pin-shake",
          )}
        >
          {[0, 1, 2, 3].map((index) => {
            const filled = index < value.length;
            return (
              <span
                key={index}
                className={cn(
                  "grid h-14 w-12 place-items-center rounded-sm border transition-colors duration-150",
                  filled ? "border-lime/60 bg-lime/10" : "border-line bg-forest/60",
                  tone === "error" && filled && "border-[#a65a4a] bg-[#2a1714]",
                  tone === "ok" && "border-lime bg-lime",
                  index === value.length && !disabled && "border-lime/50 ring-1 ring-lime/20",
                )}
              >
                {filled ? (
                  <span
                    className={cn(
                      "diary-pop size-2 rounded-full",
                      tone === "ok" ? "bg-ink" : "bg-lime",
                    )}
                  />
                ) : null}
              </span>
            );
          })}
        </span>
      </button>

      {hint ? (
        <p id={`${id}-hint`} className="mt-3 min-h-5 text-center text-xs leading-5 text-muted">
          {hint}
        </p>
      ) : null}

      <div className="mx-auto mt-4 grid w-full max-w-[17.5rem] grid-cols-3 gap-2" aria-label="PIN keypad">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => press(key)}
            className={cn(keyBase, keyFocus)}
          >
            {key}
          </button>
        ))}

        {onBiometric ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onBiometric();
            }}
            aria-label={biometricLabel ?? "Unlock with fingerprint or face"}
            title={biometricLabel ?? "Fingerprint or face"}
            className={cn(
              "grid min-h-12 touch-manipulation place-items-center rounded-sm border border-lime/30 bg-lime/5 text-lime transition-colors hover:bg-lime/10 disabled:opacity-40",
              keyFocus,
            )}
          >
            <Fingerprint className="size-5" aria-hidden />
          </button>
        ) : (
          <span aria-hidden="true" className="grid min-h-12 place-items-center text-muted opacity-40">
            <LockKeyhole className="size-4" aria-hidden />
          </span>
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={() => press("0")}
          className={cn(keyBase, keyFocus)}
        >
          0
        </button>

        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={() => {
            if (disabled) return;
            inputRef.current?.focus();
            set(value.slice(0, -1));
          }}
          aria-label="Delete last digit"
          className={cn(
            "grid min-h-12 touch-manipulation place-items-center rounded-sm border border-line bg-card text-muted transition-colors hover:border-lime/50 hover:text-paper disabled:opacity-30",
            keyFocus,
          )}
        >
          <Delete className="size-5" aria-hidden />
        </button>
      </div>

      {footer ? <div className="mt-4">{footer}</div> : null}
    </div>
  );
}
