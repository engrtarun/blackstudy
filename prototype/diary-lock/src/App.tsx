import { For, Show, createEffect, createSignal, onCleanup, onMount, type JSX } from "solid-js";
import { CoverScene } from "./scenes/CoverScene";
import { PinScene } from "./scenes/PinScene";
import { SetupScene } from "./scenes/SetupScene";
import { ChangeScene } from "./scenes/ChangeScene";
import { RecoverScene } from "./scenes/RecoverScene";
import { McpScene } from "./scenes/McpScene";
import { AdminScene } from "./scenes/AdminScene";
import { PagesScene } from "./scenes/PagesScene";
import { ArrowRight, Check, ChevronLeft, ChevronRight } from "./icons";

type Chapter = {
  id: string;
  n: string;
  title: string;
  shape: "phone" | "wide";
  quote: string;
  notes: string[];
  rules: [string, string][];
  compare?: { now: string[]; next: string[] };
  render: (nav: { next: () => void }) => JSX.Element;
};

const CHAPTERS: Chapter[] = [
  {
    id: "cover",
    n: "01",
    title: "The closed book",
    shape: "phone",
    quote: "Main day one pe PIN nahi daalna chahta. Pehle likhna hai, phir lock.",
    notes: [
      "PIN optional hai. Paanch page ke baad ek baar poochho, phir chhod do. Day-one prompt log skip kar dete hain.",
      "Default auto-lock: app background mein jaate hi. Phone kisi ke haath mein ho to diary band mile.",
      "Cover pe ek hi lime action. Baaki sab quiet — koi streak, koi badge, koi upsell nahi.",
    ],
    rules: [
      ["Auto-lock", "5 min"],
      ["Face ID", "after 3 days"],
      ["Reset", "password + code"],
    ],
    render: (nav) => <CoverScene next={nav.next} />,
  },
  {
    id: "pin",
    n: "02",
    title: "Four digits, five tries",
    shape: "phone",
    quote: "Galat PIN pe mujhe darana nahi, rasta dikhana hai.",
    notes: [
      "Paanch free tries. Uske baad 30s, 2m, 10m. Ginti server pe hoti hai, cookie clear karne se reset nahi.",
      "Har screen pe &lsquo;use password instead&rsquo; dikhta hai. Lockout kabhi ek page delete nahi karta.",
      "Galti pe dots shake hote hain aur baaki tries saaf likhi hoti hain. Kuch flash nahi hota.",
    ],
    rules: [
      ["Free tries", "5"],
      ["Cooldowns", "30s · 2m · 10m"],
      ["After 10", "password"],
      ["Wipe", "never"],
    ],
    render: () => <PinScene />,
  },
  {
    id: "setup",
    n: "03",
    title: "Set it on day five",
    shape: "phone",
    quote: "PIN bhool gaya to do saal ki diary jaayegi? Ye pehle batao.",
    notes: [
      "Setup pe hi sach: hum PIN wapas nahi dikha sakte, naya bana sakte hain. Baad mein surprise nahi.",
      "Weak PIN wajah ke saath reject karo, rule ke saath nahi: 1111, 1234, 2580, saal — sab batao.",
      "Recovery ka wada wahin: password + 6-digit email code. Ek bhi page nahi jaata.",
    ],
    rules: [
      ["Length", "4 digits"],
      ["Blocked", "runs · keypad lines · years"],
      ["Reuse", "last 3"],
      ["Input", "numeric"],
    ],
    render: () => <SetupScene />,
  },
  {
    id: "change",
    n: "04",
    title: "Change it with a password",
    shape: "phone",
    quote: "PIN badalna hai. Password phir se kyun? Theek hai, par wajah batao.",
    notes: [
      "Password pehle — step-up hai, formality nahi. PIN leak ho jaye to bhi account safe rehta hai.",
      "Change karte hi saare AI grants cancel, doosre devices ko naya PIN maangna padega.",
      "Screen pe sach likho: &lsquo;3 AI connections sign out honge.&rsquo; Surprise mat rakho.",
    ],
    rules: [
      ["Step-up", "account password"],
      ["New PIN", "≠ last 3"],
      ["Grants", "all revoked"],
      ["Notice", "email"],
    ],
    render: () => <ChangeScene />,
  },
  {
    id: "recover",
    n: "05",
    title: "When you forget everything",
    shape: "phone",
    quote: "Password bhool gaya. Ab to phase gaya.",
    notes: [
      "Ek hi root: verified email. PIN reset aur password reset dono wahin se — warna do jagah se account khulega.",
      "6-digit code, 10 minute, single use, 5 tries. Aakhir mein saare sessions out.",
      "Naya PIN set hone tak diary khulti hi nahi. Koi skip nahi.",
    ],
    rules: [
      ["Code", "6 digits"],
      ["Valid", "10 min"],
      ["Tries", "5"],
      ["Sessions", "all revoked"],
    ],
    render: () => <RecoverScene />,
  },
  {
    id: "mcp",
    n: "06",
    title: "The agent needs your PIN",
    shape: "phone",
    quote: "Mera AI diary padhe — par mere bina nahi.",
    notes: [
      "MCP permission kaafi nahi. Har diary tool pehle pin_required return karta hai, page chhune se pehle.",
      "PIN trusted surface pe type hota hai. Agent ko sirf scoped grant milta hai, digits kabhi nahi.",
      "Agent ke galat PIN us client ko lock karein, tumhe nahi. Do alag counters.",
    ],
    rules: [
      ["Default", "read only"],
      ["Window", "10 min"],
      ["Max", "1 hour"],
      ["Revoke", "any time"],
    ],
    render: () => <McpScene />,
  },
  {
    id: "admin",
    n: "07",
    title: "What support can see",
    shape: "wide",
    quote: "Support mera PIN dekh sakta hai? Toh PIN ka matlab kya?",
    notes: [
      "Reset-only: admin ko set/not-set, last change aur tries dikhte hain. Digits kabhi nahi.",
      "Reveal chahiye to: admin password, wajah, user ko turant email, permanent log. Default off.",
      "Jo bhi policy ho, user apne log mein dekhe ki uski diary kab aur kahan se khuli.",
    ],
    rules: [
      ["Default", "reset only"],
      ["Reveal", "re-auth + reason"],
      ["User", "emailed instantly"],
      ["Log", "kept forever"],
    ],
    render: () => <AdminScene />,
  },
  {
    id: "pages",
    n: "08",
    title: "A book, not a list",
    shape: "wide",
    quote: "Search ke baad page number badal jaata hai. Ye book nahi lagti.",
    notes: [
      "Page number banne pe milta hai, list ki position se nahi. Delete = torn out, gap wahi rehta hai.",
      "Search filter karta hai, renumber nahi. Draft ka number hi nahi hota — seal karne pe milta hai.",
      "Arrange mein drag, checkbox, insert, undo. Keyboard ke liye arrows bhi hain.",
    ],
    rules: [
      ["Number", "assigned at seal"],
      ["Torn out", "30 days"],
      ["Undo", "8 s + history"],
      ["Order", "separate from no."],
    ],
    compare: {
      now: ["Page 184, 183, 182…", "search &lsquo;chem&rsquo; → 12 Dec becomes 41", "delete → sab renumber"],
      next: ["181, 182, 183…", "search → 182 hi rehta hai", "torn out → gap, same no."],
    },
    render: () => <PagesScene />,
  },
];

