"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, Upload } from "lucide-react";
import {
  ImageEditorDialog,
  type AspectPreset,
} from "@/components/media/image-editor-dialog";

const DIARY_PRESETS: AspectPreset[] = [
  { id: "cover", label: "16:9 cover", ratio: 16 / 9 },
  { id: "book", label: "3:2", ratio: 3 / 2 },
  { id: "square", label: "1:1", ratio: 1 },
];

const MAX_BYTES = 900 * 1024;
const COVER_FILE_RE = /^image\/(jpeg|png|webp|gif)$/i;

/**
 * Diary cover picker with the shared crop editor. The cropped WebP replaces the
 * file input's value (via DataTransfer) so the existing server action receives
 * it without any API change.
 */
export function DiaryCoverField() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [editorFile, setEditorFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ name: string; size: number } | null>(null);
  const [error, setError] = useState("");

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const acceptFile = (file: File) => {
    if (file.size > MAX_BYTES) {
      throw new Error(
        `That image is ${Math.ceil(file.size / 1024)} KB. Keep the cover under 900 KB.`,
      );
    }
    const transfer = new DataTransfer();
    transfer.items.add(file);
    if (inputRef.current) inputRef.current.files = transfer.files;
    setPreviewUrl(URL.createObjectURL(file));
    setPicked({ name: file.name, size: file.size });
    setError("");
  };

  const handlePick = (file: File) => {
    if (!COVER_FILE_RE.test(file.type)) {
      setError("Use a JPG, PNG, WebP, or GIF image.");
      return;
    }
    if (file.type === "image/gif") {
      // Canvas cropping would flatten the animation; GIFs go through untouched.
      try {
        acceptFile(file);
      } catch (err) {
        setError(err instanceof Error ? err.message : "That image could not be used.");
      }
      return;
    }
    // Until the crop is accepted, the form must not submit the unedited file.
    if (inputRef.current) inputRef.current.value = "";
    setEditorFile(file);
  };

  return (
    <div className="mt-2 space-y-2">
      <input
        ref={inputRef}
        type="file"
        name="cover"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) handlePick(file);
        }}
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-line px-3 text-sm text-paper transition-colors hover:border-lime/50"
        >
          <Upload className="size-4 text-lime" aria-hidden />
          Choose cover
        </button>
        {picked ? (
          <span className="text-xs text-muted">
            {picked.name} · {Math.ceil(picked.size / 1024)} KB
          </span>
        ) : (
          <span className="text-xs text-muted">JPG, PNG, WebP or GIF · max 900 KB</span>
        )}
      </div>

      {previewUrl ? (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Selected diary cover preview"
            className="h-20 w-32 rounded-sm border border-line object-cover"
          />
          <p className="text-xs text-muted">
            Press <span className="text-paper">Save cover</span> to keep this crop.
          </p>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-xs text-red-300">
          {error}
        </p>
      ) : null}

      <ImageEditorDialog
        open={editorFile !== null}
        file={editorFile}
        title="Crop your diary cover"
        description="Photos are cropped before saving. GIF covers keep their animation."
        presets={DIARY_PRESETS}
        initialPresetId="cover"
        maxWidth={1400}
        quality={0.82}
        onClose={() => setEditorFile(null)}
        onSave={acceptFile}
      />

      <p className="flex items-center gap-1.5 text-xs text-muted">
        <ImagePlus className="size-3.5" aria-hidden />
        Drag, zoom and rotate before saving — no stretched covers.
      </p>
    </div>
  );
}
