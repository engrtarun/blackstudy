import { For, Show, createSignal } from "solid-js";
import { Chip, Seg, Toast } from "../ui";
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Grip, Lock, Plus, Trash } from "../icons";

type Status = "sealed" | "draft" | "torn";

type PageRow = {
  id: string;
  no: number | null;
  date: string;
  long: string;
  mood: string;
  title: string;
  body: string;
  tags: string[];
  status: Status;
};

const START: PageRow[] = [
  {
    id: "p179",
    no: 179,
    date: "7 Dec",
    long: "Sunday, 7 December",
    mood: "low",
    title: "The exam I almost skipped",
    body: "Woke up with a headache and told myself I would skip. Reached the gate anyway. The paper had the one theorem I revised at 2 am. Sometimes showing up is the whole trick.",
    tags: ["exam", "limits"],
    status: "sealed",
  },
  {
    id: "p180",
    no: 180,
    date: "8 Dec",
    long: "Monday, 8 December",
    mood: "tough",
    title: "The thing I said at dinner",
    body: "Said it sharper than I meant. She did not reply, which was worse. Tearing this page out does not delete the evening, but I do not want to read it again today.",
    tags: ["home"],
    status: "torn",
  },
  {
    id: "p181",
    no: 181,
    date: "9 Dec",
    long: "Tuesday, 9 December",
    mood: "good",
    title: "Two hours on one proof",
    body: "Sat with the limits chapter again. Wrote the proof three times, the third one finally clicked. Papa asked why I was smiling at a notebook.",
    tags: ["maths", "small win"],
    status: "sealed",
  },
  {
    id: "p182",
    no: 182,
    date: "10 Dec",
    long: "Wednesday, 10 December",
    mood: "ok",
    title: "Chem lab, finally understood",
    body: "Rohit explained the titration with a chai cup and a spoon. Ten minutes of that beat two lectures. Wrote the steps in my own words while they were still warm.",
    tags: ["chem", "rohit"],
    status: "sealed",
  },
  {
    id: "p183",
    no: 183,
    date: "11 Dec",
    long: "Thursday, 11 December",
    mood: "tough",
    title: "Notes from the last row",
    body: "Could not follow the derivation after the second board. Copied it anyway. Tomorrow I will sit closer and ask the stupid question early instead of collecting it.",
    tags: ["class", "resolve"],
    status: "sealed",
  },
  {
    id: "p184",
    no: 184,
    date: "12 Dec",
    long: "Friday, 12 December",
    mood: "good",
    title: "The library at closing time",
    body: "The lights go off row by row, and for a minute the whole hall is quiet enough to hear the fan. Finished the last chapter of the unit there. Walked home without headphones.",
    tags: ["library", "quiet"],
    status: "sealed",
  },
  {
    id: "d185",
    no: null,
    date: "13 Dec",
    long: "Saturday, 13 December",
    mood: "",
    title: "",
    body: "Nothing written yet. A draft saves every few seconds and stays out of the book until you seal it.",
    tags: [],
    status: "draft",
  },
];

const MONTHS = [
  { name: "Sep", count: 2 },
  { name: "Oct", count: 9 },
  { name: "Nov", count: 31 },
  { name: "Dec", count: START.length },
];

