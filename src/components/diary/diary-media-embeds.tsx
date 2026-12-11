import Link from "next/link";
import { diaryMediaEmbed } from "@/lib/diary-media";

export function DiaryMediaEmbeds({ links, compact = false }: { links: string[]; compact?: boolean }) {
  if (!links.length) return null;
  return <div className={`space-y-3 ${compact ? "mt-3" : "mt-5"}`}>
    {links.map((link) => {
      const media = diaryMediaEmbed(link);
      if (media.kind === "image") return <figure key={link} className="overflow-hidden rounded-lg border border-line bg-forest"><img src={media.src} alt={media.label} referrerPolicy="no-referrer" loading="lazy" className="max-h-[28rem] w-full object-contain"/><figcaption className="px-3 py-2 text-xs text-muted">{media.label} · linked image</figcaption></figure>;
      if (media.kind === "video") return <figure key={link} className="overflow-hidden rounded-lg border border-line bg-black"><video src={media.src} controls preload="metadata" className="max-h-[30rem] w-full"/><figcaption className="px-3 py-2 text-xs text-muted">{media.label} · linked video</figcaption></figure>;
      if (media.kind === "audio") return <figure key={link} className="rounded-lg border border-line bg-forest p-3"><figcaption className="mb-2 text-xs text-muted">{media.label} · linked audio</figcaption><audio src={media.src} controls preload="metadata" className="w-full"/></figure>;
      if (media.kind === "iframe") return <figure key={link} className="overflow-hidden rounded-lg border border-line bg-black"><iframe src={media.src} title={media.label} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen className="aspect-video w-full"/><figcaption className="px-3 py-2 text-xs text-muted"><Link href={media.url} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">Open {media.label}</Link></figcaption></figure>;
      return <p key={link} className="text-sm"><Link href={media.url} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-lime underline underline-offset-4">{media.label || "Open linked media"}</Link></p>;
    })}
    <p className="text-[11px] leading-5 text-muted">Linked media loads from its host when opened. Only use links you trust.</p>
  </div>;
}
