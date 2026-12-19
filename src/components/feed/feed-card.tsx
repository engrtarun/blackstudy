"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  BookOpen,
  Check,
  ClipboardCheck,
  FileCode2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Info,
  Layers,
  Play,
  Plus,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { isBookmarked, subscribeToShelf, toggleBookmark } from "@/lib/shelf";
import { cn } from "@/lib/utils";
import { FeedQuickPreview } from "./feed-quick-preview";
import type { FeedCardItem, FeedCardKind, FeedResourceSubtype } from "./feed-types";

const kindIcon: Record<FeedCardKind, LucideIcon> = {
  article: FileText,
  subject: BookOpen,
  resource: Layers,
  programme: GraduationCap,
  exam: ClipboardCheck,
};

const resourceSubtypeMeta: Record<
  FeedResourceSubtype,
  {
    label: string;
    icon: LucideIcon;
    badgeClass: string;
    accentBar: string;
    tintClass: string;
  }
> = {
  note: {
    label: "Note",
    icon: FileText,
    badgeClass: "bg-emerald-400 text-black",
    accentBar: "bg-emerald-400",
    tintClass: "from-emerald-950/55 via-black/30 to-transparent",
  },
  paper: {
    label: "Paper",
    icon: FileSpreadsheet,
    badgeClass: "bg-amber-300 text-black",
    accentBar: "bg-amber-300",
    tintClass: "from-amber-950/55 via-black/30 to-transparent",
  },
  video: {
    label: "Video",
    icon: Play,
    badgeClass: "bg-sky-400 text-black",
    accentBar: "bg-sky-400",
    tintClass: "from-sky-950/55 via-black/30 to-transparent",
  },
  resource: {
    label: "Book",
    icon: FileCode2,
    badgeClass: "bg-violet-300 text-black",
    accentBar: "bg-violet-300",
    tintClass: "from-violet-950/55 via-black/30 to-transparent",
  },
};

/** Title-card art for items with no image: label, texture and a kind glyph. */
const kindArt: Record<FeedCardKind, { label: string; gradient: string }> = {
  article: { label: "Article", gradient: "from-[#1c2b23] via-[#0c1712] to-black" },
  subject: { label: "Subject", gradient: "from-[#17382b] via-[#0a1f17] to-black" },
  resource: { label: "Library", gradient: "from-[#172930] via-[#0a161b] to-black" },
  programme: { label: "Programme", gradient: "from-[#262033] via-[#131020] to-black" },
  exam: { label: "Exam", gradient: "from-[#302114] via-[#1a1008] to-black" },
};

/**
 * One 16:9 tile in a feed row or category grid. Resource cards sharing a
 * subject cover carry a distinct color accent bar, kind icon badge, and an
 * always-visible title strip so sibling cards read differently in a glance.
 * Hover effects are gated behind `@media(hover:hover)` so touch devices never
 * get stuck in a hovered state, and phone users can tap Info or long-press a
 * card to open a quick preview sheet with Save.
 */
