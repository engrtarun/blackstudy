"use client";

import {
  useRef,
  useState,
  useEffect,
  type ClipboardEvent,
  type DragEvent,
} from "react";
import {
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ImageEditorDialog,
  type AspectPreset,
} from "@/components/media/image-editor-dialog";
import {
  MAX_ARTICLE_COVERS,
  type ArticleCoverItem,
} from "@/lib/cover-gallery";
import { optimizeImageUrl } from "@/lib/image-optimize";

const COVER_PRESETS: AspectPreset[] = [
  { id: "hero", label: "16:9 hero", ratio: 16 / 9 },
  { id: "classic", label: "4:3", ratio: 4 / 3 },
  { id: "square", label: "1:1", ratio: 1 },
];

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
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [editorFile, setEditorFile] = useState<File | null>(null);
  const [editorIndex, setEditorIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingIndexRef = useRef(0);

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
    setShowLinkInput(false);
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

  const uploadCoverFile = async (file: File, index: number) => {
    setUploadIndex(index);
    try {
      const url = await onUpload(file);
      if (url) {
        assignUrl(index, url);
        patch(index, { focusX: 50, focusY: 50, zoom: 1, fit: "cover" });
      }
    } finally {
      setUploadIndex(null);
    }
  };

  const handleUploadedFile = async (file: File, index: number) => {
    if (!IMAGE_FILE_RE.test(file.type)) return;
    if (file.type === "image/gif") {
      await uploadCoverFile(file, index);
      return;
    }
    setEditorIndex(index);
    setEditorFile(file);
  };

  const handleEditorSave = async (cropped: File) => {
    setUploadIndex(editorIndex);
    try {
      const url = await onUpload(cropped);
      if (!url) throw new Error("Cover upload failed. Try a smaller image.");
      assignUrl(editorIndex, url);
      patch(editorIndex, { focusX: 50, focusY: 50, zoom: 1, fit: "cover" });
      setEditorFile(null);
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

  return (
    <div
      onPaste={handlePaste}
      onDragOver={(event) => {
        event.preventDefault();
        setDropActive(true);
      }}
      onDragLeave={() => setDropActive(false)}
      onDrop={handleDrop}
      className={`rounded-xl border transition-colors ${
        dropActive
          ? "border-lime/70 bg-lime/5"
          : invalid
            ? "border-[#e07a68] bg-[#2a1714]/30"
            : "border-line/70 bg-ink/30"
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

      {covers.length === 0 ? (
        <div className="p-2.5 sm:p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleFilePick(0)}
              className="inline-flex min-h-9 items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-paper transition-colors hover:bg-card"
            >
              {uploading ? (
                <Loader2 className="size-4 animate-spin text-lime" aria-hidden />
              ) : (
                <ImagePlus className="size-4 text-lime" aria-hidden />
              )}
              <span>Add cover</span>
              <span className="hidden text-xs font-normal text-muted sm:inline">
                Upload, drop, or paste
              </span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLinkInput((prev) => !prev)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-colors ${
                  showLinkInput
                    ? "border-lime/50 bg-lime/10 text-lime"
                    : "border-line bg-forest/40 text-muted hover:text-paper"
                }`}
              >
                <Link2 className="size-3.5" aria-hidden />
                <span>Paste URL</span>
              </button>
              <span className="hidden font-mono text-[11px] text-muted sm:inline">
                0/{MAX_ARTICLE_COVERS}
              </span>
            </div>
          </div>

          {showLinkInput ? (
            <div className="mt-2.5 flex items-center gap-2 border-t border-line/60 pt-2.5">
              <input
                id="cover-url-0"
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
                placeholder="https://example.com/cover.jpg"
                aria-label="Cover image link"
                className="field min-h-9 flex-1 text-sm"
                autoFocus
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!IMAGE_URL_RE.test(linkDraft.trim())}
                onClick={addDraftLink}
              >
                Add
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-2.5 p-3">
          {covers.map((cover, index) => {
            const isPrimary = index === 0;
            const cropped = cover.fit === "cover" || cover.zoom > 1.01;
            const position = `${cover.focusX}% ${cover.focusY}%`;
            const previewSrc = cover.url.trim()
              ? optimizeImageUrl(cover.url, { width: 640 })
              : "";

            return (
              <div
                key={`cover-slot-${index}`}
                className={`overflow-hidden rounded-lg border bg-ink/50 ${
                  isPrimary ? "border-lime/35" : "border-line/80"
                }`}
              >
                <div className="flex flex-col gap-3 p-2.5 sm:flex-row sm:items-start">
                  <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-md border border-line bg-forest/70 sm:h-[82px] sm:w-[144px]">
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
                    <span className="absolute left-1.5 top-1.5 rounded bg-ink/80 px-1.5 py-0.5 font-mono text-[10px] text-paper backdrop-blur-xs">
                      {isPrimary ? "Hero" : `${index + 1}`}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        id={`cover-url-${index}`}
                        type="text"
                        inputMode="url"
                        value={cover.url}
                        onChange={(event) => patch(index, { url: event.target.value })}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") event.preventDefault();
                        }}
                        onBlur={() => {
                          if (!cover.url.trim() && covers.length > 1) removeAt(index);
                        }}
                        placeholder="https://... or upload image/GIF"
                        className="field min-h-9 flex-1 text-xs sm:text-sm"
                        aria-label={`Cover ${index + 1} URL`}
                      />
                      <button
                        type="button"
                        aria-label={`${cover.url.trim() ? "Replace" : "Upload"} cover ${index + 1}`}
                        title={cover.url.trim() ? "Replace cover" : "Upload cover"}
                        disabled={uploading && uploadIndex === index}
                        onClick={() => handleFilePick(index)}
                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-forest/60 text-muted transition-colors hover:border-paper/40 hover:text-paper disabled:opacity-50"
                      >
                        {uploading && uploadIndex === index ? (
                          <Loader2 className="size-3.5 animate-spin" aria-hidden />
                        ) : (
                          <Upload className="size-3.5" aria-hidden />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove cover ${index + 1}`}
                        title="Remove cover"
                        onClick={() => removeAt(index)}
                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-forest/60 text-muted transition-colors hover:border-[#e07a68]/60 hover:text-[#f0c5ba]"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        maxLength={200}
                        value={cover.credit ?? ""}
                        onChange={(event) => patch(index, { credit: event.target.value })}
                        placeholder="Credit (optional)"
                        className="field min-h-8 min-w-[140px] flex-1 text-xs"
                        aria-label={`Credit for cover ${index + 1}`}
                      />
                      <div className="flex items-center gap-1">
                        {!isPrimary ? (
                          <button
                            type="button"
                            onClick={() => makePrimary(index)}
                            className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-[11px] text-muted transition-colors hover:bg-card hover:text-lime"
                          >
                            <Star className="size-3" aria-hidden />
                            Hero
                          </button>
                        ) : null}
                        {index > 0 ? (
                          <button
                            type="button"
                            onClick={() => moveRelative(index, -1)}
                            aria-label="Move cover up"
                            className="inline-flex size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-card hover:text-paper"
                          >
                            <ChevronUp className="size-3.5" aria-hidden />
                          </button>
                        ) : null}
                        {index < covers.length - 1 ? (
                          <button
                            type="button"
                            onClick={() => moveRelative(index, 1)}
                            aria-label="Move cover down"
                            className="inline-flex size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-card hover:text-paper"
                          >
                            <ChevronDown className="size-3.5" aria-hidden />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {canAdd ? (
            <div className="flex items-center justify-between pt-0.5">
              <button
                type="button"
                onClick={() => update((prev) => [...prev, { ...BLANK_COVER }])}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted transition-colors hover:bg-card hover:text-paper"
              >
                <Plus className="size-3.5 text-lime" aria-hidden />
                Add gallery cover ({covers.length}/{MAX_ARTICLE_COVERS})
              </button>
              <span className="font-mono text-[10px] text-muted">
                Swipeable gallery
              </span>
            </div>
          ) : null}
        </div>
      )}

      <ImageEditorDialog
        open={editorFile !== null}
        file={editorFile}
        title="Crop your cover"
        description="Drag or pinch to frame it. GIF covers keep their animation and skip this step."
        presets={COVER_PRESETS}
        initialPresetId="hero"
        maxWidth={1600}
        quality={0.85}
        onClose={() => setEditorFile(null)}
        onSave={handleEditorSave}
      />
    </div>
  );
}
