import { Show, createSignal } from "solid-js";
import { render } from "@solidjs/web";
import { startAuthentication } from "@simplewebauthn/browser";
import {
  finishBiometricUnlockAction,
  startBiometricUnlock,
} from "@/lib/actions/diary-biometric";

/**
 * A small SolidJS island inside the React unlock stage. The frame is an
 * illustration of the device prompt, not a camera view: WebAuthn keeps the
 * face or fingerprint on the device and never sends biometric data here.
 */
function FaceFrame(props) {
  return (
    <div class="face-unlock-frame" data-scanning={props.scanning ? "true" : "false"} aria-hidden="true">
      <span class="face-unlock-corner face-unlock-corner-tl" />
      <span class="face-unlock-corner face-unlock-corner-tr" />
      <span class="face-unlock-corner face-unlock-corner-bl" />
      <span class="face-unlock-corner face-unlock-corner-br" />
      <svg viewBox="0 0 80 80" role="presentation">
        <path d="M40 10c13 0 22 10 22 24 0 18-10 32-22 32S18 52 18 34C18 20 27 10 40 10Z" />
        <path d="M28 34l9-3 8 4 8-4M28 34l8 5 9-3 8 4M31 52l9 4 9-4M40 39v17" />
        <circle cx="32" cy="31" r="1.4" />
        <circle cx="48" cy="31" r="1.4" />
        <circle cx="40" cy="45" r="1.4" />
        <circle cx="34" cy="56" r="1.4" />
        <circle cx="46" cy="56" r="1.4" />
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
          ? "The device prompt was cancelled. Use your PIN or try again."
          : "This device could not unlock the diary. Use your PIN.",
      );
    } finally {
      setBusy(false);
      props.onBusyChange(false);
    }
  }

  return (
    <div class="face-unlock" data-face-unlock="">
      <FaceFrame scanning={busy()} />
      <div class="face-unlock-copy">
        <p class="eyebrow text-lime">Face login</p>
        <h3 class="face-unlock-title">Hello.</h3>
        <Show
          when={error()}
          fallback={
            <p class="face-unlock-note">
              {busy()
                ? "Scanning… Your device is checking it's you."
                : "Your device checks your face. Nothing is stored here."}
            </p>
          }
        >
          <p role="alert" class="face-unlock-error">
            {error()}
          </p>
        </Show>
        <button
          type="button"
          onClick={begin}
          disabled={busy() || props.disabled()}
          class="face-unlock-button"
        >
          {busy() ? "Scanning…" : "Unlock with face"}
        </button>
      </div>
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
