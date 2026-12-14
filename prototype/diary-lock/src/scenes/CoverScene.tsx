import { Show, createSignal, onCleanup } from "solid-js";
import { Chip, FaceSheet, Seg } from "../ui";
import { ArrowRight, Book, Clock, FaceId, Lock } from "../icons";

type Mode = "always" | "auto" | "never";

export function CoverScene(props: { next: () => void }) {
  const [open, setOpen] = createSignal(false);
  const [face, setFace] = createSignal<"scan" | "ok" | null>(null);
  const [mode, setMode] = createSignal<Mode>("auto");
  let timers: number[] = [];
  onCleanup(() => timers.forEach(clearTimeout));

  const useFace = () => {
    setFace("scan");
    timers.push(window.setTimeout(() => setFace("ok"), 1100));
    timers.push(
      window.setTimeout(() => {
        setFace(null);
        setOpen(true);
      }, 1850),
    );
  };

  const modeCopy = () => {
    if (mode() === "never") return "No PIN. The book opens with your account alone. This is the one switch that removes the lock.";
    if (mode() === "always") return "Every time you come back to the diary, even after a second. Safest, and the most annoying.";
    return "Locks as soon as the app goes to the background, then five quiet minutes. The default.";
  };

  return (
    <div class="scene">
      <div class="statusbar">
        <span>Tue, 9 Dec</span>
        <span class="signal">
          <FaceId size={13} />
          11:42 pm
        </span>
      </div>

      <div class="cover-stage">
        <div class="book-back" data-open={open()}>
          <p class="label">Tuesday, 9 December</p>
          <div style={{ display: "flex", gap: "6px", "margin-top": "10px" }}>
            <Chip tone="lime">good</Chip>
            <Chip>2 min read</Chip>
          </div>
          <h3 class="serif" style={{ "font-size": "25px", "margin-top": "14px" }}>
            Two hours on one proof
          </h3>
          <p class="fine" style={{ "margin-top": "10px", "font-size": "12.5px", "line-height": "1.7" }}>
            Sat with the limits chapter again. Wrote the proof three times, the third one finally
            clicked. Papa asked why I was smiling at a notebook.
          </p>
          <button type="button" class="btn btn-lime btn-block" style={{ "margin-top": "auto" }}>
            Continue writing
            <ArrowRight size={16} />
          </button>
          <p class="fine" style={{ "margin-top": "10px", "text-align": "center" }}>
            Opened with Face ID · stays open 5 minutes
          </p>
        </div>

        <div class="book-cover" data-open={open()}>
          <span class="spine-rule" aria-hidden="true" />
          <div class="cover-top">
            <Chip tone="lime">
              <Lock size={11} /> Locked
            </Chip>
            <span class="label">184 pages</span>
          </div>
          <div class="cover-title">
            <p class="eyebrow">BlackStudy · private</p>
            <h3 class="serif" style={{ "font-size": "34px" }}>My Diary</h3>
            <p class="fine" style={{ "max-width": "24ch" }}>
              Every page stays inside this book until you say otherwise.
            </p>
          </div>
          <div class="cover-meta">
            <span class="label">2026</span>
            <span class="label">last page 2 h ago</span>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", "flex-direction": "column", gap: "9px" }}>
        <button type="button" class="btn btn-lime btn-block" onClick={props.next}>
          <Lock size={16} /> Open with PIN
        </button>
        <button type="button" class="btn btn-line btn-block" onClick={useFace}>
          <FaceId size={17} /> Use Face ID
        </button>
        <p class="fine" style={{ "text-align": "center", "margin-top": "4px" }}>
          Last opened 2 hours ago · this phone
        </p>
      </div>

      <div class="card-flat" style={{ "margin-top": "18px", display: "flex", "flex-direction": "column", gap: "9px" }}>
        <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center" }}>
          <span class="label">Lock</span>
          <span class="label" style={{ display: "inline-flex", gap: "5px", "align-items": "center" }}>
            <Clock size={11} /> auto
          </span>
        </div>
        <Seg
          value={mode()}
          onChange={setMode}
          label="Lock timing"
          options={[
            { value: "always", label: "Every time" },
            { value: "auto", label: "5 min" },
            { value: "never", label: "Never" },
          ]}
        />
        <p class="fine" style={{ "font-size": "11px" }}>{modeCopy()}</p>
      </div>

      <Show when={face()}>
        {(state) => <FaceSheet state={state()} onCancel={() => setFace(null)} />}
      </Show>

      <div style={{ "margin-top": "auto", "padding-top": "14px", display: "flex", gap: "6px", "align-items": "center", color: "var(--muted)" }}>
        <Book size={13} />
        <span class="fine" style={{ "font-size": "11px" }}>
          Cover art is yours. The lock is not decoration.
        </span>
      </div>
    </div>
  );
}
