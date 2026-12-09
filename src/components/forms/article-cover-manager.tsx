"use client";

import {
  useRef,
  useState,
  useEffect,
  type ClipboardEvent,
  type DragEvent,
  type PointerEvent,
} from "react";
import {
  ChevronDown,
  ChevronUp,
  Crop,
  ImagePlus,
  Loader2,
  Maximize2,
  Move,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  MAX_ARTICLE_COVERS,
  type ArticleCoverItem,
} from "@/lib/cover-gallery";
import { optimizeImageUrl } from "@/lib/image-optimize";

const BLANK_COVER: ArticleCoverItem = {
  url: "",
  focusX: 50,
  focusY: 50,
  zoom: 1,
  fit: "cover",
};

const IMAGE_URL_RE = /^https?:\/\/\S+$/i;
const IMAGE_FILE_RE = /^image\//i;

type Props = {
  covers: ArticleCoverItem[];
  onChange: (next: ArticleCoverItem[]) => void;
  /** Reuses the editor's proven upload + WebP compression pipeline. */
  onUpload: (file: File) => Promise<string | null>;
  uploading: boolean;
  onDirty: () => void;
  invalid?: boolean;
};

/**
 * Writer-side manager for the 1-3 article covers. Cover 1 is the hero (article
 * header, card, OG share); covers 2-3 join it as a swipeable gallery.
 *
 * Paste is first-class because most writers copy a screenshot from the OS
 * clipboard (Windows) or Gboard (Android). A clipboard image lands in the first
 * empty slot; a clipboard image URL fills it as text.
 */
