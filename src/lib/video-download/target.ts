import {
  EXTERNAL_PROVIDERS,
  type ExternalProviderId,
} from "./external";

/** One row in the download menu, or the single self-hosted button. */
export type DownloadTarget = {
  /** Provider id (`ssyoutube`, `genyt`, `self`). Unique within a page. */
  id: string;
  label: string;
  hint?: string;
  href: string;
  /** True for a third-party page; false for our `/api/videos/...` route. */
  external: boolean;
};

export function buildExternalTarget(
  id: ExternalProviderId,
  youtubeId: string,
): DownloadTarget {
  const provider = EXTERNAL_PROVIDERS[id];
  return {
    id,
    label: provider.label,
    hint: provider.hint,
    href: provider.build(youtubeId),
    external: true,
  };
}
