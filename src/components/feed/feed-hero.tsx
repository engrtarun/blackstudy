"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import gsap from "gsap";
import { isBookmarked, subscribeToShelf, toggleBookmark } from "@/lib/shelf";
import { primeFeedVideo } from "@/lib/video-cache";
import { isVideoAssetPath } from "@/lib/video-assets";
import { cn } from "@/lib/utils";
import type { FeedHeroSlide } from "./feed-types";

const INTERVAL_MS = 7000;
// Same 5% gutter as the reference wall; rows and hero share it so the left
// edge runs in one straight line from the billboard down to the shelves. The
// token tightens on phones so the wall matches the reference app.
const GUTTER = "var(--feed-gutter)";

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
  // GitHub-hosted trailers return an IndexedDB-backed object URL once cached;
  // until then the proxy URL streams normally. `videoCacheReady` keeps the
  // first <video> mount behind that lookup so a repeat visit never starts
  // network playback and then restarts on the object URL.
  const [cachedVideoSources, setCachedVideoSources] = useState<Record<string, string>>({});
  const [videoCacheReady, setVideoCacheReady] = useState(false);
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
    // A trailer owns its slide: the 7s shelf interval would chop a 45s video
    // halfway. The video's onEnded handler advances the carousel instead.
    const active = slides[index];
    const videoPlaying = Boolean(active?.video) && !failedVideos.includes(active.id);
    if (videoPlaying) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [count, paused, userPaused, index, slides, failedVideos]);

  // Warm the IndexedDB video cache once per slide set and swap in the object
  // URL when a trailer is already stored. Local (public/) videos skip this.
  useEffect(() => {
    let cancelled = false;
    const paths = [
      ...new Set(
        slides
          .map((entry) => entry.video)
          .filter((value): value is string => Boolean(value)),
      ),
    ];
    void Promise.all(
      paths.map(async (path) => {
        const url = await primeFeedVideo(path);
        if (!url || cancelled) return;
        setCachedVideoSources((current) =>
          current[path] === url ? current : { ...current, [path]: url },
        );
      }),
    ).finally(() => {
      if (!cancelled) setVideoCacheReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [slides]);

  // One speaker state for the active trailer. Kept separate from the slide
  // effect so toggling sound does not restart the ken-burns or the copy rise.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    section.querySelectorAll<HTMLVideoElement>("video").forEach((video) => {
      video.muted = muted;
    });
  }, [muted]);

  // Local background videos: only the active slide plays, and reduced
  // motion holds the poster's first frame instead of moving footage. Depends
  // on `videoCacheReady` because a GitHub-hosted <video> mounts one tick after
  // the IndexedDB lookup; without it the first impression would stay paused.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const reduced = prefersReducedMotion();
    const videos = Array.from(section.querySelectorAll<HTMLVideoElement>("video"));
    videos.forEach((video) => {
      const owner = video.closest<HTMLElement>("[data-hero-slide]");
      const isActive = owner?.dataset.heroSlide === String(index);
      if (!isActive || reduced) {
        video.pause();
        if (reduced) video.currentTime = 0;
      } else {
        // If autoplay is blocked (battery saver, strict policy), fall back to
        // the poster and let the 7s rotation resume instead of stalling the
        // carousel on a frozen first frame.
        void video.play().catch(() => {
          // The slide id rides on the DOM so this effect never has to depend
          // on the `slides` array just for an autoplay fallback.
          const entryId = owner?.dataset.heroSlideId;
          if (entryId) {
            setFailedVideos((list) =>
              list.includes(entryId) ? list : [...list, entryId],
            );
          }
        });
      }
    });
  }, [index, videoCacheReady]);

  // Per-slide entrance: art pushes in slowly for the whole slide duration,
  // copy rises in a stagger right after the cross-fade starts.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    if (prefersReducedMotion()) return;

    const context = gsap.context(() => {
      // The topmost media layer wins: a video sits above its poster image.
      // The push stays subtle because the art is contain-fitted — a bigger
      // scale would crop the baked-in cover text the fix is meant to protect.
      const mediaLayers = section.querySelectorAll<HTMLElement>(
        `[data-hero-slide="${index}"] [data-hero-media]`,
      );
      const media = mediaLayers[mediaLayers.length - 1];
      if (media) {
        gsap.fromTo(
          media,
          { scale: 1.02 },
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
          <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center lg:bottom-5">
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
            <div role="group" aria-label="Choose feature" className="flex items-center gap-1.5 lg:gap-2">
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

      {/* Phone app shows a slide counter on the billboard instead of the
          desktop arrows; the dots stay below for direct jumps. */}
      {count > 1 ? (
        <span
          aria-hidden
          style={{ right: GUTTER }}
          className="absolute top-4 z-10 text-xs font-semibold tracking-[0.08em] text-white/90 [text-shadow:0_1px_8px_rgba(0,0,0,0.7)] lg:hidden"
        >
          {index + 1} / {count}
        </span>
      ) : null}

      <div
        aria-atomic="false"
        aria-live={userPaused ? "polite" : "off"}
        className="relative h-[clamp(440px,64svh,560px)] w-full overflow-hidden bg-[#0a0c0b] lg:h-[clamp(560px,80vh,860px)]"
      >
        {slides.map((entry, i) => {
          const active = i === index;
          return (
            <div
              key={entry.id}
              data-hero-slide={i}
              data-hero-slide-id={entry.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}: ${entry.title}`}
              aria-hidden={!active}
              className={cn(
                "absolute inset-0 transition-opacity duration-700 ease-out",
                active ? "opacity-100" : "pointer-events-none opacity-0",
              )}
            >
              {/* Full-bleed edge-to-edge TOTT / Netflix canvas: zero blur, zero
                  letterbox bars, zero split cut. */}
              {entry.image ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  data-hero-media
                  src={entry.image}
                  alt=""
                  referrerPolicy="no-referrer"
                  loading={active ? "eager" : "lazy"}
                  fetchPriority={active ? "high" : "low"}
                  decoding="async"
                  className="absolute inset-0 size-full object-cover object-center"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-[#16221b] via-[#0d120f] to-[#050706]" />
              )}

              {entry.video &&
              !failedVideos.includes(entry.id) &&
              (videoCacheReady || !isVideoAssetPath(entry.video)) ? (
                <video
                  data-hero-media
                  src={cachedVideoSources[entry.video] ?? entry.video}
                  poster={entry.image}
                  muted={muted}
                  playsInline
                  disablePictureInPicture
                  preload="auto"
                  aria-hidden
                  onEnded={(event) => {
                    if (userPaused || prefersReducedMotion()) return;
                    if (count > 1) {
                      goTo(index + 1);
                    } else {
                      const video = event.currentTarget;
                      video.currentTime = 0;
                      void video.play().catch(() => {});
                    }
                  }}
                  onError={() =>
                    setFailedVideos((list) =>
                      list.includes(entry.id) ? list : [...list, entry.id],
                    )
                  }
                  className="absolute inset-0 size-full object-cover object-center"
                />
              ) : null}

              {/* Subtle cinematic scrims only for text legibility — no heavy black slab */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/30"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/75 via-black/25 to-transparent"
              />

              {/* Top-left TOTT-style compact badge */}
              {entry.chip ? (
                <div
                  style={{ left: GUTTER }}
                  className="absolute top-5 z-10 lg:top-8"
                >
                  <span className="inline-flex items-center rounded-[4px] border border-amber-400/50 bg-black/55 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-amber-300 backdrop-blur-sm">
                    {entry.chip}
                  </span>
                </div>
              ) : null}

              {/* Bottom-left bold Netflix / TOTT editorial stack */}
              <div
                data-hero-content
                style={{ paddingInline: GUTTER }}
                className="relative flex h-full flex-col justify-end pb-12 lg:pb-16"
              >
                <div className="max-w-2xl">
                  <div data-hero-anim className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-[4px] bg-lime px-2.5 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.1em] text-black">
                      {entry.eyebrow}
                    </span>
                    <span className="text-[11px] font-semibold tracking-[0.04em] text-white/90 [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]">
                      BlackStudy Original
                    </span>
                  </div>

                  <h2
                    data-hero-anim
                    className="mt-3 font-[family-name:var(--font-portal-display)] text-[2rem] font-extrabold uppercase leading-[0.98] tracking-[-0.03em] text-white [text-shadow:0_4px_24px_rgba(0,0,0,0.65)] sm:text-[3rem] lg:text-[4rem]"
                  >
                    {entry.title}
                  </h2>

                  {entry.meta ? (
                    <p
                      data-hero-anim
                      className="mt-2.5 text-xs font-medium tracking-[0.02em] text-white/85 [text-shadow:0_1px_6px_rgba(0,0,0,0.8)] sm:text-sm"
                    >
                      {entry.meta}
                    </p>
                  ) : null}

                  <p
                    data-hero-anim
                    className="mt-1.5 line-clamp-2 max-w-xl text-[12px] font-medium uppercase tracking-[0.08em] text-white/65 sm:text-xs"
                  >
                    {entry.dek}
                  </p>

                  {/* TOTT 3-action bar: Primary solid + More Info + Add to My List */}
                  <div
                    data-hero-anim
                    className="mt-5 flex flex-wrap items-center gap-2.5 sm:gap-3"
                  >
                    <Link
                      href={entry.href}
                      className="inline-flex h-10 items-center gap-2 rounded-md bg-lime px-5 text-xs font-bold text-black shadow-[0_8px_24px_-10px_rgba(200,241,105,0.6)] transition hover:bg-lime/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-11 sm:px-6 sm:text-sm"
                    >
                      <Play className="size-4 fill-current" aria-hidden />
                      {entry.cta}
                    </Link>

                    <Link
                      href={entry.href}
                      className="inline-flex h-10 items-center rounded-md border border-white/20 bg-white/15 px-4 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/25 sm:h-11 sm:px-5 sm:text-sm"
                    >
                      More Info
                    </Link>

                    <SlideSave entry={entry} />
                  </div>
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
          className="absolute top-[74px] z-20 grid size-10 place-items-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md transition hover:bg-black/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:top-24 lg:size-11 motion-reduce:hidden"
        >
          {muted ? (
            <VolumeX className="size-4 lg:size-5" aria-hidden />
          ) : (
            <Volume2 className="size-4 lg:size-5" aria-hidden />
          )}
        </button>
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

/** Minimal TOTT-style Save toggle: `+ Add to My List` / `✓ In My List`. */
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
      aria-label={saved ? `Remove ${entry.title} from My List` : `Add ${entry.title} to My List`}
      className={cn(
        "inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition sm:h-11 sm:px-4 sm:text-sm",
        saved
          ? "text-lime hover:bg-white/10"
          : "text-white/95 hover:bg-white/10 hover:text-white",
      )}
    >
      {saved ? (
        <>
          <Check className="size-4" aria-hidden />
          In My List
        </>
      ) : (
        <>
          <Plus className="size-4" aria-hidden />
          Add to My List
        </>
      )}
    </button>
  );
}
