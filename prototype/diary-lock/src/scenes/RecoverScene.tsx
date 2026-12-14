import { For, Show, createSignal, onCleanup } from "solid-js";
import { PinPad, SuccessMark } from "../ui";
import { DEMO_OTP, PIN_LENGTH, clock, maskEmail, passwordStrength, pinIssue } from "../pin";
import { Check, Eye, EyeOff, Mail, Warning } from "../icons";

type Step = "email" | "code" | "password" | "pin" | "done";

export function RecoverScene() {
  const [step, setStep] = createSignal<Step>("email");
  const [digits, setDigits] = createSignal(["", "", "", "", "", ""]);
  const [otpError, setOtpError] = createSignal("");
  const [otpTries, setOtpTries] = createSignal(0);
  const [resend, setResend] = createSignal(0);
  const [password, setPassword] = createSignal("");
  const [showPassword, setShowPassword] = createSignal(false);
  const [passwordError, setPasswordError] = createSignal("");
  const [pin, setPin] = createSignal("");
  const [pinPhase, setPinPhase] = createSignal<"enter" | "confirm">("enter");
  const [firstPin, setFirstPin] = createSignal("");
  const [pinMessage, setPinMessage] = createSignal("Choose four new digits.");
  const [pinTone, setPinTone] = createSignal<"idle" | "error" | "ok">("idle");
  const [shakeKey, setShakeKey] = createSignal(0);

  let inputs: HTMLInputElement[] = [];
  let interval: number | undefined;
  let resetTimer: number | undefined;
  onCleanup(() => {
    clearInterval(interval);
    clearTimeout(resetTimer);
  });

  const stepIndex = () => ["email", "code", "password", "pin"].indexOf(step());

  const startResend = () => {
    setResend(30);
    clearInterval(interval);
    interval = window.setInterval(() => {
      setResend((value) => {
        if (value <= 1) {
          clearInterval(interval);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
  };

  const goCode = () => {
    setStep("code");
    startResend();
    window.setTimeout(() => inputs[0]?.focus(), 120);
  };

  const setDigit = (index: number, value: string) => {
    const clean = value.replace(/\D/g, "");
    const next = [...digits()];
    if (!clean) {
      next[index] = "";
      setDigits(next);
      return;
    }
    for (let offset = 0; offset < clean.length && index + offset < 6; offset++) {
      next[index + offset] = clean[offset];
    }
    setDigits(next);
    const focus = Math.min(index + clean.length, 5);
    inputs[focus]?.focus();
    if (next.every(Boolean)) verifyCode(next.join(""));
  };

  const verifyCode = (code: string) => {
    if (code === DEMO_OTP) {
      setOtpError("");
      setStep("password");
      return;
    }
    const tries = otpTries() + 1;
    setOtpTries(tries);
    setDigits(["", "", "", "", "", ""]);
    setOtpError(
      tries >= 5
        ? "That code is done. Send a fresh one."
        : `That code didn't work. ${5 - tries} ${5 - tries === 1 ? "try" : "tries"} left.`,
    );
    inputs[0]?.focus();
  };

  const submitPassword = () => {
    if (password().length < 10) {
      setPasswordError("Ten characters minimum. A short one is not worth the reset.");
      return;
    }
    setPasswordError("");
    setStep("pin");
  };

  const submitPin = (value: string) => {
    if (pinPhase() === "enter") {
      const issue = pinIssue(value);
      if (issue) {
        setPinTone("error");
        setPinMessage(issue);
        setShakeKey((key) => key + 1);
        clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => setPin(""), 320);
        return;
      }
      setFirstPin(value);
      setPin("");
      setPinPhase("confirm");
      setPinTone("idle");
      setPinMessage("Once more, to be sure.");
      return;
    }

    if (value !== firstPin()) {
      setPin("");
      setFirstPin("");
      setPinPhase("enter");
      setPinTone("error");
      setPinMessage("Those didn't match. Start again.");
      setShakeKey((key) => key + 1);
      return;
    }

    setStep("done");
  };

  const strength = () => passwordStrength(password());
  const checklist = [
    { label: "10 characters or more", met: () => password().length >= 10 },
    { label: "One number", met: () => /\d/.test(password()) },
    { label: "One capital letter", met: () => /[A-Z]/.test(password()) },
    { label: "Not your name or handle", met: () => password().length > 0 && !/@|tarun/i.test(password()) },
  ];

  return (
    <div class="scene">
      <div class="statusbar">
        <span>Locked out</span>
        <span>{step() === "done" ? "restored" : `step ${Math.min(stepIndex() + 1, 4)} of 4`}</span>
      </div>

      <div class="stepper" aria-hidden="true">
        <For each={[0, 1, 2, 3]}>
          {(index) => <i data-on={step() !== "done" ? stepIndex() >= index : true} />}
        </For>
      </div>

      <Show when={step() === "email"}>
        <div class="scene-head">
          <p class="eyebrow">Recovery</p>
          <h2 class="serif">One code fixes both</h2>
          <p>
            Forgot the PIN, the password, or both. The email on your account is the only root. A
            code there sets a new password and a new PIN.
          </p>
        </div>

        <div class="card-flat" style={{ "margin": "18px 0", display: "flex", gap: "11px", "align-items": "center" }}>
          <Mail size={18} />
          <div style={{ display: "flex", "flex-direction": "column", gap: "2px" }}>
            <span style={{ "font-size": "13px" }}>{maskEmail("tarungmail@gmail.com")}</span>
            <span class="fine" style={{ "font-size": "11px" }}>the address on this account</span>
          </div>
        </div>

        <div class="notice" style={{ "margin-bottom": "16px" }}>
          <Check size={15} />
          <span>
            <strong>A 6-digit code</strong> works once, for 10 minutes. Five wrong tries and it is
            dead, not the account.
          </span>
        </div>

        <button type="button" class="btn btn-lime btn-block" onClick={goCode}>
          Send the code
        </button>

        <p class="fine" style={{ "text-align": "center", "margin-top": "10px", "font-size": "11px" }}>
          No email? A verified Google sign-in works as the same proof.
        </p>
      </Show>

      <Show when={step() === "code"}>
        <div class="scene-head" style={{ "margin-bottom": "18px" }}>
          <p class="eyebrow">Code sent</p>
          <h2 class="serif">Check your inbox</h2>
          <p>Six digits. The code dies in ten minutes.</p>
        </div>

        <div class="otp" role="group" aria-label="6-digit code">
          <For each={[0, 1, 2, 3, 4, 5]}>
            {(index) => (
              <input
                ref={(element) => (inputs[index] = element)}
                inputmode="numeric"
                autocomplete="one-time-code"
                maxlength={1}
                aria-label={`Digit ${index + 1}`}
                value={digits()[index]}
                onInput={(event) => setDigit(index, event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === "Backspace" && !digits()[index] && index > 0) {
                    event.preventDefault();
                    const next = [...digits()];
                    next[index - 1] = "";
                    setDigits(next);
                    inputs[index - 1]?.focus();
                  }
                }}
              />
            )}
          </For>
        </div>

        <Show when={otpError()}>
          <p class="pin-msg" data-tone="error" style={{ "text-align": "left", "margin-top": "10px", "min-height": "0" }}>
            {otpError()}
          </p>
        </Show>

        <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", "margin-top": "14px" }}>
          <button
            type="button"
            class="btn-ghost"
            disabled={resend() > 0}
            onClick={() => {
              startResend();
              setOtpError("");
              setDigits(["", "", "", "", "", ""]);
            }}
          >
            {resend() > 0 ? `Resend in ${clock(resend())}` : "Send a new code"}
          </button>
          <span class="label">5 tries</span>
        </div>

        <div style={{ "margin-top": "auto", "padding-top": "16px" }}>
          <button
            type="button"
            class="chip chip-lime"
            onClick={() => {
              const next = DEMO_OTP.split("");
              setDigits(next);
              verifyCode(DEMO_OTP);
            }}
          >
            Demo code {DEMO_OTP}
          </button>
        </div>
      </Show>

      <Show when={step() === "password"}>
        <div class="scene-head" style={{ "margin-bottom": "16px" }}>
          <p class="eyebrow">Step 3 · new password</p>
          <h2 class="serif">Set a new password</h2>
          <p>This is the long key. The PIN is the fast one you will use every day.</p>
        </div>

        <label class="field">
          <span>New password</span>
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
              autocomplete="new-password"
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

        <div style={{ "margin-top": "10px" }}>
          <div class="strength" aria-hidden="true">
            <For each={[1, 2, 3, 4]}>{(index) => <i data-on={strength().step >= index} />}</For>
          </div>
          <p class="fine" style={{ "margin-top": "5px" }}>{password() ? strength().label : "Empty"}</p>
        </div>

        <ul class="step-list" style={{ "margin-top": "10px" }}>
          <For each={checklist}>
            {(item) => (
              <li class="step-row" data-done={item.met()}>
                <span class="tick"><Check size={13} /></span>
                <span>{item.label}</span>
              </li>
            )}
          </For>
        </ul>

        <Show when={passwordError()}>
          <p class="pin-msg" data-tone="error" style={{ "text-align": "left", "margin-top": "10px", "min-height": "0" }}>
            {passwordError()}
          </p>
        </Show>

        <div style={{ "margin-top": "14px" }}>
          <button type="button" class="btn btn-lime btn-block" onClick={submitPassword}>
            Save password
          </button>
        </div>
      </Show>

      <Show when={step() === "pin"}>
        <div class="scene-head" style={{ "margin-bottom": "12px" }}>
          <p class="eyebrow">Step 4 · new PIN</p>
          <h2 class="serif">{pinPhase() === "enter" ? "Choose a new PIN" : "Type it again"}</h2>
        </div>

        <PinPad
          label={pinPhase() === "enter" ? "New PIN" : "Confirm PIN"}
          value={pin()}
          onInput={setPin}
          onComplete={submitPin}
          message={pinMessage()}
          tone={pinTone()}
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
          <SuccessMark title="You're back in">
            <p class="fine" style={{ "max-width": "30ch" }}>
              New password, new PIN, and every other session closed. The pages never moved.
            </p>
          </SuccessMark>

          <ul class="step-list" style={{ "margin-top": "10px" }}>
            <li class="step-row" data-done="true">
              <span class="tick"><Check size={13} /></span>
              <span>Password replaced</span>
            </li>
            <li class="step-row" data-done="true">
              <span class="tick"><Check size={13} /></span>
              <span>PIN replaced · the old one is dead</span>
            </li>
            <li class="step-row" data-done="true">
              <span class="tick"><Check size={13} /></span>
              <span>3 other devices signed out</span>
            </li>
            <li class="step-row" data-done="true">
              <span class="tick"><Check size={13} /></span>
              <span>Notice sent to the account email</span>
            </li>
          </ul>

          <button
            type="button"
            class="btn btn-line btn-block"
            style={{ "margin-top": "14px" }}
            onClick={() => {
              setStep("email");
              setDigits(["", "", "", "", "", ""]);
              setPassword("");
              setPin("");
              setFirstPin("");
              setPinPhase("enter");
              setOtpError("");
              setPasswordError("");
              setPinMessage("Choose four new digits.");
              setPinTone("idle");
            }}
          >
            Walk it again
          </button>
        </div>
      </Show>

      <Show when={step() === "email"}>
        <div class="notice" data-tone="warn" style={{ "margin-top": "14px" }}>
          <Warning size={15} />
          <span>
            Support cannot reset this for you. That is the point — no staff member can hand
            themselves your diary.
          </span>
        </div>
      </Show>
    </div>
  );
}
