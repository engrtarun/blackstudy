import { Show, createSignal, onCleanup } from "solid-js";
import { PinPad, SuccessMark } from "../ui";
import { PIN_LENGTH, passwordStrength, pinIssue } from "../pin";
import { Check, Eye, EyeOff, Lock, Shield, Warning } from "../icons";

type Step = "password" | "enter" | "confirm" | "done";

export function ChangeScene() {
  const [step, setStep] = createSignal<Step>("password");
  const [password, setPassword] = createSignal("");
  const [showPassword, setShowPassword] = createSignal(false);
  const [passwordError, setPasswordError] = createSignal("");
  const [pin, setPin] = createSignal("");
  const [first, setFirst] = createSignal("");
  const [message, setMessage] = createSignal("Four digits. Not the one you just had.");
  const [tone, setTone] = createSignal<"idle" | "error" | "ok">("idle");
  const [shakeKey, setShakeKey] = createSignal(0);
  let resetTimer: number | undefined;
  onCleanup(() => clearTimeout(resetTimer));

  const strength = () => passwordStrength(password());

  const submitPassword = () => {
    if (password().length < 10) {
      setPasswordError("Use at least 10 characters. This is the account password, not the PIN.");
      return;
    }
    setPasswordError("");
    setStep("enter");
  };

  const fail = (text: string) => {
    setTone("error");
    setMessage(text);
    setShakeKey((key) => key + 1);
    clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => setPin(""), 320);
  };

  const submitPin = (value: string) => {
    if (step() === "enter") {
      const issue = pinIssue(value);
      if (issue) return fail(issue);
      setFirst(value);
      setPin("");
      setTone("idle");
      setMessage("Once more, to be sure.");
      return setStep("confirm");
    }

    if (value !== first()) {
      setPin("");
      setFirst("");
      setTone("error");
      setMessage("Those didn't match. Start the new PIN again.");
      setShakeKey((key) => key + 1);
      return setStep("enter");
    }

    setStep("done");
  };

  return (
    <div class="scene">
      <div class="statusbar">
        <span>Diary settings</span>
        <span>PIN · change</span>
      </div>

      <Show when={step() === "password"}>
        <div class="scene-head" style={{ "margin-top": "6px" }}>
          <p class="eyebrow">Step 1 of 2 · confirm it&rsquo;s you</p>
          <h2 class="serif">Type your password first</h2>
          <p>
            The PIN is four digits. The password is the proof that the person changing it owns the
            account.
          </p>
        </div>

        <div style={{ "margin-top": "20px", display: "flex", "flex-direction": "column", gap: "14px" }}>
          <label class="field">
            <span>Account password</span>
            <div class="input-wrap">
              <input
                class="input"
                type={showPassword() ? "text" : "password"}
                value={password()}
                onInput={(event) => {
                  setPassword(event.currentTarget.value);
                  setPasswordError("");
                }}
                placeholder="10+ characters"
                autocomplete="current-password"
                onKeyDown={(event) => event.key === "Enter" && submitPassword()}
              />
              <button
                type="button"
                aria-label={showPassword() ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((value) => !value)}
              >
                <Show when={showPassword()} fallback={<Eye size={17} />}>
                  <EyeOff size={17} />
                </Show>
              </button>
            </div>
          </label>

          <div>
            <div class="strength" aria-hidden="true">
              {[1, 2, 3, 4].map((stepNumber) => (
                <i data-on={strength().step >= stepNumber} />
              ))}
            </div>
            <p class="fine" style={{ "margin-top": "5px" }}>
              {password() ? strength().label : "Ten characters minimum."}
            </p>
          </div>

          <Show when={passwordError()}>
            <p class="pin-msg" data-tone="error" style={{ "text-align": "left", "min-height": "0" }}>
              {passwordError()}
            </p>
          </Show>

          <div class="notice">
            <Shield size={15} />
            <span>
              Forgot it? <strong>Reset with an email code.</strong> That path also sets a new PIN,
              and signs every other device out.
            </span>
          </div>

          <button type="button" class="btn btn-lime btn-block" onClick={submitPassword}>
            Continue <Lock size={16} />
          </button>
        </div>
      </Show>

      <Show when={step() === "enter" || step() === "confirm"}>
        <div class="scene-head" style={{ "margin-bottom": "10px" }}>
          <p class="eyebrow">Step 2 of 2 · new PIN</p>
          <h2 class="serif">{step() === "enter" ? "Pick four new digits" : "Type them again"}</h2>
        </div>

        <div class="notice" data-tone="warn" style={{ "margin-bottom": "14px" }}>
          <Warning size={15} />
          <span>
            <strong>Changing the PIN ends every AI grant.</strong> 3 connected clients and 2 other
            devices will have to unlock again.
          </span>
        </div>

        <PinPad
          label={step() === "enter" ? "New PIN" : "Confirm new PIN"}
          value={pin()}
          onInput={setPin}
          onComplete={submitPin}
          message={message()}
          tone={tone()}
          shakeKey={shakeKey()}
          footer={
            <p class="fine" style={{ "text-align": "center", "font-size": "11px" }}>
              {PIN_LENGTH} digits · your last three PINs are refused
            </p>
          }
        />
      </Show>

      <Show when={step() === "done"}>
        <div class="pin-block">
          <SuccessMark title="PIN changed">
            <p class="fine" style={{ "max-width": "30ch" }}>
              The old one stops working now. Nothing else about the book changed.
            </p>
          </SuccessMark>

          <ul class="step-list" style={{ "margin-top": "8px" }}>
            <li class="step-row" data-done="true">
              <span class="tick"><Check size={13} /></span>
              <span>3 AI connections signed out</span>
            </li>
            <li class="step-row" data-done="true">
              <span class="tick"><Check size={13} /></span>
              <span>2 other devices will ask for the new PIN</span>
            </li>
            <li class="step-row" data-done="true">
              <span class="tick"><Check size={13} /></span>
              <span>Notice sent to t••••n@gmail.com</span>
            </li>
          </ul>

          <button
            type="button"
            class="btn btn-line btn-block"
            style={{ "margin-top": "16px" }}
            onClick={() => {
              setStep("password");
              setPassword("");
              setPin("");
              setFirst("");
              setTone("idle");
              setMessage("Four digits. Not the one you just had.");
            }}
          >
            Run it again
          </button>
        </div>
      </Show>
    </div>
  );
}
