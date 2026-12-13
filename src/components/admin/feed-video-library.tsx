"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { deleteFeedVideoAction } from "@/lib/actions/admin-feed-videos";
import { HERO_SLOT_COUNT } from "@/lib/feed-hero-slots";
import { formatVideoBytes, type VideoAsset } from "@/lib/video-assets";

type Props = {
  assets: VideoAsset[];
  maxBytes: number;
  configured: boolean;
  repo: string;
  tag: string;
  error?: string | null;
};

/**
 * GitHub Releases video library for /admin/feed.
 *
 * Upload runs through `/admin/api/feed-videos` (a route handler, so it is not
 * bound by the 1 MB Server Action body limit) and streams progress from XHR.
 * Every uploaded file gets an immutable path; "Use in slot" drops that path
 * into one of the nine hero forms below.
 */
export function FeedVideoLibrary({ assets, maxBytes, configured, repo, tag, error }: Props) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<string | null>(error ?? null);
  const [slotByAsset, setSlotByAsset] = useState<Record<number, number>>({});

  function upload(form: HTMLFormElement) {
    const input = form.elements.namedItem("file");
    if (!(input instanceof HTMLInputElement) || !input.files?.length) {
      setMessage("Choose a video file first.");
      return;
    }
    const file = input.files[0];
    if (file.size > maxBytes) {
      setMessage(`Video is too large. The limit is ${formatVideoBytes(maxBytes)} per file.`);
      return;
    }

    setBusy(true);
    setProgress(0);
    setMessage(null);

    const body = new FormData();
    body.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/admin/api/feed-videos");
    xhr.responseType = "json";
    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        setProgress(Math.round((event.loaded / event.total) * 100));
      }
    });
    xhr.addEventListener("load", () => {
      setBusy(false);
      const payload = (xhr.response ?? {}) as { error?: string; asset?: VideoAsset };
      if (xhr.status >= 200 && xhr.status < 300 && payload.asset) {
        toast.success(`${payload.asset.name} uploaded.`);
        form.reset();
        setProgress(0);
        router.refresh();
        return;
      }
      setMessage(payload.error ?? "Upload failed. Try again.");
    });
    xhr.addEventListener("error", () => {
      setBusy(false);
      setMessage("The upload connection dropped. Try again.");
    });
    xhr.send(body);
  }

  function fillSlot(asset: VideoAsset) {
    const slot = slotByAsset[asset.id] ?? 1;
    const field = document.getElementById(`slot-${slot}-videoUrl`);
    if (!(field instanceof HTMLInputElement)) {
      setMessage(`Slot ${slot} form is not on this page. Reload and try again.`);
      return;
    }
    field.value = asset.path;
    field.scrollIntoView({ behavior: "smooth", block: "center" });
    field.focus();
    toast.success(`Path filled into slot ${slot}. Save that slot to apply it.`);
  }

  async function copyPath(asset: VideoAsset) {
    try {
      await navigator.clipboard.writeText(asset.path);
      toast.success("Video path copied.");
    } catch {
      setMessage(`Copy failed. The path is ${asset.path}`);
    }
  }

  if (!configured) {
    return (
      <div className="space-y-3 border border-line p-4 text-xs leading-relaxed text-muted">
        <p className="text-sm font-semibold text-paper">GitHub video storage is not connected.</p>
        <p>
          Create a fine-grained personal access token for{" "}
          <code className="text-paper/80">{repo}</code> with{" "}
          <strong className="text-paper/80">Contents: read and write</strong>, then set it as a
          Worker secret:
        </p>
        <pre className="overflow-x-auto rounded-sm bg-black/30 p-3 text-[11px] text-paper/80">
          <code>{`bunx wrangler secret put GITHUB_VIDEO_TOKEN`}</code>
        </pre>
        <p>
          Optional vars: <code className="text-paper/80">GITHUB_VIDEO_REPO</code> (default{" "}
          <code className="text-paper/80">{repo}</code>) and{" "}
          <code className="text-paper/80">GITHUB_VIDEO_TAG</code> (release tag, default{" "}
          <code className="text-paper/80">{tag}</code>). Uploads go to that release; the feed
          streams them through this site, and visitors cache them in IndexedDB.
        </p>
        <p>
          Until then, a locally bundled file under <code className="text-paper/80">public/videos/hero/</code>{" "}
          still works when pasted into a slot.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form
        ref={formRef}
        className="space-y-3 border border-line p-4"
        onSubmit={(event) => {
          event.preventDefault();
          upload(event.currentTarget);
        }}
      >
        <div>
          <label htmlFor="feed-video-file" className="label mb-1.5 block text-muted">
            Upload trailer to GitHub Releases
          </label>
          <input
            id="feed-video-file"
            name="file"
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
            className="field file:mr-3 file:rounded-sm file:border-0 file:bg-lime file:px-3 file:py-1 file:text-xs file:font-semibold file:text-ink"
            disabled={busy}
          />
        </div>
        <p className="text-[11px] leading-relaxed text-muted">
          MP4, WebM or MOV up to {formatVideoBytes(maxBytes)}. Files land as assets on the{" "}
          <code className="text-paper/80">{tag}</code> release of{" "}
          <code className="text-paper/80">{repo}</code>. The repo itself does not grow.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-sm bg-lime px-4 py-2 text-xs font-semibold text-ink transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? `Uploading ${progress}%` : "Upload video"}
          </button>
          {busy ? (
            <span className="text-xs text-muted" aria-live="polite">
              {progress}% · keep this tab open
            </span>
          ) : null}
        </div>
        {message ? (
          <p className="text-xs text-red-300" role="alert">
            {message}
          </p>
        ) : null}
      </form>

      <div className="border border-line">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Release videos
          </h3>
          <span className="text-[11px] text-muted">
            {assets.length} file{assets.length === 1 ? "" : "s"}
          </span>
        </div>
        {assets.length === 0 ? (
          <p className="px-4 py-4 text-xs text-muted">No videos uploaded yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {assets.map((asset) => {
              const slot = slotByAsset[asset.id] ?? 1;
              return (
                <li key={asset.id} className="space-y-2 px-4 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="break-all text-sm text-paper">{asset.name}</p>
                    <p className="text-[11px] text-muted">
                      {formatVideoBytes(asset.size)} · {asset.createdAt.slice(0, 10)}
                    </p>
                  </div>
                  <p className="break-all font-mono text-[11px] text-muted">{asset.path}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[11px] text-muted">
                      Use in
                      <select
                        aria-label={`Slot for ${asset.name}`}
                        value={slot}
                        onChange={(event) =>
                          setSlotByAsset((current) => ({
                            ...current,
                            [asset.id]: Number(event.target.value),
                          }))
                        }
                        className="rounded-sm border border-line bg-black/30 px-1.5 py-1 text-[11px] text-paper"
                      >
                        {Array.from({ length: HERO_SLOT_COUNT }, (_, index) => index + 1).map(
                          (value) => (
                            <option key={value} value={value}>
                              Slot {value}
                            </option>
                          ),
                        )}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => fillSlot(asset)}
                      className="rounded-sm border border-line px-2 py-1 text-[11px] font-semibold text-paper transition hover:border-paper/40"
                    >
                      Fill slot
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyPath(asset)}
                      className="rounded-sm border border-line px-2 py-1 text-[11px] text-muted transition hover:border-paper/40 hover:text-paper"
                    >
                      Copy path
                    </button>
                    <form
                      action={deleteFeedVideoAction}
                      onSubmit={(event) => {
                        if (
                          !window.confirm(
                            `Delete ${asset.name} from GitHub? Any slot using it will fall back to its poster.`,
                          )
                        ) {
                          event.preventDefault();
                        }
                      }}
                    >
                      <input type="hidden" name="assetId" value={asset.id} />
                      <button
                        type="submit"
                        className="rounded-sm border border-red-400/30 px-2 py-1 text-[11px] font-semibold text-red-300 transition hover:border-red-400/60"
                      >
                        Delete
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
