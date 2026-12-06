import { cn } from "@/lib/utils";

const tones = {
  neutral: "border-line text-muted",
  lime: "border-lime/35 bg-lime/10 text-lime",
  quiet: "border-paper/25 bg-paper/5 text-paper/75",
  solid: "border-transparent bg-card text-muted",
  warning: "border-[#6d4a25] bg-[#2b1f12] text-[#e7b37a]",
} as const;

export function Badge({
  children,
  tone = "neutral",
  className,
  title,
}: {
  children: React.ReactNode;
  tone?: keyof typeof tones;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "label inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 leading-none",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
