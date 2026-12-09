"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { updateAvatar } from "@/lib/actions/profile";
import { idleState } from "@/lib/validation";
import { FormMessage } from "@/components/forms/form-parts";
import { Button } from "@/components/ui/button";
import { initials } from "@/lib/utils";

/**
 * Interactive square DP preview + pan/zoom cropper backed by HTML5 Canvas so
 * users can adjust framing before uploading to ImageKit/D1 without extra libs.
 */
export function AvatarUploader({
  name,
  currentAvatarUrl,
  target = "primary",
}: {
  name: string;
  currentAvatarUrl: string | null;
  target?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(updateAvatar, idleState);
  const [avatarUrl, setAvatarUrl] = useState(currentAvatarUrl ?? "");
  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (state.status === "success") {
      window.dispatchEvent(new Event("blackstudy:auth-changed"));
      router.refresh();
    }
  }, [state.status, state.message, router]);

  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const imageObjRef = useRef<HTMLImageElement | null>(null);

  const drawCropped = useCallback(() => {
    const canvas = previewCanvasRef.current;
    const img = imageObjRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = 320;
    canvas.width = size;
    canvas.height = size;
    ctx.clearRect(0, 0, size, size);

    const baseScale = Math.max(size / img.width, size / img.height);
    const drawW = img.width * baseScale * zoom;
    const drawH = img.height * baseScale * zoom;
    const maxShiftX = Math.max(0, (drawW - size) / 2);
    const maxShiftY = Math.max(0, (drawH - size) / 2);

    const x = (size - drawW) / 2 + (offsetX / 100) * maxShiftX;
    const y = (size - drawH) / 2 + (offsetY / 100) * maxShiftY;
    ctx.drawImage(img, x, y, drawW, drawH);
  }, [zoom, offsetX, offsetY]);

  useEffect(() => {
    if (!rawImageUrl) return;
    const img = new Image();
    img.onload = () => {
      imageObjRef.current = img;
      drawCropped();
    };
    img.src = rawImageUrl;
    return () => {
      URL.revokeObjectURL(rawImageUrl);
    };
  }, [rawImageUrl, drawCropped]);

  useEffect(() => {
    if (rawImageUrl) drawCropped();
  }, [rawImageUrl, drawCropped]);

  const handleFilePick = (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Choose a JPG, PNG, or WebP image for your profile picture.");
      return;
    }
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setRawImageUrl(URL.createObjectURL(file));
  };

  const handleUploadCropped = async () => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    setUploading(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.9),
      );
      if (!blob) {
        toast.error("Could not prepare the cropped image.");
        return;
      }
      const fd = new FormData();
      fd.append("purpose", "avatar");
      fd.append("file", new File([blob], "avatar.webp", { type: "image/webp" }));

      const res = await fetch("/api/media/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        toast.error(data.error ?? "Avatar upload failed.");
        return;
      }

      setAvatarUrl(data.url);
      setRawImageUrl(null);
      requestAnimationFrame(() => {
        formRef.current?.requestSubmit();
      });
    } catch {
      toast.error("Could not upload profile picture.");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAvatar = () => {
    setRawImageUrl(null);
    setAvatarUrl("");
    requestAnimationFrame(() => {
      formRef.current?.requestSubmit();
    });
  };

  return (
    <div className="space-y-4 rounded-lg border border-line bg-forest/40 p-5">
      <FormMessage state={state} />

      <div className="flex flex-wrap items-center gap-5">
        {avatarUrl && !rawImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl}
            alt={name}
            referrerPolicy="no-referrer"
            className="size-20 rounded-full border border-line bg-ink object-cover"
          />
        ) : !rawImageUrl ? (
          <div className="flex size-20 items-center justify-center rounded-full border border-line bg-ink font-serif text-2xl text-lime">
            {initials(name)}
          </div>
        ) : null}

        <div className="space-y-2">
          <p className="field-label">{target === "primary" ? "Profile picture" : "Second profile picture"}</p>
          <p className="text-xs text-muted">
            JPG, PNG or WebP. Crop and preview before saving.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <input
              ref={fileRef}
              type="file"
              aria-label="Choose profile picture"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = "";
                if (file) handleFilePick(file);
              }}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={uploading || pending}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="size-3.5" aria-hidden />
              {avatarUrl ? "Change photo" : "Upload photo"}
            </Button>
            {avatarUrl ? (
              <Button
                variant="danger"
                size="sm"
                disabled={uploading || pending}
                onClick={handleRemoveAvatar}
              >
                <Trash2 className="size-3.5" aria-hidden />
                Remove
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {rawImageUrl ? (
        <div className="space-y-4 border-t border-line pt-4">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <canvas
              ref={previewCanvasRef}
              className="size-36 shrink-0 rounded-full border-2 border-lime/60 bg-ink"
            />
            <div className="flex-1 space-y-3">
              <div>
                <label htmlFor="dp-zoom" className="label mb-1 block text-muted">
                  Zoom ({zoom.toFixed(1)}x)
                </label>
                <input
                  id="dp-zoom"
                  type="range"
                  min={1}
                  max={2.6}
                  step={0.1}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-lime"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="dp-x" className="label mb-1 block text-muted">
                    Horizontal adjust
                  </label>
                  <input
                    id="dp-x"
                    type="range"
                    min={-100}
                    max={100}
                    value={offsetX}
                    onChange={(e) => setOffsetX(Number(e.target.value))}
                    className="w-full accent-lime"
                  />
                </div>
                <div>
                  <label htmlFor="dp-y" className="label mb-1 block text-muted">
                    Vertical adjust
                  </label>
                  <input
                    id="dp-y"
                    type="range"
                    min={-100}
                    max={100}
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="w-full accent-lime"
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={uploading} onClick={() => void handleUploadCropped()}>
              {uploading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null}
              {uploading ? "Uploading…" : "Save cropped photo"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setRawImageUrl(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      <form ref={formRef} action={action} className="hidden">
        <input type="hidden" name="avatarUrl" value={avatarUrl} />
        <input type="hidden" name="avatarTarget" value={target} />
      </form>
    </div>
  );
}
