import { Show, createSignal, onCleanup } from "solid-js";
import { Chip, PinPad, Seg } from "../ui";
import { DEMO_PIN, clock } from "../pin";
import { Check, Clock, Lock, Shield, Spark, Warning, X } from "../icons";

type Stage = "request" | "pin" | "granted" | "expired";
type AccessWindow = "short" | "long";

export function McpScene() {
  const [stage, setStage] = createSignal<Stage>("request");
  const [duration, setDuration] = createSignal<AccessWindow>("short");
  const [pin, setPin] = createSignal("");
  const [tone, setTone] = createSignal<"idle" | "error" | "ok">("idle");
  const [message, setMessage] = createSignal("Four digits prove it is you, not the agent.");
  const [shakeKey, setShakeKey] = createSignal(0);
  const [left, setLeft] = createSignal(30);

  let ticker: number | undefined;
  onCleanup(() => clearInterval(ticker));

  const startGrant = () => {
    setLeft(30);
    clearInterval(ticker);
    ticker = window.setInterval(() => {
      setLeft((value) => {
        if (value <= 1) {
          clearInterval(ticker);
          setStage("expired");
          return 0;
        }
        return value - 1;
      });
    }, 1000);
  };

  const approve = (value: string) => {
    if (value === DEMO_PIN) {
      setTone("ok");
      window.setTimeout(() => {
        setStage("granted");
        startGrant();
      }, 420);
      return;
    }
    setTone("error");
    setMessage("Wrong PIN. The agent gets nothing. Your own lockout counter stays at zero.");
    setShakeKey((key) => key + 1);
    window.setTimeout(() => setPin(""), 340);
  };

  const reset = () => {
    clearInterval(ticker);
    setStage("request");
    setPin("");
    setTone("idle");
    setMessage("Four digits prove it is you, not the agent.");
  };

  return (
    <div class="scene">
      <div class="statusbar">
        <span>Creator MCP</span>
        <span style={{ color: "var(--lime)" }}>permission granted</span>
      </div>

      <div class="scene-head">
        <p class="eyebrow">A connected client</p>
        <h2 class="serif">The agent asks for your diary</h2>
        <p>
          Permission alone is not enough. Every diary tool stops at this screen and waits for the
          four digits.
        </p>
      </div>

      <Show when={stage() === "request"}>
        <div class="card" style={{ "margin-top": "16px", display: "flex", "flex-direction": "column", gap: "13px" }}>
          <div class="agent">
            <span class="agent-badge">
              <Spark size={19} />
            </span>
            <div style={{ display: "flex", "flex-direction": "column", gap: "2px" }}>
              <span style={{ "font-size": "13.5px" }}>ChatGPT</span>
              <span class="fine" style={{ "font-size": "11px" }}>
                Creator MCP · connected 3 weeks ago
              </span>
            </div>
          </div>

          <div style={{ display: "flex", "flex-wrap": "wrap", gap: "5px" }}>
            <Chip tone="lime">read</Chip>
            <Chip>no export</Chip>
            <Chip>no delete</Chip>
          </div>

          <p class="label">Tools it is asking for</p>
          <div style={{ display: "flex", "flex-wrap": "wrap", gap: "5px" }}>
            <Chip>diary_search</Chip>
            <Chip>diary_read</Chip>
          </div>

          <div style={{ display: "flex", "flex-direction": "column", gap: "6px" }}>
            <p class="label">Access window</p>
            <Seg
              value={duration()}
              onChange={setDuration}
              label="Access window"
              options={[
                { value: "short", label: "10 minutes" },
                { value: "long", label: "1 hour" },
              ]}
            />
          </div>

          <div style={{ display: "flex", "flex-direction": "column", gap: "7px" }}>
            <button
              type="button"
              class="btn btn-lime btn-block"
              onClick={() => {
                setStage("pin");
                setTone("idle");
                setMessage("Four digits prove it is you, not the agent.");
              }}
            >
              <Lock size={16} /> Approve with PIN
            </button>
            <button type="button" class="btn btn-line btn-block">
              Deny
            </button>
          </div>
        </div>

        <div style={{ "margin-top": "auto", "padding-top": "14px" }}>
          <p class="label" style={{ "margin-bottom": "6px" }}>
            What the agent received instead
          </p>
          <div class="toolcode">
            {'{'}
            {"\n  "}
            <b>"error"</b>: <i>"pin_required"</i>,{"\n  "}
            <b>"grant_id"</b>: <i>"g_8f21"</i>,{"\n  "}
            <b>"message"</b>: <i>"The owner must approve this on their device."</i>
            {"\n}"}
          </div>
          <p class="fine" style={{ "margin-top": "7px", "font-size": "11px" }}>
            No pages, no preview, no count. The tool refuses before it touches the book.
          </p>
        </div>
      </Show>

      <Show when={stage() === "pin"}>
        <div style={{ "margin-top": "10px" }}>
          <PinPad
            label="Your diary PIN"
            value={pin()}
            onInput={setPin}
            onComplete={approve}
            message={message()}
            tone={tone()}
            shakeKey={shakeKey()}
            footer={
              <div style={{ display: "flex", "flex-direction": "column", gap: "8px", "margin-top": "4px" }}>
                <p class="fine" style={{ "text-align": "center", "font-size": "11px" }}>
                  The PIN is typed here, on your screen. It is never sent to the model.
                </p>
                <button type="button" class="btn-ghost" style={{ "align-self": "center" }} onClick={reset}>
                  <X size={14} /> Deny this request
                </button>
              </div>
            }
          />
        </div>
      </Show>

      <Show when={stage() === "granted"}>
        <div style={{ "margin-top": "16px", display: "flex", "flex-direction": "column", gap: "12px", flex: 1 }}>
          <div class="card-flat" style={{ display: "flex", "flex-direction": "column", gap: "10px" }}>
            <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center" }}>
              <span style={{ display: "inline-flex", gap: "7px", "align-items": "center", "font-size": "13px", color: "var(--lime)" }}>
                <Check size={15} /> Granted · read only
              </span>
              <span class="label" style={{ display: "inline-flex", gap: "5px", "align-items": "center" }}>
                <Clock size={11} /> {clock(left())}
              </span>
            </div>
            <div class="countdown" aria-hidden="true">
              <i style={{ transform: `scaleX(${left() / 30})`, transition: "transform 1s linear" }} />
            </div>
            <div class="toolcode" style={{ "font-size": "10px" }}>
              {'{'}
              {"\n  "}
              <b>"grant"</b>: <i>"g_8f21"</i>,{"\n  "}
              <b>"tools"</b>: <i>["diary_search", "diary_read"]</i>,{"\n  "}
              <b>"scope"</b>: <i>"read"</i>,{"\n  "}
              <b>"expires_in"</b>: <i>600</i>,{"\n  "}
              <b>"pin_included"</b>: <i>false</i>
              {"\n}"}
            </div>
          </div>

          <div style={{ display: "flex", gap: "5px", "flex-wrap": "wrap" }}>
            <Chip tone="lime">10 min</Chip>
            <Chip>revocable</Chip>
            <Chip>logged</Chip>
          </div>

          <p class="fine" style={{ "font-size": "11.5px", "line-height": "1.6" }}>
            The agent gets a grant, not the digits. It can read for ten minutes. Nothing it does
            survives your next PIN change.
          </p>

          <div style={{ "margin-top": "auto", display: "flex", "flex-direction": "column", gap: "8px" }}>
            <button type="button" class="btn btn-line btn-block" onClick={() => setStage("expired")}>
              Revoke now
            </button>
            <p class="fine" style={{ "text-align": "center", "font-size": "10.5px" }}>
              Demo clock runs in 30 seconds, the real one is 10 minutes.
            </p>
          </div>
        </div>
      </Show>

      <Show when={stage() === "expired"}>
        <div style={{ "margin-top": "18px", display: "flex", "flex-direction": "column", gap: "12px", flex: 1 }}>
          <div class="notice">
            <Shield size={15} />
            <span>
              <strong>Grant closed.</strong> The agent can still ask again, and will hit the same
              PIN screen. It cannot renew itself.
            </span>
          </div>

          <div class="card-flat">
            <p class="label" style={{ "margin-bottom": "7px" }}>
              If the agent guesses instead
            </p>
            <div class="toolcode">
              {'{'}
              {"\n  "}
              <b>"error"</b>: <i>"agent_locked"</i>,{"\n  "}
              <b>"retry_in"</b>: <i>900</i>,{"\n  "}
              <b>"note"</b>: <i>"3 wrong tries from this client."</i>
              {"\n}"}
            </div>
            <p class="fine" style={{ "margin-top": "8px", "font-size": "11px" }}>
              That locks the client for 15 minutes, not you. Two separate counters, on purpose.
            </p>
          </div>

          <div class="notice" data-tone="warn">
            <Warning size={15} />
            <span>
              <strong>Nothing above this line needs a new permission.</strong> MCP access is
              necessary. The PIN is what makes it insufficient on its own.
            </span>
          </div>

          <button type="button" class="btn btn-lime btn-block" style={{ "margin-top": "auto" }} onClick={reset}>
            Ask again
          </button>
        </div>
      </Show>
    </div>
  );
}
