import { For, Show, createSignal, onCleanup } from "solid-js";
import { Chip, Seg } from "../ui";
import { Check, Clock, Lock, Shield, Warning, X } from "../icons";

type Policy = "reset" | "reveal";
type ResetStage = "idle" | "confirm" | "sent";

type UserRow = {
  handle: string;
  name: string;
  plan: string;
  pin: string | null;
  setOn: string;
  changes: number;
  fails: number;
  last: string;
  devices: number;
  auto: string;
  locked?: string;
};

const USERS: UserRow[] = [
  { handle: "@tarun", name: "Tarun Kumar", plan: "Vedixa Unlock", pin: "4826", setOn: "12 Nov", changes: 3, fails: 2, last: "Pixel 8 · 2 h ago", devices: 2, auto: "5 min" },
  { handle: "@aarti", name: "Aarti Sharma", plan: "Free", pin: null, setOn: "—", changes: 0, fails: 0, last: "iPhone 13 · 1 d ago", devices: 1, auto: "—" },
  { handle: "@rohit", name: "Rohit Verma", plan: "Max", pin: "9031", setOn: "3 Dec", changes: 1, fails: 0, last: "OnePlus 12 · 20 m ago", devices: 3, auto: "5 min" },
  { handle: "@sana", name: "Sana Khan", plan: "Pro", pin: "6157", setOn: "28 Nov", changes: 2, fails: 5, last: "Redmi Note · 4 h ago", devices: 1, auto: "Every time", locked: "10 m" },
  { handle: "@dev", name: "Dev Patel", plan: "Free", pin: null, setOn: "—", changes: 0, fails: 0, last: "Nothing yet", devices: 1, auto: "—" },
];

