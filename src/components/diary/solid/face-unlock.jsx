import { Show, createSignal } from "solid-js";
import { render } from "@solidjs/web";
import { startAuthentication } from "@simplewebauthn/browser";
import {
  finishBiometricUnlockAction,
  startBiometricUnlock,
} from "@/lib/actions/diary-biometric";

function BiometricIcon(props) {
  return (
    <div
      class="grid size-11 shrink-0 place-items-center rounded-xl border border-[var(--dt-line-strong)] bg-[var(--dt-surface)] text-[var(--dt-accent)]"
      data-scanning={props.scanning ? "true" : "false"}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" class="size-5 fill-none stroke-current" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" />
        <path d="M14 13.12c0 2.38 0 6.38-1 8.88" />
        <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" />
        <path d="M2 12a10 10 0 0 1 18-6" />
        <path d="M2 16h.01" />
        <path d="M21.8 16c.2-2 .131-5.354 0-6" />
        <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" />
        <path d="M8.65 22c.21-.66.45-1.32.57-2" />
        <path d="M9 6.8a6 6 0 0 1 9 5.2v2" />
      </svg>
    </div>
  );
}

function FaceUnlock(props) {
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal(null);

  async function begin() {
    if (busy() || props.disabled()) return;
    setError(null);
    setBusy(true);
    props.onBusyChange(true);
    try {
      const start = await startBiometricUnlock();
      if (!start.ok) {
        setError(start.message);
        return;
      }
      if (start.alreadyOpen || !start.options) {
        props.onSuccess();
        return;
      }
      const response = await startAuthentication({ optionsJSON: start.options });
      const finish = await finishBiometricUnlockAction({ response });
      if (!finish.ok) {
        setError(finish.message);
        return;
      }
      props.onSuccess();
    } catch (cause) {
      const name = cause instanceof Error ? cause.name : "";
      setError(
        name === "NotAllowedError" || name === "AbortError"
          ? "Device prompt cancelled. Try again or enter PIN."
          : "Biometric unlock unavailable on this device. Enter PIN.",
      );
    } finally {
      setBusy(false);
      props.onBusyChange(false);
    }
  }

  return (
    <div
      class="flex items-center justify-between gap-3 rounded-2xl border border-[var(--dt-line-strong)] bg-[var(--dt-surface)] p-3.5"
      data-face-unlock=""
    >
      <div class="flex min-w-0 items-center gap-3">
        <BiometricIcon scanning={busy()} />
        <div class="min-w-0">
          <p class="text-xs font-semibold text-[var(--dt-text)]">Face / Fingerprint</p>
          <Show
            when={error()}
            fallback={
              <p class="truncate text-[11px] text-[var(--dt-muted)]">
                {busy() ? "Checking device…" : "One-tap unlock"}
              </p>
            }
          >
            <p role="alert" class="text-[11px] leading-snug text-red-400">
              {error()}
            </p>
          </Show>
        </div>
      </div>

      <button
        type="button"
        onClick={begin}
        disabled={busy() || props.disabled()}
        class="shrink-0 rounded-full bg-[var(--dt-accent)] px-3.5 py-2 text-xs font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-45"
      >
        {busy() ? "Wait…" : "Unlock"}
      </button>
    </div>
  );
}

/** Mounts the island into a React-owned node and returns its handle. */
export function mountFaceUnlock(container, props) {
  const [disabled, setDisabled] = createSignal(props.disabled);
  const dispose = render(() => (
    <FaceUnlock
      disabled={disabled}
      onBusyChange={props.onBusyChange}
      onSuccess={props.onSuccess}
    />
  ), container);
  return { setDisabled, dispose };
}
