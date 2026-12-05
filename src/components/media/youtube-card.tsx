import { DownloadActions } from "@/components/media/download-actions";
import { cn } from "@/lib/utils";
import type { DownloadTarget } from "@/lib/video-download/target";

export type YouTubeVideo = {
  youtubeId: string;
  title: string;
  channel: string;
  uploaded: string;
};

export type YouTubeCardProps = {
  video: YouTubeVideo;
  /**
   * Omit (or pass an empty array) when this host has no downloader. The card
   * then shows a plain YouTube link instead of a button that would fail.
   */
  downloads?: DownloadTarget[] | null;
  /** Anchor id, e.g. "one-shot", so in-page nav can jump to the player. */
  id?: string;
  className?: string;
};

/**
 * Embed + title + download slot. Reusable for any subject or project: only the
 * YouTube id and an optional API route are needed.
 */
export function YouTubeCard({
  video,
  downloads,
  id,
  className,
}: YouTubeCardProps) {
  return (
    <div
      id={id}
      className={cn(
        "scroll-mt-24 rounded-lg border border-line bg-forest",
        className,
      )}
    >
      <div className="aspect-video overflow-hidden rounded-t-lg">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}`}
          title={video.title}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="size-full border-0"
        />
      </div>

      <div className="border-t border-line px-4 py-3">
        <p className="text-sm font-medium leading-snug text-paper">
          {video.title}
        </p>
        <p className="mt-1 text-xs text-muted">
          {video.channel} · {video.uploaded}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
        <DownloadActions
          targets={downloads ?? []}
          watchHref={`https://www.youtube.com/watch?v=${video.youtubeId}`}
        />
      </div>
    </div>
  );
}