export function AdminScene() {
  const [selected, setSelected] = createSignal(0);
  const [policy, setPolicy] = createSignal<Policy>("reset");
  const [dialog, setDialog] = createSignal<"auth" | "shown" | null>(null);
  const [adminPassword, setAdminPassword] = createSignal("");
  const [reason, setReason] = createSignal("");
  const [left, setLeft] = createSignal(60);
  const [resetStage, setResetStage] = createSignal<ResetStage>("idle");

  let ticker: number | undefined;
  onCleanup(() => clearInterval(ticker));

  const user = () => USERS[selected()];

  const pick = (index: number) => {
    setSelected(index);
    setResetStage("idle");
    setDialog(null);
    setAdminPassword("");
    setReason("");
  };

  const openReveal = () => {
    setDialog("auth");
    setAdminPassword("");
    setReason("");
  };

  const showDigits = () => {
    setDialog("shown");
    setLeft(60);
    clearInterval(ticker);
    ticker = window.setInterval(() => {
      setLeft((value) => {
        if (value <= 1) {
          clearInterval(ticker);
          setDialog(null);
          return 60;
        }
        return value - 1;
      });
    }, 1000);
  };

  const closeDialog = () => {
    clearInterval(ticker);
    setDialog(null);
  };

  return (
    <div class="scene">
      <div class="admin-head">
        <div>
          <p class="eyebrow">Admin · privacy</p>
          <h2 class="serif" style={{ "font-size": "26px", "margin-top": "6px" }}>
            Diary locks
          </h2>
          <p class="label" style={{ "margin-top": "5px" }}>
            1,204 accounts · 731 with a PIN · 12 resets this week
          </p>
        </div>
        <div class="policy">
          <p class="label">Support policy</p>
          <Seg
            value={policy()}
            onChange={(value) => {
              setPolicy(value);
              setDialog(null);
            }}
            label="Support policy"
            options={[
              { value: "reset", label: "Reset only" },
              { value: "reveal", label: "Reveal PIN" },
            ]}
          />
          <p>
            {policy() === "reset"
              ? "A stolen admin session can reset a PIN. It cannot read a page."
              : "A stolen admin session can read every diary in this table."}
          </p>
        </div>
      </div>

      <div class="admin">
        <div>
          <div class="tablewrap">
            <table class="dtable">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>PIN</th>
                  <th>Tries</th>
                  <th>Last device</th>
                </tr>
              </thead>
              <tbody>
                <For each={USERS}>
                  {(row, index) => (
                    <tr onClick={() => pick(index())} data-on={selected() === index()}>
                      <td>
                        <button
                          type="button"
                          class="who"
                          style={{ "text-align": "left" }}
                          onClick={() => pick(index())}
                        >
                          <b>{row.handle}</b>
                          <span>{row.name}</span>
                        </button>
                      </td>
                      <td>
                        <Show when={row.pin} fallback={<Chip>None</Chip>}>
                          <Chip tone="lime">Set</Chip>
                        </Show>
                      </td>
                      <td class="mono" style={{ "font-size": "10.5px", color: row.fails >= 5 ? "var(--warn)" : "var(--muted)" }}>
                        {row.fails}
                        {row.locked ? ` · ${row.locked}` : ""}
                      </td>
                      <td class="mono last-device" style={{ "font-size": "10.5px", color: "var(--muted)" }} title={row.last}>
                        {row.last}
                      </td>
                    </tr>
                  )}
                </For>
              </tbody>
            </table>
          </div>

          <Show when={policy() === "reveal"}>
            <div class="notice" data-tone="warn" style={{ "margin-top": "12px" }}>
              <Warning size={15} />
              <span>
                <strong>Reveal mode is on.</strong> Every reveal needs your admin password and a
                written reason, emails the user within seconds, and is kept in the audit log
                forever. It cannot be switched off retroactively.
              </span>
            </div>
          </Show>
        </div>

        <div class="detail">
          <div style={{ display: "flex", "justify-content": "space-between", "gap": "10px", "align-items": "flex-start" }}>
            <div>
              <p style={{ "font-size": "14px", "font-weight": "500" }}>{user().handle}</p>
              <p class="fine" style={{ "font-size": "11px" }}>{user().name}</p>
            </div>
            <Chip>{user().plan}</Chip>
          </div>

          <hr class="hair" />

          <Show
            when={user().pin}
            fallback={
              <div class="notice">
                <Shield size={15} />
                <span>
                  <strong>No PIN set.</strong> This account opens with the password only. Invite
                  them to set one after their fifth page.
                </span>
              </div>
            }
          >
            <div style={{ display: "flex", gap: "9px", "align-items": "flex-start" }}>
              <Lock size={16} />
              <div>
                <p style={{ "font-size": "13px" }}>
                  {policy() === "reveal" ? "PIN set · 4 digits" : "PIN set · hidden"}
                </p>
                <p class="fine" style={{ "font-size": "11px", "margin-top": "2px" }}>
                  Changed {user().changes} {user().changes === 1 ? "time" : "times"} · never shown to
                  support by default
                </p>
              </div>
            </div>

            <div class="metric-grid">
              <div class="metric">
                <span class="label">Set on</span>
                <b>{user().setOn}</b>
              </div>
              <div class="metric">
                <span class="label">Failed tries</span>
                <b style={{ color: user().fails >= 5 ? "var(--warn)" : "var(--paper)" }}>
                  {user().fails}
                  {user().locked ? " · locked" : ""}
                </b>
              </div>
              <div class="metric">
                <span class="label">Devices</span>
                <b>{user().devices}</b>
              </div>
              <div class="metric">
                <span class="label">Auto-lock</span>
                <b>{user().auto}</b>
              </div>
            </div>

            <p class="fine only-mobile" style={{ "font-size": "10.5px", "margin-top": "-6px" }}>
              Last opened on {user().last}
            </p>

            <Show when={resetStage() === "idle"}>
              <div style={{ display: "flex", "flex-direction": "column", gap: "7px" }}>
                <button type="button" class="btn btn-line btn-sm" onClick={() => setResetStage("confirm")}>
                  Force a reset
                </button>
                <Show when={policy() === "reveal"}>
                  <button type="button" class="btn btn-danger btn-sm" onClick={openReveal}>
                    Reveal the digits
                  </button>
                </Show>
              </div>
            </Show>

            <Show when={resetStage() === "confirm"}>
              <div class="card-flat" style={{ display: "flex", "flex-direction": "column", gap: "8px" }}>
                <p style={{ "font-size": "12.5px" }}>
                  Reset {user().handle}&rsquo;s PIN?
                </p>
                <p class="fine" style={{ "font-size": "11px" }}>
                  They keep every page. Diary stays locked until they set a new PIN with their
                  password and an email code.
                </p>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button type="button" class="btn btn-lime btn-sm" onClick={() => setResetStage("sent")}>
                    Send reset
                  </button>
                  <button type="button" class="btn btn-line btn-sm" onClick={() => setResetStage("idle")}>
                    Cancel
                  </button>
                </div>
              </div>
            </Show>

            <Show when={resetStage() === "sent"}>
              <div class="notice">
                <Check size={15} />
                <span>
                  <strong>Reset sent.</strong> {user().handle} must set a new PIN. The old one already
                  stopped working. They were emailed.
                </span>
              </div>
            </Show>
          </Show>

          <hr class="hair" />

          <div>
            <p class="label" style={{ "margin-bottom": "8px" }}>
              Their unlock log
            </p>
            <ul class="audit">
              <li>
                <span>Opened · this phone</span>
                <span>today, 11:32 pm</span>
              </li>
              <li>
                <span>PIN failed × {user().fails}</span>
                <span>today, 11:02 pm</span>
              </li>
              <li>
                <span>PIN changed</span>
                <span>{user().setOn}</span>
              </li>
              <Show when={resetStage() === "sent"}>
                <li>
                  <span style={{ color: "var(--lime)" }}>Reset by @admin</span>
                  <span>just now</span>
                </li>
              </Show>
            </ul>
            <p class="fine" style={{ "margin-top": "8px", "font-size": "10.5px" }}>
              The same log is visible to the user. Hiding it would defeat the point.
            </p>
          </div>
        </div>
      </div>

      <Show when={dialog()}>
        <div class="overlay" onClick={closeDialog}>
          <div class="dialog" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
            <Show
              when={dialog() === "auth"}
              fallback={
                <>
                  <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center" }}>
                    <p class="label">PIN · {user().handle}</p>
                    <button type="button" aria-label="Close" onClick={closeDialog}>
                      <X size={16} />
                    </button>
                  </div>
                  <div class="reveal-digits" aria-label={`PIN ${user().pin?.split("").join(" ")}`}>
                    <For each={user().pin?.split("") ?? []}>{(digit) => <span>{digit}</span>}</For>
                  </div>
                  <div class="notice" data-tone="warn">
                    <Warning size={15} />
                    <span>
                      <strong>Visible for {left()}s.</strong> {user().handle} was emailed the moment
                      you pressed reveal. This row is in your audit log.
                    </span>
                  </div>
                  <p class="fine" style={{ "font-size": "11px" }}>
                    Reason: {reason()}. Admin: @tarun. IP and device are recorded.
                  </p>
                  <button type="button" class="btn btn-line btn-block" onClick={closeDialog}>
                    Done
                  </button>
                </>
              }
            >
              <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center" }}>
                <p class="label">Danger · reveal PIN</p>
                <button type="button" aria-label="Close" onClick={closeDialog}>
                  <X size={16} />
                </button>
              </div>

              <p class="serif" style={{ "font-size": "20px", "line-height": "1.2" }}>
                Reveal {user().handle}&rsquo;s PIN?
              </p>
              <p class="fine" style={{ "font-size": "11.5px" }}>
                The user is emailed within seconds. The reveal stays in the audit log forever and
                cannot be undone.
              </p>

              <label class="field">
                <span>Your admin password</span>
                <input
                  class="input"
                  type="password"
                  value={adminPassword()}
                  onInput={(event) => setAdminPassword(event.currentTarget.value)}
                  placeholder="Re-authenticate"
                  autocomplete="current-password"
                />
              </label>

              <label class="field">
                <span>Reason</span>
                <select
                  class="input"
                  value={reason()}
                  onChange={(event) => setReason(event.currentTarget.value)}
                >
                  <option value="">Choose one</option>
                  <option value="Support call: user asked us to check">Support call: user asked us to check</option>
                  <option value="Legal request">Legal request</option>
                  <option value="Security investigation">Security investigation</option>
                </select>
              </label>

              <div style={{ display: "flex", gap: "6px" }}>
                <button
                  type="button"
                  class="btn btn-danger btn-sm"
                  style={{ flex: "1" }}
                  disabled={adminPassword().length < 8 || !reason()}
                  onClick={showDigits}
                >
                  Reveal for 60 seconds
                </button>
                <button type="button" class="btn btn-line btn-sm" onClick={closeDialog}>
                  Cancel
                </button>
              </div>

              <p class="fine" style={{ "font-size": "10.5px" }}>
                Prototype: any 8+ characters works. Real build re-checks the password server-side.
              </p>
            </Show>
          </div>
        </div>
      </Show>

      <div style={{ "margin-top": "auto", "padding-top": "14px", display: "flex", gap: "6px", "align-items": "center" }}>
        <Clock size={12} />
        <span class="fine" style={{ "font-size": "10.5px" }}>
          Reset-only is the default because support tickets never need the digits, only a way back
          in.
        </span>
      </div>
    </div>
  );
}
