"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { updateAvatar } from "@/lib/actions/profile";
import { idleState } from "@/lib/validation";
import { FormMessage } from "@/components/forms/form-parts";
import {
  ImageEditorDialog,
  type AspectPreset,
} from "@/components/media/image-editor-dialog";
import { Button } from "@/components/ui/button";
import { initials } from "@/lib/utils";

const AVATAR_PRESETS: AspectPreset[] = [{ id: "square", label: "1:1", ratio: 1 }];

/**
 * Square DP picker backed by the shared image editor: pick a photo, frame it
 * with pinch/drag, rotate or mirror it, then upload a 640 px WebP.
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
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (state.status === "success") {
      window.dispatchEvent(new Event("blackstudy:auth-changed"));
      router.refresh();
    }
  }, [state.status, state.message, router]);

  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const handleFilePick = (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Choose a JPG, PNG, or WebP image for your profile picture.");
      return;
    }
    setPendingFile(file);
    setEditorOpen(true);
  };

  const handleSave = async (cropped: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("purpose", "avatar");
      fd.append("file", cropped);

      const res = await fetch("/api/media/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error ?? "Avatar upload failed.");
      }

      setAvatarUrl(data.url);
      requestAnimationFrame(() => {
        formRef.current?.requestSubmit();
      });
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveAvatar = () => {
    setAvatarUrl("");
    requestAnimationFrame(() => {
      formRef.current?.requestSubmit();
    });
  };

  return (
    <div className="space-y-4 rounded-lg border border-line bg-forest/40 p-5">
      <FormMessage state={state} />

      <div className="flex flex-wrap items-center gap-5">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl}
            alt={name}
            referrerPolicy="no-referrer"
            className="size-20 rounded-full border border-line bg-ink object-cover"
          />
        ) : (
          <div className="flex size-20 items-center justify-center rounded-full border border-line bg-ink font-serif text-2xl text-lime">
            {initials(name)}
          </div>
        )}

        <div className="space-y-2">
          <p className="field-label">
            {target === "primary" ? "Profile picture" : "Second profile picture"}
          </p>
          <p className="text-xs text-muted">
            JPG, PNG or WebP. Drag, zoom and rotate before saving.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <input
              ref={fileRef}
              type="file"
              aria-label="Choose profile picture"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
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

      <form ref={formRef} action={action} className="hidden">
        <input type="hidden" name="avatarUrl" value={avatarUrl} />
        <input type="hidden" name="avatarTarget" value={target} />
      </form>

      <ImageEditorDialog
        open={editorOpen}
        file={pendingFile}
        title={target === "primary" ? "Crop your profile photo" : "Crop your second photo"}
        description="Pinch or scroll to zoom. The circle preview uses the same square crop."
        presets={AVATAR_PRESETS}
        initialPresetId="square"
        maxWidth={640}
        quality={0.9}
        onClose={() => {
          setEditorOpen(false);
          setPendingFile(null);
        }}
        onSave={handleSave}
      />
    </div>
  );
}
