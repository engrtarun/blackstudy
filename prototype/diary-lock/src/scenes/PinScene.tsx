import { Show, createSignal, onCleanup, type JSX } from "solid-js";
import { PinPad, SuccessMark } from "../ui";
import { DEMO_PIN, FREE_TRIES, clock, cooldownFor } from "../pin";
import { ArrowRight, Eye, EyeOff, Warning } from "../icons";

type Mode = "pin" | "password" | "open";

export function PinScene() {
  const [pin, setPin] = createSignal("");
  const [failures, setFailures] = createSignal(0);
  const [shakeKey, setShakeKey] = createSignal(0);
  const [tone, setTone] = createSignal<"idle" | "error" | "ok">("idle");
  const [message, setMessage] = createSignal<JSX.Element | string>(
    "Enter your PIN to open the book.",
  );
  const [cooldown, setCooldown] = createSignal(0);
  const [mode, setMode] = createSignal<Mode>("pin");
  const [password, setPassword] = createSignal("");
  const [showPassword, setShowPassword] = createSignal(false);
  const [passwordError, setPasswordError] = createSignal("");

  let ticker: number | undefined;
  let clearTimer: number | undefined;
  onCleanup(() => {
    clearInterval(ticker);
    clearTimeout(clearTimer);
  });

  const startCooldown = (seconds: number) => {
    setCooldown(seconds);
    clearInterval(ticker);
    ticker = window.setInterval(() => {
      setCooldown((current) => {
        const next = current - 1;
        if (next <= 0) {
          clearInterval(ticker);
          setTone("idle");
          setMessage("You can try again. Your password still works too.");
          return 0;
        }
        return next;
      });
    }, 100);
  };

  const verify = (value: string) => {
    if (cooldown() > 0) return;

    if (value === DEMO_PIN) {
      setTone("ok");
      setMessage("Opening your book…");
      window.setTimeout(() => setMode("open"), 620);
      return;
    }

    const next = failures() + 1;
    setFailures(next);
    setTone("error");
    setShakeKey((key) => key + 1);

    if (next >= FREE_TRIES) {
      const wait = cooldownFor(next);
      setPin("");
      startCooldown(wait);
      setMessage(
        `Too many tries. ${wait < 60 ? `${wait} seconds` : `${wait / 60} minutes`}, or use your password.`,
      );
      return;
    }

    const left = FREE_TRIES - next;
    setMessage(`That PIN doesn't match. ${left} ${left === 1 ? "try" : "tries"} left.`);
    clearTimeout(clearTimer);
    clearTimer = window.setTimeout(() => setPin(""), 340);
  };

  const signIn = () => {
    if (password().length < 10) {
      setPasswordError("Use at least 10 characters. Your password is the longer way in.");
      return;
    }
    setPasswordError("");
    setMode("open");
  };

  const restart = () => {
    setPin("");
    setFailures(0);
    setTone("idle");
    setMessage("Enter your PIN to open the book.");
    setCooldown(0);
    setMode("pin");
    setPassword("");
    setPasswordError("");
    clearInterval(ticker);
  };

  return (
    <div class="scene">
      <div class="statusbar">
        <span>My Diary</span>
        <span>{mode() === "open" ? "open session" : "locked"}</span>
      </div>

      <Show when={mode() === "open"}>
        <div class="pin-block">
          <SuccessMark title="Your book is open">
            <p class="fine" style={{ "max-width": "29ch" }}>
              It stays open for 5 minutes of activity. Leave the tab, and it closes on its own.
            </p>
          </SuccessMark>
          <div style={{ display: "flex", "flex-direction": "column", gap: "8px", "margin-top": "10px" }}>
            <button type="button" class="btn btn-lime btn-block">
              Go to today&rsquo;s page <ArrowRight size={16} />
            </button>
            <button type="button" class="btn btn-line btn-block" onClick={restart}>
              Lock it again
            </button>
          </div>
        </div>
      </Show>

      <Show when={mode() === "pin"}>
        <div class="scene-head" style={{ "margin-bottom": "16px" }}>
          <p class="eyebrow">Locked book</p>
          <h2 class="serif">Enter your PIN</h2>
          <p>Four digits. Nobody at BlackStudy can read them back to you.</p>
        </div>

        <PinPad
          label="PIN"
          value={pin()}
          onInput={setPin}
          onComplete={verify}
          tone={tone()}
          shakeKey={shakeKey()}
          disabled={cooldown() > 0}
          biometric
          onBiometric={() => setMessage("Face ID is set up on this device. Use it from the cover screen.")}
          message={
            cooldown() > 0
              ? `Too many tries. Try again in ${clock(Math.ceil(cooldown()))} — or use your password.`
              : message()
          }
          footer={
            <div style={{ display: "flex", "flex-direction": "column", gap: "8px", "margin-top": "4px" }}>
              <button
                type="button"
                class="btn-ghost"
                style={{ "align-self": "center", "text-decoration": "underline", "text-underline-offset": "4px" }}
                onClick={() => {
                  setMode("password");
                  setTone("idle");
                  setMessage("Enter your account password.");
                }}
              >
                Forgot your PIN? Use your password
              </button>
            </div>
          }
        />

        <div
          style={{
            display: "flex",
            gap: "6px",
            "justify-content": "center",
            "margin-top": "14px",
            "padding-top": "12px",
            "border-top": "1px solid var(--line)",
            "flex-wrap": "wrap",
          }}
        >
          <button
            type="button"
            class="chip chip-lime"
            onClick={() => {
              setPin(DEMO_PIN);
              verify(DEMO_PIN);
            }}
          >
            Demo PIN {DEMO_PIN}
          </button>
          <button
            type="button"
            class="chip"
            onClick={() => {
              setPin("1234");
              verify("1234");
            }}
          >
            Try a wrong PIN
          </button>
        </div>
        <p class="fine" style={{ "text-align": "center", "font-size": "10px", "margin-top": "7px" }}>
          Prototype: the cooldown runs 10× faster.
        </p>
      </Show>

      <Show when={mode() === "password"}>
        <div class="pin-block">
          <div class="scene-head">
            <p class="eyebrow">Longer way in</p>
            <h2 class="serif">Use your password</h2>
            <p>One session. The PIN stays as it was. This is the door that always works.</p>
          </div>

          <label class="field">
            <span>Account password</span>
            <div class="input-wrap">
              <input
                class="input"
                type={showPassword() ? "text" : "password"}
                value={password()}
                onInput={(event) => setPassword(event.currentTarget.value)}
                placeholder="10+ characters"
                autocomplete="current-password"
                onKeyDown={(event) => event.key === "Enter" && signIn()}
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

          <Show when={passwordError()}>
            <p class="pin-msg" data-tone="error" style={{ "text-align": "left", "min-height": "0" }}>
              {passwordError()}
            </p>
          </Show>

          <button type="button" class="btn btn-lime btn-block" onClick={signIn}>
            Open the diary
          </button>

          <div class="notice">
            <Warning size={14} />
            <span>
              Forgot the password too? <strong>Recover both with an email code.</strong> The next
              chapter walks it end to end.
            </span>
          </div>

          <button type="button" class="btn-ghost" style={{ "align-self": "center" }} onClick={() => setMode("pin")}>
            Back to the PIN pad
          </button>

          <p class="fine" style={{ "text-align": "center", "font-size": "11px" }}>
            Prototype: any 10+ character password works.
          </p>
        </div>
      </Show>
    </div>
  );
}