const DECISIONS = [
  {
    id: "admin",
    n: "01 · Admin",
    title: "Support ko PIN dikhe?",
    body: "Agar admin digits dekh sakta hai, to admin session chori hone ka matlab har diary. Reset-only wahi kaam karta hai, bina us risk ke.",
    options: [
      { value: "reset", label: "Reset only" },
      { value: "reveal", label: "Reveal, fully audited" },
      { value: "user", label: "User chooses per account" },
    ],
  },
  {
    id: "lock",
    n: "02 · Lock",
    title: "Default kab lock ho?",
    body: "Har baar lock safest hai, par log PIN enter karna chhod dete hain. 5 minute idle wala balance hai.",
    options: [
      { value: "idle", label: "5 min idle" },
      { value: "always", label: "Every open" },
      { value: "never", label: "Never, password only" },
    ],
  },
  {
    id: "length",
    n: "03 · Length",
    title: "4 digits ya 6?",
    body: "4 digits phone pe tez hai aur biometric ke saath kaafi hai. 6 digits tab jab browser-only chahiye, bina fingerprint ke.",
    options: [
      { value: "four", label: "4 digits + biometric" },
      { value: "six", label: "6 digits" },
      { value: "password", label: "Password only" },
    ],
  },
];

export function App() {
  const [index, setIndex] = createSignal(0);
  const [answers, setAnswers] = createSignal<Record<string, string>>({
    admin: "reset",
    lock: "idle",
    length: "four",
  });

  const chapter = () => CHAPTERS[index()];
  const go = (delta: number) => {
    setIndex((value) => Math.max(0, Math.min(CHAPTERS.length - 1, value + delta)));
  };

  let railNav: HTMLElement | undefined;
  createEffect(() => {
    index();
    if (!railNav) return;
    const active = railNav.querySelector<HTMLElement>('.rail-item[data-on="true"]');
    if (!active || railNav.scrollWidth <= railNav.clientWidth + 2) return;
    const activeBox = active.getBoundingClientRect();
    const navBox = railNav.getBoundingClientRect();
    const target =
      railNav.scrollLeft + (activeBox.left - navBox.left) - (navBox.width - activeBox.width) / 2;
    railNav.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  });

  onMount(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    onCleanup(() => window.removeEventListener("keydown", onKey));
  });

  const choose = (id: string, value: string) => {
    setAnswers((current) => ({ ...current, [id]: value }));
  };

  return (
    <div class="shell">
      <header class="masthead">
        <div>
          <p class="eyebrow">Prototype · 13 December 2026</p>
          <h1 class="serif">A diary that locks like a book, and pages that stay put.</h1>
          <p>
            Eight clickable screens. The PIN rules, the MCP step-up, what support can see, and the
            page manager that should replace today&rsquo;s flat list. Type the digits, break it,
            drag a page.
          </p>
        </div>
        <div class="masthead-meta">
          <span>8 flows</span>
          <span class="dotsep" />
          <span>SolidJS</span>
          <span class="dotsep" />
          <span>no backend</span>
        </div>
      </header>

      <nav class="rail" aria-label="Chapters" ref={railNav}>
        <p class="eyebrow rail-label">Chapters</p>
        <For each={CHAPTERS}>
          {(item, itemIndex) => (
            <button
              type="button"
              class="rail-item"
              data-on={index() === itemIndex()}
              aria-current={index() === itemIndex() ? "step" : undefined}
              onClick={() => setIndex(itemIndex())}
            >
              <span class="n">{item.n}</span>
              <span class="t">{item.title}</span>
            </button>
          )}
        </For>
      </nav>

      <main class="stage">
        <div class="device" data-wide={chapter().shape === "wide"}>
          <div class="screen">{chapter().render({ next: () => setIndex(1) })}</div>
        </div>
      </main>

      <aside class="notes">
        <div class="note-block">
          <p class="eyebrow">
            {chapter().n} / 08 · {chapter().shape === "wide" ? "admin" : "member"}
          </p>
          <h2 class="serif" style={{ "font-size": "22px" }}>{chapter().title}</h2>
        </div>

        <p class="note-quote">
          &ldquo;{chapter().quote}&rdquo;
          <small>as a user, in their words</small>
        </p>

        <div class="note-block">
          <p class="eyebrow">Why this</p>
          <ul class="note-list">
            <For each={chapter().notes}>
              {(note) => <li innerHTML={note} />}
            </For>
          </ul>
        </div>

        <div class="note-block">
          <p class="eyebrow">Rules</p>
          <div class="rules">
            <For each={chapter().rules}>
              {([label, value]) => (
                <div class="rule-row">
                  <span>{label}</span>
                  <span>{value}</span>
                </div>
              )}
            </For>
          </div>
        </div>

        <Show when={chapter().compare}>
          {(compare) => (
            <div class="note-block">
              <p class="eyebrow">Today vs this</p>
              <div class="compare">
                <div>
                  <div class="hd">Now</div>
                  <div class="bad">
                    <For each={compare().now}>{(line) => <div innerHTML={line} />}</For>
                  </div>
                </div>
                <div>
                  <div class="hd">Proposed</div>
                  <div class="good">
                    <For each={compare().next}>{(line) => <div innerHTML={line} />}</For>
                  </div>
                </div>
              </div>
            </div>
          )}
        </Show>

        <div style={{ display: "flex", gap: "8px", "align-items": "center" }}>
          <button
            type="button"
            class="btn btn-line btn-sm"
            disabled={index() === 0}
            aria-label="Previous chapter"
            onClick={() => go(-1)}
          >
            <ChevronLeft size={14} />
          </button>
          <Show
            when={index() < CHAPTERS.length - 1}
            fallback={<span class="fine" style={{ "font-size": "11px" }}>That&rsquo;s all eight.</span>}
          >
            <button
              type="button"
              class="next-link"
              style={{ flex: "1" }}
              onClick={() => go(1)}
            >
              <span>
                Next <b>·</b> {CHAPTERS[index() + 1].title}
              </span>
              <ChevronRight size={14} />
            </button>
          </Show>
        </div>

        <p class="fine" style={{ "font-size": "10.5px", "line-height": "1.6" }}>
          Arrow keys move between chapters. Demo PIN <span class="mono">4826</span>, demo code{" "}
          <span class="mono">123456</span>.
        </p>
      </aside>

      <section class="decisions">
        <p class="eyebrow">Open decisions</p>
        <h2 class="serif">Teen cheezein tumhare liye</h2>
        <p>
          Ye prototype kisi cheez ko ship nahi karta. Neeche wale teen faisle product ke hain, aur
          unke bina server-side kaam shuru nahi hona chahiye.
        </p>

        <div class="decision-grid">
          <For each={DECISIONS}>
            {(decision) => (
              <div class="decision">
                <p class="label">{decision.n}</p>
                <h3>{decision.title}</h3>
                <p>{decision.body}</p>
                <div class="choice">
                  <For each={decision.options}>
                    {(option) => (
                      <button
                        type="button"
                        data-on={answers()[decision.id] === option.value}
                        aria-pressed={answers()[decision.id] === option.value}
                        onClick={() => choose(decision.id, option.value)}
                      >
                        {option.label}
                        <Show when={answers()[decision.id] === option.value}>
                          <Check size={13} />
                        </Show>
                      </button>
                    )}
                  </For>
                </div>
              </div>
            )}
          </For>
        </div>

        <p class="fine" style={{ "margin-top": "18px", "font-size": "11px" }}>
          <span class="mono">prototype/diary-lock</span> · SolidJS + Vite · no database, no
          migration, nothing deployed. Asli kaam: migration, server actions, WebAuthn, phir{" "}
          <span class="mono">/diary</span> ka nav.
          <ArrowRight size={12} />
        </p>
      </section>
    </div>
  );
}
