"use client";

import { useEffect, useRef, useState } from "react";
import Cropper from "react-easy-crop";
import type { Area, Point } from "react-easy-crop";
import { Crop, FlipHorizontal2, Loader2, RotateCcw, RotateCw, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  extensionForMime,
  flipImageHorizontally,
  renderCroppedImage,
} from "@/lib/image-crop";

export type AspectPreset = {
  id: string;
  label: string;
  ratio: number;
};

export type ImageEditorDialogProps = {
  open: boolean;
  file: File | null;
  title: string;
  description?: string;
  presets: AspectPreset[];
  initialPresetId?: string;
  /** Longest edge of the exported image, in pixels. */
  maxWidth?: number;
  quality?: number;
  onClose: () => void;
  /** Throw to keep the dialog open and show the error message. */
  onSave: (file: File) => void | Promise<void>;
};

/**
 * Touch-first replacement for the old slider-based cover/DP tools. One dialog
 * serves profile photos, article covers, inline images and the diary cover:
 * pinch or drag to frame, pick an aspect, rotate, flip, then export a WebP.
 */
export function ImageEditorDialog({
  open,
  file,
  title,
  description,
  presets,
  initialPresetId,
  maxWidth = 1600,
  quality = 0.9,
  onClose,
  onSave,
}: ImageEditorDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label={title}
      className="m-auto h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-ink p-0 text-paper shadow-2xl backdrop:bg-ink/80 backdrop:backdrop-blur-sm sm:h-auto sm:max-h-[92dvh] sm:w-[min(94vw,46rem)] sm:rounded-lg sm:border sm:border-line"
    >
      {open && file ? (
        <EditorPanel
          key={`${file.name}:${file.size}:${file.lastModified}`}
          file={file}
          title={title}
          description={description}
          presets={presets}
          initialPresetId={initialPresetId}
          maxWidth={maxWidth}
          quality={quality}
          onClose={onClose}
          onSave={onSave}
        />
      ) : null}
    </dialog>
  );
}

function EditorPanel({
  file,
  title,
  description,
  presets,
  initialPresetId,
  maxWidth,
  quality,
  onClose,
  onSave,
}: {
  file: File;
  title: string;
  description?: string;
  presets: AspectPreset[];
  initialPresetId?: string;
  maxWidth: number;
  quality: number;
  onClose: () => void;
  onSave: (file: File) => void | Promise<void>;
}) {
  const [image, setImage] = useState(() => URL.createObjectURL(file));
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [aspectId, setAspectId] = useState(initialPresetId ?? presets[0]?.id ?? "original");
  const [originalRatio, setOriginalRatio] = useState<number | null>(null);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Preview object URLs are intentionally not revoked on unmount: React's dev
  // StrictMode runs the cleanup immediately after mount, which would blank the
  // cropper. The browser reclaims them when the page unloads.
  const preset = presets.find((item) => item.id === aspectId) ?? presets[0];
  const aspect =
    aspectId === "original" && originalRatio
      ? originalRatio
      : (preset?.ratio ?? originalRatio ?? 1);

  const outputWidth = area ? Math.min(maxWidth, Math.round(area.width)) : null;
  const outputHeight = area ? Math.max(1, Math.round((outputWidth! / area.width) * area.height)) : null;

  const save = async () => {
    if (!area || busy) return;
    setBusy(true);
    setError("");
    try {
      const blob = await renderCroppedImage({ src: image, area, rotation, maxWidth, quality });
      const extension = extensionForMime(blob.type);
      const nextFile = new File([blob], `edited-${Date.now()}.${extension}`, { type: blob.type });
      await onSave(nextFile);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this crop.");
    } finally {
      setBusy(false);
    }
  };

  const flip = async () => {
    setError("");
    try {
      const flipped = await flipImageHorizontally(image);
      setImage(flipped);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setRotation(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not flip this image.");
    }
  };

  const reset = () => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setAspectId(initialPresetId ?? presets[0]?.id ?? "original");
  };

  return (
    <div className="flex h-[100dvh] flex-col sm:h-auto sm:max-h-[92dvh]">
      <header className="flex items-start justify-between gap-4 border-b border-line px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-1.5 text-lime">
            <Crop className="size-3" aria-hidden />
            Image editor
          </p>
          <h2 className="mt-0.5 truncate text-base font-semibold tracking-tight">{title}</h2>
          {description ? <p className="mt-0.5 text-xs text-muted">{description}</p> : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close image editor"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm border border-line text-muted transition-colors hover:bg-card hover:text-paper"
        >
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <div className="relative min-h-[280px] flex-1 bg-[#0a0c0b] sm:min-h-[340px]">
        <Cropper
          image={image}
          crop={crop}
          zoom={zoom}
          rotation={rotation}
          aspect={aspect}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onRotationChange={setRotation}
          onCropComplete={(_, pixels) => setArea(pixels)}
          onMediaLoaded={(media) => {
            if (media.naturalWidth && media.naturalHeight) {
              setOriginalRatio(media.naturalWidth / media.naturalHeight);
            }
          }}
          objectFit="contain"
          showGrid
          zoomWithScroll
          minZoom={1}
          maxZoom={3}
        />
      </div>

      <div className="space-y-3 border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-5 sm:pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1 overflow-x-auto rounded-sm border border-line bg-card p-0.5" role="group" aria-label="Aspect ratio">
            {presets.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setAspectId(item.id);
                  setCrop({ x: 0, y: 0 });
                }}
                aria-pressed={aspectId === item.id}
                className={`shrink-0 rounded-xs px-2.5 py-1 text-[0.7rem] transition-colors ${
                  aspectId === item.id ? "bg-lime text-ink" : "text-muted hover:text-paper"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setRotation((value) => (value - 90) % 360)}
              aria-label="Rotate left"
              className="inline-flex size-8 items-center justify-center rounded-sm border border-line text-muted transition-colors hover:bg-card hover:text-paper"
            >
              <RotateCcw className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setRotation((value) => (value + 90) % 360)}
              aria-label="Rotate right"
              className="inline-flex size-8 items-center justify-center rounded-sm border border-line text-muted transition-colors hover:bg-card hover:text-paper"
            >
              <RotateCw className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => void flip()}
              aria-label="Flip horizontally"
              className="inline-flex size-8 items-center justify-center rounded-sm border border-line text-muted transition-colors hover:bg-card hover:text-paper"
            >
              <FlipHorizontal2 className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={reset}
              aria-label="Reset edits"
              className="inline-flex size-8 items-center justify-center rounded-sm border border-line text-muted transition-colors hover:bg-card hover:text-paper"
            >
              <Undo2 className="size-4" aria-hidden />
            </button>
          </div>
        </div>

        <label className="flex items-center gap-3 text-xs text-muted">
          <span className="w-9 shrink-0">Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            aria-label="Zoom"
            className="min-w-0 flex-1 accent-lime"
          />
          <span className="w-10 shrink-0 text-right font-mono text-[0.7rem] text-paper">
            {zoom.toFixed(2)}×
          </span>
        </label>

        {error ? (
          <p role="alert" className="text-xs text-[#e07a68]">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[0.7rem] text-muted">
            {outputWidth && outputHeight
              ? `Output ${outputWidth} × ${outputHeight} px · WebP`
              : "Drag to frame your image"}
          </p>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={() => void save()} disabled={!area || busy}>
              {busy ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
              {busy ? "Saving…" : "Use this crop"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
