import { cn } from "@/lib/utils";

export function AvatarCycle({
  src,
  secondarySrc,
  alt,
  className,
}: {
  src: string | null;
  secondarySrc?: string | null;
  alt: string;
  className?: string;
}) {
  if (!src) return null;
  return <span className={cn("relative block overflow-hidden", className)}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={src} alt={alt} referrerPolicy="no-referrer" className={`size-full object-cover ${secondarySrc ? "avatar-cycle-primary" : ""}`} />
    {secondarySrc ? <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={secondarySrc} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="avatar-cycle-secondary absolute inset-0 size-full rounded-[inherit] object-cover" />
    </> : null}
  </span>;
}