export function PagesScene() {
  const [pages, setPages] = createSignal<PageRow[]>(START.map((row) => ({ ...row })));
  const [mode, setMode] = createSignal<"read" | "arrange">("read");
  const [spreadStart, setSpreadStart] = createSignal(START.length - 2);
  const [picked, setPicked] = createSignal<string[]>([]);
  const [dragId, setDragId] = createSignal<string | null>(null);
  const [overId, setOverId] = createSignal<string | null>(null);
  const [toast, setToast] = createSignal<{ text: string; restore: () => void } | null>(null);

  const sealed = () => pages().filter((row) => row.status === "sealed").length;
  const drafts = () => pages().filter((row) => row.status === "draft").length;
  const torn = () => pages().filter((row) => row.status === "torn").length;
  const nextNo = () => Math.max(...pages().map((row) => row.no ?? 0)) + 1;

  const spread = () => {
    const start = Math.max(0, Math.min(spreadStart(), pages().length - 2));
    return pages().slice(start, start + 2);
  };

  const announce = (text: string, previous: PageRow[]) => {
    setToast({ text, restore: () => setPages(previous) });
  };

  const move = (fromId: string, toId: string) => {
    const list = [...pages()];
    const from = list.findIndex((row) => row.id === fromId);
    const to = list.findIndex((row) => row.id === toId);
    if (from < 0 || to < 0 || from === to) return;
    const previous = list.map((row) => ({ ...row }));
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    setPages(list);
    announce(`Moved page ${item.no ?? "draft"} · numbers stayed put`, previous);
  };

  const shift = (id: string, direction: -1 | 1) => {
    const list = [...pages()];
    const index = list.findIndex((row) => row.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= list.length) return;
    const previous = list.map((row) => ({ ...row }));
    [list[index], list[target]] = [list[target], list[index]];
    setPages(list);
    announce("Order changed · no page was renumbered", previous);
  };

  const togglePick = (id: string) => {
    setPicked((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  };

  const tearOut = (ids: string[]) => {
    const previous = pages().map((row) => ({ ...row }));
    setPages(pages().map((row) => (ids.includes(row.id) ? { ...row, status: "torn" as Status } : row)));
    setPicked([]);
    announce(
      ids.length === 1 ? "Page torn out · restorable for 30 days" : `${ids.length} pages torn out · 30 days`,
      previous,
    );
  };

  const restore = (id: string) => {
    const previous = pages().map((row) => ({ ...row }));
    setPages(pages().map((row) => (row.id === id ? { ...row, status: "sealed" as Status } : row)));
    announce("Page restored · same number, same place", previous);
  };

  const seal = (id: string) => {
    const previous = pages().map((row) => ({ ...row }));
    const assigned = nextNo();
    setPages(
      pages().map((row) => (row.id === id ? { ...row, no: assigned, status: "sealed" as Status } : row)),
    );
    announce(`Sealed as page ${assigned} · now part of the book`, previous);
  };

  const insertDraft = (index: number) => {
    const previous = pages().map((row) => ({ ...row }));
    const draft: PageRow = {
      id: `draft-${Date.now()}`,
      no: null,
      date: "13 Dec",
      long: "Saturday, 13 December",
      mood: "",
      title: "",
      body: "Empty draft. It has no page number until you seal it.",
      tags: [],
      status: "draft",
    };
    const list = [...pages()];
    list.splice(index + 1, 0, draft);
    setPages(list);
    announce("Draft inserted · a page number comes at sealing time", previous);
  };

  return (
    <div class="scene">
      <div class="book-top">
        <div>
          <p class="eyebrow">Inside the book · December</p>
          <h2 class="serif" style={{ "font-size": "26px", "margin-top": "5px" }}>
            My Diary
          </h2>
          <p class="label" style={{ "margin-top": "5px" }}>
            {sealed()} sealed · {drafts()} draft · {torn()} torn out
          </p>
        </div>
        <div style={{ display: "flex", gap: "7px", "align-items": "flex-end" }}>
          <div style={{ width: "178px" }}>
            <Seg
              value={mode()}
              onChange={setMode}
              label="Book view"
              options={[
                { value: "read", label: "Read" },
                { value: "arrange", label: "Arrange" },
              ]}
            />
          </div>
          <button type="button" class="btn btn-lime btn-sm" style={{ "min-height": "34px" }}>
            <Plus size={14} /> Page
          </button>
        </div>
      </div>

      <div class="book-body">
        <Show
          when={mode() === "read"}
          fallback={
            <div>
              <div class="arrange">
                <For each={pages()}>
                  {(row, index) => (
                    <>
                      <div
                        class="arow"
                        data-dragging={dragId() === row.id}
                        data-drop={overId() === row.id && dragId() !== row.id}
                        data-torn={row.status === "torn"}
                        draggable
                        onDragStart={(event) => {
                          setDragId(row.id);
                          event.dataTransfer?.setData("text/plain", row.id);
                          if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          setDragId(null);
                          setOverId(null);
                        }}
                        onDragOver={(event) => {
                          event.preventDefault();
                          setOverId(row.id);
                        }}
                        onDragLeave={() => setOverId((current) => (current === row.id ? null : current))}
                        onDrop={(event) => {
                          event.preventDefault();
                          const from = dragId();
                          setDragId(null);
                          setOverId(null);
                          if (from) move(from, row.id);
                        }}
                      >
                        <span class="handle" aria-hidden="true">
                          <Grip size={14} />
                        </span>
                        <button
                          type="button"
                          class="checkbox"
                          data-on={picked().includes(row.id)}
                          aria-label={`Select page ${row.no ?? "draft"}`}
                          aria-pressed={picked().includes(row.id)}
                          onClick={() => togglePick(row.id)}
                        >
                          <Show when={picked().includes(row.id)}>
                            <Check size={10} />
                          </Show>
                        </button>
                        <span class="mono" style={{ "font-size": "10.5px", color: "var(--muted)" }}>
                          {row.no ?? "—"}
                        </span>
                        <span class="arow-date">{row.date}</span>
                        <span class="arow-title">{row.title || "Untitled draft"}</span>
                        <span class="arow-status">
                          <Show when={row.status === "draft"}>
                            <Chip>Draft</Chip>
                          </Show>
                          <Show when={row.status === "torn"}>
                            <Chip tone="warn">Torn</Chip>
                          </Show>
                          <Show when={row.status === "sealed"}>
                            <Chip tone="lime">Sealed</Chip>
                          </Show>
                        </span>
                        <span class="row-actions">
                          <button
                            type="button"
                            aria-label={`Move page ${row.no ?? "draft"} up`}
                            onClick={() => shift(row.id, -1)}
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Move page ${row.no ?? "draft"} down`}
                            onClick={() => shift(row.id, 1)}
                          >
                            <ArrowDown size={13} />
                          </button>
                          <Show
                            when={row.status === "torn"}
                            fallback={
                              <button
                                type="button"
                                aria-label={`Tear out page ${row.no ?? "draft"}`}
                                onClick={() => tearOut([row.id])}
                              >
                                <Trash size={13} />
                              </button>
                            }
                          >
                            <button
                              type="button"
                              aria-label="Restore page"
                              onClick={() => restore(row.id)}
                            >
                              <Check size={13} />
                            </button>
                          </Show>
                        </span>
                      </div>

                      <button
                        type="button"
                        class="insert"
                        aria-label={`Insert a draft after page ${row.no ?? "draft"}`}
                        onClick={() => insertDraft(index())}
                      >
                        <Plus size={11} /> Draft here
                      </button>
                    </>
                  )}
                </For>
              </div>

              <Show when={picked().length > 0}>
                <div class="selectbar">
                  <span>
                    {picked().length} selected
                  </span>
                  <button type="button" class="btn btn-danger btn-sm" onClick={() => tearOut(picked())}>
                    Tear out
                  </button>
                  <button type="button" class="btn btn-line btn-sm" onClick={() => setPicked([])}>
                    Clear
                  </button>
                  <span class="fine" style={{ "font-size": "10.5px", "margin-left": "auto" }}>
                    Torn pages keep their number and can come back for 30 days.
                  </span>
                </div>
              </Show>

              <p class="fine" style={{ "margin-top": "12px", "font-size": "11px" }}>
                Drag a row, or use the arrows. Same result, and the arrows work with a keyboard.
              </p>
            </div>
          }
        >
          <div>
            <div class="spread">
              <For each={spread()}>
                {(row, index) => (
                  <article class="page" data-side={index() === 0 ? "left" : "right"}>
                    <div class="page-date">
                      <span class="label">{row.long}</span>
                      <Show when={row.mood} fallback={<Chip>Draft</Chip>}>
                        <Chip tone={row.status === "torn" ? "warn" : "line"}>{row.mood}</Chip>
                      </Show>
                    </div>
                    <h4 class="serif">{row.title || "Untitled"}</h4>
                    <p class="page-body">{row.body}</p>
                    <div style={{ display: "flex", gap: "4px", "flex-wrap": "wrap" }}>
                      <For each={row.tags}>{(tag) => <Chip>#{tag}</Chip>}</For>
                    </div>
                    <div class="page-foot">
                      <span class="page-no">
                        {row.no ? `PAGE ${String(row.no).padStart(3, "0")}` : "NOT IN THE BOOK YET"}
                      </span>
                      <Show when={row.status === "draft"}>
                        <button type="button" class="btn btn-line btn-sm" onClick={() => seal(row.id)}>
                          <Lock size={12} /> Seal page
                        </button>
                      </Show>
                      <Show when={row.status !== "draft"}>
                        <span class="label" style={{ "font-size": "9.5px" }}>
                          {row.status === "torn" ? "torn out" : "sealed"}
                        </span>
                      </Show>
                    </div>
                  </article>
                )}
              </For>
            </div>

            <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", "margin-top": "12px" }}>
              <button
                type="button"
                class="btn-ghost"
                disabled={spreadStart() <= 0}
                onClick={() => setSpreadStart((value) => Math.max(0, value - 2))}
              >
                <ChevronLeft size={14} /> Earlier
              </button>
              <span class="label">
                {spread()[0]?.date} — {spread()[1]?.date ?? spread()[0]?.date}
              </span>
              <button
                type="button"
                class="btn-ghost"
                disabled={spreadStart() >= pages().length - 2}
                onClick={() => setSpreadStart((value) => Math.min(pages().length - 2, value + 2))}
              >
                Later <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </Show>

        <aside class="rail-book" aria-label="Months">
          <For each={MONTHS}>
            {(month) => (
              <div class="month" data-on={month.name === "Dec"}>
                <span>{month.name}</span>
                <span>{month.count}</span>
              </div>
            )}
          </For>
          <div class="ticks" role="group" aria-label="December pages">
            <For each={pages()}>
              {(row, index) => (
                <button
                  type="button"
                  class="tick"
                  data-on={index() >= spreadStart() && index() < spreadStart() + 2}
                  data-draft={row.status === "draft"}
                  aria-label={`Page ${row.no ?? "draft"} · ${row.date}`}
                  onClick={() => {
                    setSpreadStart(Math.min(index(), pages().length - 2));
                    setMode("read");
                  }}
                />
              )}
            </For>
          </div>
          <p class="fine" style={{ "font-size": "10px", "line-height": "1.5" }}>
            Ticks are pages. Solid means sealed, hollow is a draft.
          </p>
        </aside>
      </div>

      <Show when={toast()}>
        {(value) => (
          <Toast
            message={value().text}
            onUndo={() => {
              value().restore();
              setToast(null);
            }}
            onClose={() => setToast(null)}
          />
        )}
      </Show>
    </div>
  );
}