export function FeedCard({
  item,
  variant = "standard",
  onPreview,
  onPreviewLeave,
  className,
}: {
  item: FeedCardItem;
  variant?: "standard" | "portrait";
  onPreview?: (item: FeedCardItem, element: HTMLElement) => void;
  onPreviewLeave?: () => void;
  className?: string;
}) {
  const [quickPreviewOpen, setQuickPreviewOpen] = useState(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressedRef = useRef(false);

  const saved = useSyncExternalStore(
    subscribeToShelf,
    () => (item.save ? isBookmarked(item.save.slug) : false),
    () => false,
  );

  const subtype = item.resourceKind ? resourceSubtypeMeta[item.resourceKind] : null;
  const Icon = subtype ? subtype.icon : kindIcon[item.kind];
  // Cards with a shared subject cover (notes/papers/books) keep their title
  // visible even on desktop so identical thumbnails are never ambiguous.
  const alwaysShowCaption = variant === "portrait" || Boolean(subtype);

  function clearLongPress() {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  function handleTouchStart() {
    longPressedRef.current = false;
    clearLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressedRef.current = true;
      setQuickPreviewOpen(true);
    }, 480);
  }

  function handleSave() {
    if (!item.save) return;
    const nowSaved = toggleBookmark(item.save);
    toast.success(nowSaved ? "Saved to your Saved shelf." : "Removed from Saved.");
  }

  return (
    <>
      <div
        className={cn(
          "group min-w-0 shrink-0 snap-start",
          className ? className : variant === "portrait" ? "feed-card--portrait" : "feed-card",
        )}
        onMouseEnter={(event) => {
          if (typeof window !== "undefined" && !window.matchMedia("(hover: hover)").matches) {
            return;
          }
          onPreview?.(item, event.currentTarget);
        }}
        onMouseLeave={() => onPreviewLeave?.()}
      >
        <div
          data-theme-lock="dark"
          className={cn(
            "relative overflow-hidden rounded-[6px] bg-forest ring-1 ring-white/0 transition duration-200 [@media(hover:hover)]:group-hover:ring-white/70 group-focus-within:ring-white/70",
            variant === "portrait" ? "aspect-[2/3]" : "aspect-video",
          )}
        >
          {/* Distinct top accent stripe for resource kinds sharing subject art */}
          {subtype ? (
            <span
              aria-hidden
              className={cn("absolute inset-x-0 top-0 z-20 h-[3px]", subtype.accentBar)}
            />
          ) : null}

          <Link
            href={item.href}
            aria-label={`Open ${item.title}`}
            onTouchStart={handleTouchStart}
            onTouchEnd={clearLongPress}
            onTouchMove={clearLongPress}
            onTouchCancel={clearLongPress}
            onClick={(event) => {
              if (longPressedRef.current) {
                event.preventDefault();
                longPressedRef.current = false;
              }
            }}
            className="absolute inset-0 z-10 block rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white"
          >
            {item.image ? (
              <>
                {/* Subject covers are wide banners with type printed right up to
                    their edges. Contain them so the whole cover is legible; a
                    blurred copy fills the letterbox instead of bare black. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 size-full scale-110 object-cover opacity-30 blur-md"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.image}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className={cn(
                    "absolute inset-0 size-full transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-[1.03]",
                    variant === "portrait" ? "object-cover" : "object-contain",
                  )}
                />
                <div
                  aria-hidden
                  className={cn(
                    "absolute inset-0 bg-gradient-to-t transition-opacity duration-200",
                    subtype ? subtype.tintClass : "from-black/90 via-black/25 to-transparent",
                    alwaysShowCaption
                      ? "opacity-100"
                      : "opacity-100 lg:opacity-0 [@media(hover:hover)]:lg:group-hover:opacity-100 lg:group-focus-within:opacity-100",
                  )}
                />
                <div
                  className={cn(
                    "absolute inset-x-3 bottom-2.5 z-10 transition-opacity duration-200",
                    alwaysShowCaption
                      ? item.save
                        ? "pr-16 lg:pr-10 opacity-100"
                        : "pr-9 lg:pr-2 opacity-100"
                      : "pr-16 lg:pr-10 opacity-100 lg:opacity-0 [@media(hover:hover)]:lg:group-hover:opacity-100 lg:group-focus-within:opacity-100",
                  )}
                >
                  <span
                    className={cn(
                      "line-clamp-2 font-semibold leading-snug text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]",
                      variant === "portrait" ? "font-serif text-base sm:text-lg" : "text-[0.82rem]",
                    )}
                  >
                    {item.title}
                  </span>
                  {item.meta ? (
                    <span className="mt-0.5 block truncate text-[10px] font-medium text-white/80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                      {item.meta}
                    </span>
                  ) : null}
                </div>
              </>
            ) : (
              <div
                className={cn(
                  "absolute inset-0 bg-gradient-to-br",
                  kindArt[item.kind].gradient,
                )}
              >
                <div aria-hidden className="dot-grid absolute inset-0 opacity-60" />
                <div
                  aria-hidden
                  className="absolute inset-0 bg-[radial-gradient(120%_90%_at_12%_0%,rgba(255,255,255,0.09),transparent_62%)]"
                />
                <span className="label absolute left-3 top-3 z-10 text-lime/70">
                  {subtype ? subtype.label : kindArt[item.kind].label}
                </span>
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid size-10 place-items-center rounded-full border border-paper/15 bg-black/20">
                    <Icon className="size-4 text-paper/45" aria-hidden strokeWidth={1.5} />
                  </span>
                </span>
                <div className="absolute inset-x-3 bottom-3 z-10 pr-16 lg:pr-10">
                  <p className="line-clamp-2 font-serif text-[0.9rem] leading-[1.14] text-white">
                    {item.title}
                  </p>
                  {item.meta ? (
                    <p className="mt-1 truncate text-[10px] uppercase tracking-[0.08em] text-white/55">
                      {item.meta}
                    </p>
                  ) : null}
                </div>
              </div>
            )}

            {/* Top-right kind badge (color-coded for resources) */}
            {subtype ? (
              <span
                className={cn(
                  "absolute right-1.5 top-2 z-10 inline-flex items-center gap-1 rounded-[3px] px-1.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-[0.05em] shadow-sm",
                  subtype.badgeClass,
                )}
              >
                <Icon className="size-2.5" aria-hidden strokeWidth={2.4} />
                {subtype.label}
              </span>
            ) : item.badge ? (
              <span className="absolute right-1.5 top-1.5 z-10 rounded-[2px] bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-[0.05em] text-black">
                {item.badge}
              </span>
            ) : null}
          </Link>

          {/* Subtle mobile info button for quick summary preview sheet */}
          <button
            type="button"
            onClick={() => setQuickPreviewOpen(true)}
            aria-label={`Quick preview ${item.title}`}
            className="absolute bottom-2 right-2 z-20 grid size-7 place-items-center rounded-full bg-black/65 text-white/90 backdrop-blur-sm transition hover:bg-black/85 hover:text-white lg:hidden"
          >
            <Info className="size-3.5" aria-hidden />
          </button>

          {item.save ? (
            <button
              type="button"
              onClick={handleSave}
              aria-pressed={saved}
              aria-label={saved ? `Remove ${item.title} from Saved` : `Save ${item.title} for later`}
              className={cn(
                "absolute bottom-2 z-20 grid size-7 place-items-center rounded-full bg-black/65 text-white backdrop-blur-sm transition hover:bg-black/85 lg:size-8 lg:right-2",
                item.save ? "right-10" : "right-2",
                saved
                  ? "text-lime opacity-100"
                  : "opacity-100 lg:opacity-0 [@media(hover:hover)]:lg:group-hover:opacity-100 lg:group-focus-within:opacity-100",
              )}
            >
              {saved ? (
                <Check className="size-3.5 lg:size-4" aria-hidden />
              ) : (
                <Plus className="size-3.5 lg:size-4" aria-hidden />
              )}
            </button>
          ) : null}
        </div>
      </div>

      {quickPreviewOpen ? (
        <FeedQuickPreview item={item} onClose={() => setQuickPreviewOpen(false)} />
      ) : null}
    </>
  );
}
