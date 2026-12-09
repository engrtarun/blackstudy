"use client";

import { Music2, Volume2, VolumeX } from "lucide-react";

export type SoundState = "off" | "loading" | "on";

/**
 * Floating music notch: one pill with the note tile, label, live waveform and
 * the speaker control. This one hugs the screen edge like a phone notch: the
 * pill sits 3-4px from the top and the halo is allowed to spill over the
 * window frame behind it.
 *
 * The sign-out X lives in the window's top-right corner (the same spot as
 * /subscription's close control), so this pill stays a playback control only.
 */
export function WelcomeMusicNotch({
  state,
  onToggle,
}: {
  state: SoundState;
  onToggle: () => void;
}) {
  const on = state === "on";

  return (
    <div className="fixed left-1/2 top-[3px] z-50 w-max max-w-[calc(100vw-1rem)] -translate-x-1/2">
      <div className="start-notch-in relative">
        {/* The capsule floats inside its own blur: a soft dark halo under the
            glass. The halo breathes and may rise above the frame — that is the
            notch look; the pill itself keeps the 3-4px screen gap. */}
        <div
          aria-hidden="true"
          className="start-notch-halo pointer-events-none absolute -inset-x-6 -inset-y-4 -z-10 rounded-full bg-ink/50 blur-2xl"
        />
        <div className="start-float flex h-[clamp(40px,10.4vw,42px)] w-[clamp(216px,58vw,252px)] items-center gap-1.5 rounded-full border border-white/15 bg-ink/70 px-2.5 shadow-[0_10px_40px_-14px_rgba(0,0,0,0.85),0_0_28px_-10px_rgba(200,241,105,0.55)] backdrop-blur-2xl max-[340px]:w-[196px]">
          <span
            aria-hidden="true"
            className={`inline-flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 ${
              on ? "bg-white/10 text-paper" : "bg-lime text-ink"
            }`}
          >
            <Music2 className="size-3.5" />
          </span>

          <span
            aria-hidden="true"
            className="min-w-0 flex-1 truncate text-center text-[12px] font-medium text-paper"
          >
            Music {on ? "on" : "off"}
          </span>

          <span aria-hidden="true" className="mx-0.5 flex h-4 shrink-0 items-center gap-[3px]">
            {[0, 1, 2, 3].map((bar) => (
              <span
                key={bar}
                className={`w-[3px] rounded-full transition-colors duration-200 ${
                  on
                    ? "welcome-wave h-4 animate-[welcome-wave_900ms_ease-in-out_infinite] bg-lime motion-reduce:animate-none"
                    : state === "loading"
                      ? "h-2.5 bg-paper/45"
                      : "h-2.5 bg-paper/25"
                }`}
                style={
                  on
                    ? { animationDelay: `${bar * 120}ms`, transformOrigin: "center" }
                    : undefined
                }
              />
            ))}
          </span>

          <button
            type="button"
            onClick={onToggle}
            aria-pressed={on}
            aria-label={on ? "Mute music" : "Play music"}
            className="ml-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-paper transition-colors duration-150 hover:bg-white/[0.12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
          >
            {on ? (
              <Volume2 className="size-4" aria-hidden />
            ) : (
              <VolumeX className="size-4" aria-hidden />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
