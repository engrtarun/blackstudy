"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import gsap from "gsap";
import { isBookmarked, subscribeToShelf, toggleBookmark } from "@/lib/shelf";
import { cn } from "@/lib/utils";
import type { FeedHeroSlide } from "./feed-types";

const INTERVAL_MS = 7000;
// Same 5% gutter as the reference wall; rows and hero share it so the left
// edge runs in one straight line from the billboard down to the shelves.
const GUTTER = "clamp(24px, 4.7vw, 90px)";

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Full-bleed billboard: one slide visible at a time, cross-fading on a timer.
 * GSAP owns the per-slide motion — a slow ken-burns push on the art and a
 * staggered rise on the copy — and both stand down under reduced motion. The
 * timer pauses while the pointer or keyboard focus is inside, and the
 * rotation control (APG) lets the reader stop it for good.
 */
export function FeedHero({ slides }: { slides: FeedHeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // Explicit stop from the reader (APG: an auto-rotating carousel needs a
  // rotation control; hover/focus pause alone is not one).
  const [userPaused, setUserPaused] = useState(false);
  // Slides whose local video failed to load fall back to the poster image.
  const [failedVideos, setFailedVideos] = useState<string[]>([]);
  // Trailers autoplay muted (browser policy); the reference puts a speaker
  // toggle on the billboard so a reader can opt into sound.
  const [muted, setMuted] = useState(true);
  const sectionRef = useRef<HTMLElement>(null);
  const count = slides.length;

  const goTo = useCallback(
    (next: number) => setIndex(((next % count) + count) % count),
    [count],
  );

  useEffect(() => {
    if (count < 2 || paused || userPaused) return;
    if (prefersReducedMotion()) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, userPaused]);

  // One speaker state for the active trailer. Kept separate from the slide
  // effect so toggling sound does not restart the ken-burns or the copy rise.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    section.querySelectorAll<HTMLVideoElement>("video").forEach((video) => {
      video.muted = muted;
    });
  }, [muted]);

  // Per-slide entrance: art pushes in slowly for the whole slide duration,
  // copy rises in a stagger right after the cross-fade starts.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    // Local background videos: only the active slide plays, and reduced
    // motion holds the poster's first frame instead of moving footage.
    const reduced = prefersReducedMotion();
    const videos = Array.from(section.querySelectorAll<HTMLVideoElement>("video"));
    videos.forEach((video) => {
      const owner = video.closest<HTMLElement>("[data-hero-slide]");
      const isActive = owner?.dataset.heroSlide === String(index);
      if (!isActive || reduced) {
        video.pause();
        if (reduced) video.currentTime = 0;
      } else {
        void video.play().catch(() => {});
      }
    });
    if (reduced) return;

    const context = gsap.context(() => {
      // The topmost media layer wins: a video sits above its poster image.
      const mediaLayers = section.querySelectorAll<HTMLElement>(
        `[data-hero-slide="${index}"] [data-hero-media]`,
      );
      const media = mediaLayers[mediaLayers.length - 1];
      if (media) {
        gsap.fromTo(
          media,
          { scale: 1.07 },
          { scale: 1, duration: INTERVAL_MS / 1000, ease: "none" },
        );
      }
      const content = section.querySelector(`[data-hero-slide="${index}"] [data-hero-content]`);
      if (content) {
        gsap.fromTo(
          content.querySelectorAll("[data-hero-anim]"),
          { y: 26, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.55,
            stagger: 0.07,
            delay: 0.12,
            ease: "power3.out",
            overwrite: true,
          },
        );
      }
    }, section);
    return () => context.revert();
  }, [index]);

  if (count === 0) return null;
  const slide = slides[index];

  return (
    <section
      ref={sectionRef}
      aria-label="Featured"
      aria-roledescription="carousel"
      /* Cinematic billboard: its gradients are baked against a dark canvas
         (from-ink, text-paper), so lock the palette to dark instead of
         letting the light theme wash the art white. Same pattern as the auth
         art and subscription window. */
      data-theme-lock="dark"
      className="group/hero relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Rotation control first in the tab order, per the APG carousel pattern.
          The reference shows only the dots, so the stop/start control stays
          invisible until it is keyboard-focused. */}
      {count > 1 ? (
        <div className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center">
          <button
            type="button"
            onClick={() => setUserPaused((value) => !value)}
            aria-label={userPaused ? "Start slide rotation" : "Stop slide rotation"}
            className="absolute right-full mr-2 grid size-6 place-items-center rounded-full text-white/60 opacity-0 transition hover:text-white focus-visible:opacity-100"
          >
            {userPaused ? (
              <Play className="size-3 fill-current" aria-hidden />
            ) : (
              <Pause className="size-3 fill-current" aria-hidden />
            )}
          </button>
          <div role="group" aria-label="Choose feature" className="flex items-center gap-2">
            {slides.map((entry, i) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Feature ${i + 1}: ${entry.title}`}
                aria-current={i === index ? "true" : undefined}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === index ? "w-6 bg-white" : "w-1.5 bg-white/35 hover:bg-white/60",
                )}
              />
            ))}
          </div>
        </div>
      ) : null}

      <div
        aria-atomic="false"
        aria-live={userPaused ? "polite" : "off"}
        className="relative h-[72vh] min-h-[560px] max-h-[860px] overflow-hidden"
      >
        {slides.map((entry, i) => {
          const active = i === index;
          return (
            <div
              key={entry.id}
              data-hero-slide={i}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}: ${entry.title}`}
              aria-hidden={!active}
              className={cn(
                "absolute inset-0 transition-opacity duration-700 ease-out",
                active ? "opacity-100" : "pointer-events-none opacity-0",
              )}
            >
              {entry.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  data-hero-media
                  src={entry.image}
                  alt=""
                  referrerPolicy="no-referrer"
                  loading={active ? "eager" : "lazy"}
                  fetchPriority={active ? "high" : "low"}
                  decoding="async"
                  className="absolute inset-0 size-full object-cover object-top"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-forest via-ink to-black" />
              )}
              {entry.video && !failedVideos.includes(entry.id) ? (
                // Locally hosted mp4 trailer over the poster; a broken file
                // drops back to the image via onError.
                <video
                  data-hero-media
                  src={entry.video}
                  poster={entry.image}
                  muted={muted}
                  loop
                  playsInline
                  preload="metadata"
                  aria-hidden
                  onError={() =>
                    setFailedVideos((list) =>
                      list.includes(entry.id) ? list : [...list, entry.id],
                    )
                  }
                  className="absolute inset-0 size-full object-cover"
                />
              ) : null}
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-black/15"
              />
              <div
                aria-hidden
                className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/80 via-black/25 to-transparent"
              />
              <div
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black via-black/70 to-transparent"
              />
              <div
                data-hero-content
                style={{ paddingInline: GUTTER }}
                className="relative flex h-full flex-col justify-end pb-16"
              >
                <div className="max-w-3xl">
                  <p data-hero-anim className="label text-lime">
                    {entry.eyebrow}
                  </p>
                  <h2
                    data-hero-anim
                    className="mt-3 font-serif text-[2.1rem] leading-[1.04] tracking-[-0.025em] text-white md:text-[2.9rem] xl:text-[3.6rem]"
                  >
                    {entry.title}
                  </h2>
                  <p
                    data-hero-anim
                    className="mt-4 line-clamp-2 max-w-2xl text-sm leading-relaxed text-white/75 md:text-base"
                  >
                    {entry.dek}
                  </p>
                  {entry.meta ? (
                    <p data-hero-anim className="mt-2.5 text-sm text-white/55">
                      {entry.meta}
                    </p>
                  ) : null}
                  <div data-hero-anim className="mt-6 flex flex-wrap items-center gap-4">
                    <Link
                      href={entry.href}
                      className="inline-flex min-h-14 items-center gap-3 rounded-md bg-white px-6 text-base font-bold text-black shadow-[0_10px_30px_-14px_rgba(0,0,0,0.9)] transition hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white xl:min-h-[72px] xl:px-7 xl:text-lg"
                    >
                      <Play className="size-5 fill-current xl:size-6" aria-hidden />
                      {entry.cta}
                    </Link>
                    <SlideSave entry={entry} />
                    <Link
                      href={entry.href}
                      aria-label={`Open ${entry.title}`}
                      className="grid size-14 place-items-center rounded-full bg-[#2e2e2e] text-white transition hover:bg-[#3d3d3d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white xl:size-16"
                    >
                      <Info className="size-6 xl:size-7" aria-hidden />
                    </Link>
                  </div>
                  <p
                    data-hero-anim
                    className="mt-4 flex items-center gap-2 text-sm text-white/80"
                  >
                    <ShieldCheck className="size-4 shrink-0 text-lime" aria-hidden />
                    Watch for free · no login needed
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {slide.video && !failedVideos.includes(slide.id) ? (
        <button
          type="button"
          onClick={() => setMuted((value) => !value)}
          aria-label={muted ? "Unmute featured video" : "Mute featured video"}
          aria-pressed={!muted}
          style={{ right: GUTTER }}
          className="absolute top-24 z-20 grid size-11 place-items-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md transition hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:top-28 motion-reduce:hidden"
        >
          {muted ? (
            <VolumeX className="size-5" aria-hidden />
          ) : (
            <Volume2 className="size-5" aria-hidden />
          )}
        </button>
      ) : null}

      {slide.chip ? (
        <span
          style={{ right: GUTTER }}
          className="absolute bottom-6 z-10 rounded-[4px] border border-white/35 bg-black/30 px-2 py-1 text-[11px] font-semibold tracking-[0.08em] text-white/90 backdrop-blur-sm"
        >
          {slide.chip}
        </span>
      ) : null}

      {count > 1 ? (
        <>
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            aria-label="Previous feature"
            className="absolute left-3 top-[42%] hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white/90 opacity-0 backdrop-blur-sm transition hover:bg-black/70 hover:text-white focus-visible:opacity-100 group-hover/hero:opacity-100 lg:grid"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            aria-label="Next feature"
            className="absolute right-3 top-[42%] hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white/90 opacity-0 backdrop-blur-sm transition hover:bg-black/70 hover:text-white focus-visible:opacity-100 group-hover/hero:opacity-100 lg:grid"
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </>
      ) : null}
    </section>
  );
}

/** Round Save toggle for one hero slide; kept out of the slide map so the
 *  shelf hook runs at a stable call site. */
function SlideSave({ entry }: { entry: FeedHeroSlide }) {
  const saved = useSyncExternalStore(
    subscribeToShelf,
    () => (entry.save ? isBookmarked(entry.save.slug) : false),
    () => false,
  );
  if (!entry.save) return null;

  return (
    <button
      type="button"
      onClick={() => {
        const nowSaved = toggleBookmark(entry.save!);
        toast.success(nowSaved ? "Saved to your Saved shelf." : "Removed from Saved.");
      }}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${entry.title} from Saved` : `Save ${entry.title} for later`}
      className={cn(
        "grid size-14 place-items-center rounded-full bg-[#2e2e2e] transition hover:bg-[#3d3d3d] xl:size-16",
        saved ? "text-lime" : "text-white",
      )}
    >
      {saved ? (
        <Check className="size-6 xl:size-7" aria-hidden />
      ) : (
        <Plus className="size-6 xl:size-7" aria-hidden />
      )}
    </button>
  );
}
