import { For, Show, createEffect, createSignal, onCleanup, type JSX } from "solid-js";
import { PIN_LENGTH } from "./pin";
import { Backspace, Check, FaceId, X } from "./icons";

/* ------------------------------------------------------------------ chip */

export function Chip(props: { children: JSX.Element; tone?: "line" | "lime" | "warn" }) {
  const tone = () => props.tone ?? "line";
  return (
    <span
      class="chip"
      classList={{ "chip-lime": tone() === "lime", "chip-warn": tone() === "warn" }}
    >
      {props.children}
    </span>
  );
}

/* --------------------------------------------------------- segmented set */

export function Seg<T extends string>(props: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label?: string;
}) {
  return (
    <div class="seg" role="group" aria-label={props.label ?? "Options"}>
      <For each={props.options}>
        {(option) => (
          <button
            type="button"
            aria-pressed={props.value === option.value}
            data-on={props.value === option.value}
            onClick={() => props.onChange(option.value)}
          >
            {option.label}
          </button>
        )}
      </For>
    </div>
  );
}

/* ------------------------------------------------------------------ pins */

export function PinPad(props: {
  label: string;
  value: string;
  onInput: (value: string) => void;
  onComplete?: (value: string) => void;
  message?: JSX.Element | string;
  tone?: "idle" | "error" | "ok";
  shakeKey?: number;
  disabled?: boolean;
  biometric?: boolean;
  onBiometric?: () => void;
  footer?: JSX.Element;
}) {
  const [shaking, setShaking] = createSignal(false);
  let timer: number | undefined;

  createEffect(() => {
    const key = props.shakeKey;
    if (!key) return;
    setShaking(false);
    clearTimeout(timer);
    timer = window.setTimeout(() => setShaking(true), 10);
    window.setTimeout(() => setShaking(false), 520);
  });
  onCleanup(() => clearTimeout(timer));

  const press = (digit: string) => {
    if (props.disabled) return;
    if (props.value.length >= PIN_LENGTH) return;
    const next = props.value + digit;
    props.onInput(next);
    if (next.length === PIN_LENGTH) props.onComplete?.(next);
  };

  return (
    <div class="pin-block">
      <div>
        <p class="label" style={{ "text-align": "center", "margin-bottom": "14px" }}>
          {props.label}
        </p>
        <div
          class="dots"
          data-state={props.tone === "idle" ? "idle" : props.tone}
          data-shake={shaking()}
          role="status"
          aria-label={`${props.value.length} of ${PIN_LENGTH} digits entered`}
        >
          <For each={Array.from({ length: PIN_LENGTH })}>
            {(_, index) => <span class="dot" data-on={props.value.length > index()} />}
          </For>
        </div>
      </div>

      <p class="pin-msg" data-tone={props.tone === "idle" ? undefined : props.tone}>
        {props.message}
      </p>

      <div class="keypad">
        <For each={["1", "2", "3", "4", "5", "6", "7", "8", "9"]}>
          {(digit) => (
            <button
              type="button"
              class="key"
              aria-label={digit}
              disabled={props.disabled}
              onClick={() => press(digit)}
            >
              {digit}
            </button>
          )}
        </For>

        <Show
          when={props.biometric}
          fallback={<span aria-hidden="true" />}
        >
          <button
            type="button"
            class="key"
            data-quiet="true"
            aria-label="Use Face ID instead"
            disabled={props.disabled}
            onClick={() => props.onBiometric?.()}
          >
            <FaceId size={21} />
          </button>
        </Show>

        <button
          type="button"
          class="key"
          aria-label="0"
          disabled={props.disabled}
          onClick={() => press("0")}
        >
          0
        </button>

        <button
          type="button"
          class="key"
          data-quiet="true"
          aria-label="Delete last digit"
          disabled={props.disabled || props.value.length === 0}
          onClick={() => props.onInput(props.value.slice(0, -1))}
        >
          <Backspace size={21} />
        </button>
      </div>

      <Show when={props.footer}>{props.footer}</Show>
    </div>
  );
}

/* -------------------------------------------------------------- face id */

export function FaceSheet(props: { state: "scan" | "ok"; onCancel: () => void }) {
  return (
    <div class="sheet-backdrop" onClick={props.onCancel}>
      <div class="sheet" onClick={(event) => event.stopPropagation()} role="dialog" aria-label="Face ID">
        <div class="face-ring">
          <Show when={props.state === "ok"} fallback={<FaceId size={28} />}>
            <Check size={28} />
          </Show>
        </div>
        <p
          class="serif"
          style={{ "font-size": "20px", "text-align": "center" }}
        >
          {props.state === "ok" ? "Unlocked" : "Look at your phone"}
        </p>
        <p
          class="fine"
          style={{ "text-align": "center", "margin-top": "6px" }}
        >
          {props.state === "ok"
            ? "Face ID opens the book for 5 minutes. Your PIN still works."
            : "This is a stand-in for the real WebAuthn prompt. The PIN never leaves the device."}
        </p>
        <button
          type="button"
          class="btn btn-line btn-block"
          style={{ "margin-top": "18px" }}
          onClick={props.onCancel}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- toast */

export function Toast(props: { message: string; onUndo?: () => void; onClose: () => void }) {
  createEffect(() => {
    const timer = window.setTimeout(props.onClose, 8000);
    onCleanup(() => clearTimeout(timer));
  });

  return (
    <div class="toast" role="status">
      <span>{props.message}</span>
      <Show when={props.onUndo}>
        <button
          type="button"
          class="btn-ghost"
          style={{ color: "var(--lime)", "min-height": "24px" }}
          onClick={() => props.onUndo?.()}
        >
          Undo
        </button>
      </Show>
      <button
        type="button"
        class="btn-ghost"
        style={{ "min-height": "24px", padding: "0 4px" }}
        aria-label="Dismiss"
        onClick={props.onClose}
      >
        <X size={14} />
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------- status */

export function SuccessMark(props: { title: string; children?: JSX.Element }) {
  return (
    <div style={{ display: "flex", "flex-direction": "column", "align-items": "center", gap: "10px", "text-align": "center" }}>
      <div
        style={{
          width: "52px",
          height: "52px",
          display: "grid",
          "place-items": "center",
          border: "1px solid rgba(200,241,105,.45)",
          "border-radius": "50%",
          color: "var(--lime)",
        }}
      >
        <Check size={24} />
      </div>
      <p class="serif" style={{ "font-size": "22px" }}>
        {props.title}
      </p>
      {props.children}
    </div>
  );
}
