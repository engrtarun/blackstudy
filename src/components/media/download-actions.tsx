import { ExternalLink } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { DownloadButton } from "@/components/media/download-button";
import { DownloadMenu } from "@/components/media/download-menu";
import type { DownloadTarget } from "@/lib/video-download/target";

export type DownloadActionsProps = {
  targets: DownloadTarget[];
  watchHref: string;
  className?: string;
};

/**
 * The one place that turns download targets into controls. External targets
 * share a menu; a self-hosted target keeps the existing prepared-file button;
 * no targets fall back to YouTube.
 */
export function DownloadActions({
  targets,
  watchHref,
  className,
}: DownloadActionsProps) {
  const external = targets.filter((target) => target.external);
  const self = targets.find((target) => !target.external);

  if (external.length > 0) {
    return (
      <div className={className ?? "flex flex-col items-start gap-2"}>
        <DownloadMenu targets={external} />
        <span className="text-xs text-muted">Opens in a new tab</span>
      </div>
    );
  }

  if (self) {
    return (
      <DownloadButton
        href={self.href}
        watchHref={watchHref}
        label={self.label}
        hint={self.hint}
        className={className}
      />
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a
        href={watchHref}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonStyles({
          variant: "outline",
          size: "sm",
          className: "min-h-10",
        })}
      >
        Watch on YouTube
        <ExternalLink className="size-3.5" aria-hidden />
      </a>
      <span className="text-xs text-muted">Opens in a new tab</span>
    </div>
  );
}
