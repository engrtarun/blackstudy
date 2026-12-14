import { Show, createSignal, onCleanup } from "solid-js";
import { Chip, PinPad, SuccessMark } from "../ui";
import { pinIssue } from "../pin";
import { ArrowRight, Lock, Shield, Warning } from "../icons";

type Step = "ask" | "enter" | "confirm" | "done" | "skipped";

export function SetupScene() {
  const [step, setStep] = createSignal<Step>("ask");
  const [pin, setPin] = createSignal("");
  const [first, setFirst] = createSignal("");
  const [message, setMessage] = createSignal("Choose four digits only you would pick.");
  const [tone, setTone] = createSignal<"idle" | "error" | "ok">("idle");
  const [shakeKey, setShakeKey] = createSignal(0);
  let resetTimer: number | undefined;
  onCleanup(() => clearTimeout(resetTimer));

  const fail = (text: string) => {
    setTone("error");
    setMessage(text);
    setShakeKey((key) => key + 1);
    clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => setPin(""), 320);
  };

  const submit = (value: string) => {
    if (step() === "enter") {
      const issue = pinIssue(value);
      if (issue) {
        fail(issue);
        return;
      }
      setFirst(value);
      setPin("");
      setTone("idle");
      setMessage("Type the same four digits again.");
      setStep("confirm");
      return;
    }

    if (value !== first()) {
      setPin("");
      setFirst("");
      setStep("enter");
      setTone("error");
      setMessage("Those didn't match. Start again — nothing was saved.");
      setShakeKey((key) => key + 1);
      return;
    }

    setStep("done");
  };

  return (
    <div class="scene">
      <div class="statusbar">
        <span>
          My Diary <span style={{ color: "var(--muted)" }}>·</span> settings
        </span>
        <span>5 pages · day 5</span>
      </div>

      <Show when={step() === "ask"}>
        <div class="scene-head" style={{ "margin-top": "8px" }}>
          <p class="eyebrow">Day five</p>
          <h2 class="serif">Lock your diary?</h2>
          <p>
            You have written five pages. A four-digit PIN keeps them closed when your phone is
            already open in someone else&rsquo;s hand.
          </p>
        </div>

        <div style={{ display: "flex", gap: "6px", "margin": "16px 0" }}>
          <Chip tone="lime">5 pages</Chip>
          <Chip>3 days in a row</Chip>
          <Chip>only you</Chip>
        </div>

        <div class="notice" style={{ "margin-bottom": "14px" }}>
          <Shield size={15} />
          <span>
            <strong>If you forget the PIN,</strong> your account password plus a code sent to your
            email makes a new one. You keep every page. Nobody can read the old digits back,
            including us.
          </span>
        </div>

        <div style={{ "margin-top": "18px", display: "flex", "flex-direction": "column", gap: "8px" }}>
          <button type="button" class="btn btn-lime btn-block" onClick={() => setStep("enter")}>
            <Lock size={16} /> Set a 4-digit PIN
          </button>
          <button type="button" class="btn btn-line btn-block" onClick={() => setStep("skipped")}>
            Not now
          </button>
          <p class="fine" style={{ "text-align": "center", "font-size": "11px" }}>
            You can set it later from Diary settings. Nothing is lost by waiting.
          </p>
        </div>
      </Show>

      <Show when={step() === "enter" || step() === "confirm"}>
        <div class="scene-head" style={{ "margin-bottom": "10px" }}>
          <p class="eyebrow">{step() === "enter" ? "Step 1 of 2" : "Step 2 of 2"}</p>
          <h2 class="serif">{step() === "enter" ? "Choose your PIN" : "Type it once more"}</h2>
        </div>

        <div class="stepper" aria-hidden="true">
          <i data-on="true" />
          <i data-on={step() === "confirm"} />
        </div>

        <PinPad
          label={step() === "enter" ? "New PIN" : "Confirm PIN"}
          value={pin()}
          onInput={setPin}
          onComplete={submit}
          message={message()}
          tone={tone()}
          shakeKey={shakeKey()}
          footer={
            <div style={{ display: "flex", gap: "6px", "justify-content": "center", "margin-top": "2px", "flex-wrap": "wrap" }}>
              <button
                type="button"
                class="chip"
                onClick={() => {
                  setPin("1111");
                  submit("1111");
                }}
              >
                Try a weak PIN
              </button>
              <button
                type="button"
                class="chip chip-lime"
                onClick={() => {
                  setPin("4826");
                  submit("4826");
                }}
              >
                Use 4826
              </button>
            </div>
          }
        />

        <button
          type="button"
          class="btn-ghost"
          style={{ "margin-top": "12px", "align-self": "center" }}
          onClick={() => {
            setPin("");
            setFirst("");
            setStep("ask");
            setMessage("Choose four digits only you would pick.");
            setTone("idle");
          }}
        >
          Back
        </button>
      </Show>

      <Show when={step() === "done"}>
        <div class="pin-block">
          <SuccessMark title="PIN saved">
            <p class="fine" style={{ "max-width": "30ch" }}>
              Stored as a one-way hash. It asks for the digits, never stores them. A reset makes a
              new PIN, it cannot hand back the old one.
            </p>
          </SuccessMark>

          <div class="card-flat" style={{ "margin-top": "6px", display: "flex", "flex-direction": "column", gap: "8px" }}>
            <p class="label">What changed</p>
            <div class="rule-row">
              <span class="fine">Locked book</span>
              <span class="mono" style={{ "font-size": "11px" }}>on</span>
            </div>
            <div class="rule-row">
              <span class="fine">Face ID</span>
              <span class="mono" style={{ "font-size": "11px" }}>offers next open</span>
            </div>
            <div class="rule-row">
              <span class="fine">Existing AI connections</span>
              <span class="mono" style={{ "font-size": "11px" }}>must ask again</span>
            </div>
          </div>

          <button
            type="button"
            class="btn btn-lime btn-block"
            style={{ "margin-top": "12px" }}
            onClick={() => {
              setStep("ask");
              setPin("");
              setFirst("");
              setTone("idle");
              setMessage("Choose four digits only you would pick.");
            }}
          >
            See the prompt again <ArrowRight size={16} />
          </button>
        </div>
      </Show>

      <Show when={step() === "skipped"}>
        <div class="pin-block">
          <div class="scene-head">
            <p class="eyebrow">No PIN</p>
            <h2 class="serif">Your diary still needs your password</h2>
            <p>That is a real lock, just a slower one. The PIN only makes it fast and local.</p>
          </div>

          <div class="notice" data-tone="warn">
            <Warning size={15} />
            <span>
              Without a PIN, anyone holding your unlocked phone and a saved session can open the
              book. We ask once more after ten pages, then stop asking.
            </span>
          </div>

          <button type="button" class="btn btn-lime btn-block" onClick={() => setStep("ask")}>
            Set a PIN after all
          </button>
        </div>
      </Show>
    </div>
  );
}
