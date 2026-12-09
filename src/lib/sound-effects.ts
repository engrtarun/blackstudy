"use client";

export type PostChimeKind = "publish" | "schedule" | "comment";

const STORAGE_KEY = "bs_pending_post_chime";
const MUTE_KEY = "bs_sound_muted";

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (window.localStorage?.getItem(MUTE_KEY) === "1") return null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx || sharedCtx.state === "closed") {
    sharedCtx = new AudioCtx();
  }
  return sharedCtx;
}

/**
 * Unlocks Web Audio synchronously inside a button click / form submit gesture
 * so iOS Safari and Chrome allow the post chime immediately or after redirect.
 */
export function primePostAudio() {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }
  } catch {
    // Ignore blocked audio contexts cleanly.
  }
}

/**
 * Plays a gentle Facebook-style ascending two-note pop chime when a post,
 * schedule, or comment finishes submitting.
 */
export function playPostSuccessSound(kind: PostChimeKind = "publish") {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }

    const now = ctx.currentTime;
    const notes =
      kind === "schedule"
        ? [523.25, 659.25, 783.99] // C5 -> E5 -> G5 soft upward chord
        : kind === "comment"
          ? [587.33, 783.99] // D5 -> G5 crisp quick pop
          : [523.25, 783.99]; // C5 -> G5 warm Facebook-like publish chime

    notes.forEach((freq, idx) => {
      const startAt = now + idx * 0.068;
      const duration = idx === notes.length - 1 ? 0.24 : 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startAt);
      // Slight gentle pitch settle for organic warmth
      osc.frequency.exponentialRampToValueAtTime(freq * 1.006, startAt + duration);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(0.075, startAt + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + duration + 0.02);
    });
  } catch {
    // Never let optional audio feedback affect posting flows.
  }
}

export function queuePostChime(kind: PostChimeKind) {
  try {
    window.sessionStorage?.setItem(
      STORAGE_KEY,
      JSON.stringify({ kind, ts: Date.now() }),
    );
  } catch {
    // Ignore storage restrictions.
  }
}

export function clearQueuedPostChime() {
  try {
    window.sessionStorage?.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage restrictions.
  }
}

export function consumeQueuedPostChime() {
  try {
    const raw = window.sessionStorage?.getItem(STORAGE_KEY);
    if (!raw) return;
    window.sessionStorage.removeItem(STORAGE_KEY);
    const parsed = JSON.parse(raw) as { kind?: PostChimeKind; ts?: number };
    if (!parsed.ts || Date.now() - parsed.ts > 20_000) return;
    playPostSuccessSound(parsed.kind ?? "publish");
  } catch {
    // Ignore malformed payload.
  }
}