export function ArticleCoverManager({
  covers,
  onChange,
  onUpload,
  uploading,
  onDirty,
  invalid,
}: Props) {
  const [uploadIndex, setUploadIndex] = useState<number | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [linkDraft, setLinkDraft] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingIndexRef = useRef(0);

  // Async uploads finish after a re-render, so always apply against the latest
  // list instead of the array captured when the upload started.
  const coversRef = useRef(covers);
  useEffect(() => {
    coversRef.current = covers;
  }, [covers]);

  const slotCount = Math.min(covers.length, MAX_ARTICLE_COVERS);
  const canAdd = slotCount < MAX_ARTICLE_COVERS;

  const update = (updater: (prev: ArticleCoverItem[]) => ArticleCoverItem[]) => {
    const next = updater(coversRef.current)
      .slice(0, MAX_ARTICLE_COVERS)
      .map((cover) => ({ ...cover }));
    coversRef.current = next;
    onChange(next);
    onDirty();
  };

  const patch = (index: number, changes: Partial<ArticleCoverItem>) => {
    update((prev) => prev.map((cover, i) => (i === index ? { ...cover, ...changes } : cover)));
  };

  const firstEmptyIndex = () => {
    const current = coversRef.current;
    const found = current.findIndex((cover) => !cover.url.trim());
    return found === -1 ? Math.min(current.length, MAX_ARTICLE_COVERS - 1) : found;
  };

  const assignUrl = (index: number, url: string) => {
    update((prev) => {
      const next = prev.map((cover) => ({ ...cover }));
      while (next.length <= index && next.length < MAX_ARTICLE_COVERS) {
        next.push({ ...BLANK_COVER });
      }
      if (next.length === 0) return [{ ...BLANK_COVER, url }];
      const safeIndex = Math.min(index, next.length - 1);
      next[safeIndex] = { ...next[safeIndex], url };
      return next;
    });
  };

  const removeAt = (index: number) => {
    update((prev) => prev.filter((_, i) => i !== index));
  };

  const addDraftLink = () => {
    const url = linkDraft.trim();
    if (!IMAGE_URL_RE.test(url)) return;
    assignUrl(firstEmptyIndex(), url);
    setLinkDraft("");
  };

  const makePrimary = (index: number) => {
    update((prev) => {
      if (index <= 0 || index >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.unshift(item);
      return next;
    });
  };

  const moveRelative = (index: number, delta: number) => {
    update((prev) => {
      const nextIndex = index + delta;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(nextIndex, 0, item);
      return next;
    });
  };

  const handleUploadedFile = async (file: File, index: number) => {
    if (!IMAGE_FILE_RE.test(file.type)) return;
    setUploadIndex(index);
    try {
      const url = await onUpload(file);
      if (url) assignUrl(index, url);
    } finally {
      setUploadIndex(null);
    }
  };

  const handleFilePick = (index: number) => {
    pendingIndexRef.current = index;
    fileInputRef.current?.click();
  };

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const file = Array.from(event.clipboardData.files).find((item) =>
      IMAGE_FILE_RE.test(item.type),
    );
    if (file) {
      event.preventDefault();
      void handleUploadedFile(file, firstEmptyIndex());
      return;
    }

    const text = event.clipboardData.getData("text/plain").trim();
    if (!text) return;
    const target = event.target as HTMLElement | null;
    const isUrlField = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";
    if (!isUrlField && IMAGE_URL_RE.test(text)) {
      event.preventDefault();
      assignUrl(firstEmptyIndex(), text);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDropActive(false);
    const file = Array.from(event.dataTransfer.files).find((item) =>
      IMAGE_FILE_RE.test(item.type),
    );
    if (file) {
      void handleUploadedFile(file, pendingIndexRef.current);
      return;
    }
    const text = event.dataTransfer.getData("text/plain").trim();
    if (IMAGE_URL_RE.test(text)) {
      assignUrl(firstEmptyIndex(), text);
    }
  };

  const pickFocus = (event: PointerEvent<HTMLDivElement>, index: number) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    const focusX = Math.round(((event.clientX - bounds.left) / bounds.width) * 100);
    const focusY = Math.round(((event.clientY - bounds.top) / bounds.height) * 100);
    patch(index, {
      focusX: Math.min(100, Math.max(0, focusX)),
      focusY: Math.min(100, Math.max(0, focusY)),
    });
  };

  return (
    <div
      onPaste={handlePaste}
      onDragOver={(event) => {
        event.preventDefault();
        setDropActive(true);
      }}
      onDragLeave={() => setDropActive(false)}
      onDrop={handleDrop}
      className={`mt-3 rounded-md border border-dashed p-3 transition-colors ${
        dropActive ? "border-lime/70 bg-lime/5" : "border-line/80"
      }`}
      data-cover-manager
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        aria-label="Upload cover image or GIF"
        className="hidden"
        onChange={(event) => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          if (file) {
            void handleUploadedFile(file, pendingIndexRef.current).finally(() => {
              input.value = "";
            });
          }
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="label text-muted">
          Covers{" "}
          <span className="text-paper">
            {covers.filter((cover) => cover.url.trim()).length}
          </span>
          <span className="text-muted"> / {MAX_ARTICLE_COVERS}</span>
        </p>
        <p className="text-[11px] text-muted">
          Cover 1 is the hero. Covers 2-3 open as a swipeable gallery.
        </p>
      </div>

      <div className="mt-3 space-y-2.5">
        {covers.length === 0 ? (
          <div
            className={`rounded-md border border-dashed px-4 py-5 transition-colors ${
              invalid ? "border-[#e07a68] bg-[#2a1714]/30" : "border-line"
            }`}
          >
            <button
              type="button"
              onClick={() => handleFilePick(0)}
              className="flex w-full flex-col items-center gap-1.5 rounded-md py-2 text-sm transition-colors hover:bg-lime/5"
            >
              <ImagePlus className="size-6 text-lime" aria-hidden />
              <span className="font-medium text-paper">Add your first cover</span>
              <span className="text-xs text-muted">
                Click to upload, drop a file, or press Ctrl/Cmd+V
              </span>
            </button>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-t border-line/70 pt-3">
              <span className="text-xs text-muted">or paste an image link</span>
              <input
                type="text"
                inputMode="url"
                value={linkDraft}
                onChange={(event) => setLinkDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addDraftLink();
                  }
                }}
                placeholder="https://example.com/image.jpg"
                aria-label="Cover image link"
                className="field min-h-9 w-full max-w-72 flex-1 text-sm"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!IMAGE_URL_RE.test(linkDraft.trim())}
                onClick={addDraftLink}
              >
                Add link
              </Button>
            </div>
          </div>
        ) : null}

        {covers.map((cover, index) => {
          const isPrimary = index === 0;
          const cropped = cover.fit === "cover" || cover.zoom > 1.01;
          const position = `${cover.focusX}% ${cover.focusY}%`;
          const previewSrc = cover.url.trim()
            ? optimizeImageUrl(cover.url, { width: 320 })
            : "";

          return (
            <div
              key={`cover-slot-${index}`}
              className={`rounded-md border bg-ink/35 p-2.5 ${
                isPrimary ? "border-lime/35" : "border-line"
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="relative h-[68px] w-[112px] shrink-0 overflow-hidden rounded border border-line bg-forest/70">
                  {previewSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewSrc}
                      alt=""
                      style={{
                        objectPosition: position,
                        transform: cropped ? `scale(${cover.zoom})` : undefined,
                        transformOrigin: position,
                      }}
                      className={`h-full w-full ${
                        cover.fit === "cover" ? "object-cover" : "object-contain"
                      }`}
                    />
                  ) : (
                    <ImagePlus
                      className="absolute inset-0 m-auto size-5 text-muted"
                      aria-hidden
                    />
                  )}
                  <span className="absolute left-1 top-1 rounded bg-ink/80 px-1 font-mono text-[10px] text-paper">
                    {isPrimary ? "1 · hero" : index + 1}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      id={`cover-url-${index}`}
                      type="text"
                      inputMode="url"
                      value={cover.url}
                      onChange={(event) => patch(index, { url: event.target.value })}
                      onKeyDown={(event) => {
                        // Enter must not trigger the article form's implicit submit.
                        if (event.key === "Enter") event.preventDefault();
                      }}
                      onBlur={() => {
                        if (!cover.url.trim() && covers.length > 1) removeAt(index);
                      }}
                      placeholder="Upload an image/GIF or paste https://... URL"
                      className="field min-h-9 flex-1 text-sm"
                      aria-label={`Cover ${index + 1} URL`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`${cover.url.trim() ? "Replace" : "Upload"} cover ${index + 1}`}
                      disabled={uploading && uploadIndex === index}
                      onClick={() => handleFilePick(index)}
                    >
                      {uploading && uploadIndex === index ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                      ) : (
                        <Upload className="size-3.5" aria-hidden />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove cover ${index + 1}`}
                      onClick={() => removeAt(index)}
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </Button>
                  </div>

                  <input
                    type="text"
                    maxLength={200}
                    value={cover.credit ?? ""}
                    onChange={(event) => patch(index, { credit: event.target.value })}
                    placeholder="Credit (optional) — CC BY-SA 4.0, Wikimedia"
                    className="field min-h-8 text-xs"
                    aria-label={`Credit for cover ${index + 1}`}
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!isPrimary ? (
                      <button
                        type="button"
                        onClick={() => makePrimary(index)}
                        className="inline-flex items-center gap-1 rounded-sm px-1.5 py-1 text-[11px] text-muted hover:bg-card hover:text-paper"
                      >
                        <Star className="size-3" aria-hidden />
                        Make primary
                      </button>
                    ) : null}
                    {index > 0 ? (
                      <button
                        type="button"
                        onClick={() => moveRelative(index, -1)}
                        className="inline-flex items-center gap-1 rounded-sm px-1.5 py-1 text-[11px] text-muted hover:bg-card hover:text-paper"
                      >
                        <ChevronUp className="size-3" aria-hidden />
                        Move up
                      </button>
                    ) : null}
                    {index < covers.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => moveRelative(index, 1)}
                        className="inline-flex items-center gap-1 rounded-sm px-1.5 py-1 text-[11px] text-muted hover:bg-card hover:text-paper"
                      >
                        <ChevronDown className="size-3" aria-hidden />
                        Move down
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>

              <details className="group mt-2">
                <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs text-muted hover:text-paper">
                  <Move className="size-3.5" aria-hidden />
                  Adjust crop
                  <span className="text-[10px] text-muted">
                    {cover.fit === "cover" ? "fill" : "fit"} · {Math.round(cover.zoom * 100)}%
                    · focus {Math.round(cover.focusX)}/{Math.round(cover.focusY)}
                  </span>
                </summary>

                <div className="mt-2 space-y-2 rounded-sm border border-line/70 bg-forest/40 p-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => patch(index, { fit: "cover" })}
                      aria-pressed={cover.fit === "cover"}
                      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-1 text-[11px] ${
                        cover.fit === "cover"
                          ? "border-lime/55 bg-lime/10 text-paper"
                          : "border-line text-muted hover:text-paper"
                      }`}
                    >
                      <Crop className="size-3" aria-hidden />
                      Fill 16:9
                    </button>
                    <button
                      type="button"
                      onClick={() => patch(index, { fit: "contain" })}
                      aria-pressed={cover.fit === "contain"}
                      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-1 text-[11px] ${
                        cover.fit === "contain"
                          ? "border-lime/55 bg-lime/10 text-paper"
                          : "border-line text-muted hover:text-paper"
                      }`}
                    >
                      <Maximize2 className="size-3" aria-hidden />
                      Show full image
                    </button>
                    <button
                      type="button"
                      onClick={() => patch(index, { focusX: 50, focusY: 50, zoom: 1 })}
                      className="inline-flex items-center gap-1 rounded-sm border border-line px-2 py-1 text-[11px] text-muted hover:text-paper"
                    >
                      Reset
                    </button>
                  </div>

                  {previewSrc ? (
                    <div
                      onPointerDown={(event) => pickFocus(event, index)}
                      className="relative h-24 w-full cursor-crosshair overflow-hidden rounded border border-line bg-forest/70"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewSrc}
                        alt=""
                        draggable={false}
                        style={{
                          objectPosition: position,
                          transform: cropped ? `scale(${cover.zoom})` : undefined,
                          transformOrigin: position,
                        }}
                        className={`h-full w-full ${
                          cover.fit === "cover" ? "object-cover" : "object-contain"
                        }`}
                      />
                      <span
                        aria-hidden
                        className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink bg-lime shadow"
                        style={{ left: `${cover.focusX}%`, top: `${cover.focusY}%` }}
                      />
                    </div>
                  ) : null}

                  <label className="flex items-center gap-2 text-[11px] text-muted">
                    <span className="w-14 shrink-0">Zoom</span>
                    <input
                      type="range"
                      min={100}
                      max={180}
                      step={5}
                      value={Math.round(cover.zoom * 100)}
                      onChange={(event) =>
                        patch(index, { zoom: Number(event.target.value) / 100 })
                      }
                      className="h-1 flex-1 accent-lime"
                      aria-label={`Zoom for cover ${index + 1}`}
                    />
                    <span className="w-10 text-right font-mono">
                      {Math.round(cover.zoom * 100)}%
                    </span>
                  </label>
                </div>
              </details>
            </div>
          );
        })}
      </div>

      {covers.length > 0 && canAdd ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2.5"
          onClick={() => update((prev) => [...prev, { ...BLANK_COVER }])}
        >
          <ImagePlus className="size-3.5" aria-hidden />
          Add another cover
        </Button>
      ) : null}
      {covers.length > 0 && !canAdd ? (
        <p className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] text-muted">
          <Star className="size-3" aria-hidden />
          Three covers is the limit — the first leads the article, the rest open as a gallery.
        </p>
      ) : null}

      <p className="mt-2 text-xs text-muted">
        Tip: paste anywhere in this box — a screenshot or a copied link lands in the first empty
        slot. On Android, Gboard clipboard images work the same way.
      </p>
    </div>
  );
}
