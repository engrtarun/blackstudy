"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Eye, EyeOff, Loader2, X } from "lucide-react";
import { changeUserPassword } from "@/lib/actions/profile";
import { idleState } from "@/lib/validation";
import { passwordPolicyIssue } from "@/lib/password-policy";
import { FormMessage } from "@/components/forms/form-parts";
import { WelcomeMusicNotch, type SoundState } from "@/components/welcome/welcome-music-notch";

const MUSIC_SRC = "/welcome/patrick-jane-funk.mp3";
const MUSIC_VOLUME = 0.45;

// The heading itself cycles every 3s; "Hackers" is the red hook the page
// asked for. The box reserves two lines so the form never jumps on the swap.
const HEADLINES: { red?: string; text: string }[] = [
  { text: "Add a password?" },
  { red: "Hackers", text: " can't easily access BlackStudy." },
];

export function WelcomeGate({
  email,
  destination,
}: {
  email: string;
  destination: string;
}) {
  const [state, action, pending] = useActionState(changeUserPassword, idleState);
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  // A correction clears the error immediately; the next submit shows it again
  // if the value is still wrong (Baymard: error should not outlive the fix).
  const [edited, setEdited] = useState(false);
  const [headline, setHeadline] = useState(0);
  const [focused, setFocused] = useState(false);

  const saved = state.status === "success";
  // These routes bounce back to this gate until a password exists, so the
  // close control must not send the user in a loop when they choose "Not now".
  const cancelHref = ["/write", "/diary", "/dashboard"].some(
    (path) => destination === path || destination.startsWith(`${path}/`) || destination.startsWith(`${path}?`),
  )
    ? "/articles"
    : destination;
  const serverError = state.errors?.newPassword?.[0];
  const error = edited ? undefined : serverError;
  // The Google note and the checklist share one slot: the note shows first,
  // then the checklist takes over as soon as the field is focused or typed in.
  const showChecklist = focused || password.length > 0 || Boolean(error);

  // Advisory only: the action still validates. Length carries most of the
  // weight (PBKDF2 is capped on Workers); variety lifts it one step.
  const strength = (() => {
    if (!password) return null;
    const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) =>
      re.test(password),
    ).length;
    if (passwordPolicyIssue(password)) {
      return { level: 1, label: "Weak", bar: "bg-[#e0a093]" };
    }
    if (password.length >= 18 || (password.length >= 14 && variety >= 3)) {
      return { level: 4, label: "Strong", bar: "bg-lime" };
    }
    if (password.length >= 14 || (password.length >= 10 && variety >= 2)) {
      return { level: 3, label: "Good", bar: "bg-lime/70" };
    }
    return { level: 2, label: "Okay", bar: "bg-paper/45" };
  })();

  // Tips, not requirements: only length, common-password and repetition are
  // enforced by the action. The checklist just shows what lifts the meter.
  const checks = [
    { label: "10+ characters", ok: password.length >= 10 },
    { label: "A number", ok: /\d/.test(password) },
    { label: "An uppercase letter", ok: /[A-Z]/.test(password) },
    { label: "A symbol", ok: /[^A-Za-z0-9]/.test(password) },
  ];

  const audioRef = useRef<HTMLAudioElement>(null);
  const rafRef = useRef<number | null>(null);
  const resumeOnReturn = useRef(false);
  const [sound, setSound] = useState<SoundState>("off");

  const fadeTo = useCallback(
    (audio: HTMLAudioElement, target: number, ms: number, done?: () => void) => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      const from = audio.volume;
      const started = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - started) / ms);
        audio.volume = Math.min(1, Math.max(0, from + (target - from) * t));
        if (t < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = null;
          done?.();
        }
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [],
  );

  const stopMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    fadeTo(audio, 0, 300, () => {
      audio.pause();
      audio.currentTime = 0;
    });
  }, [fadeTo]);

  const toggleSound = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (sound === "on") {
      setSound("off");
      stopMusic();
      return;
    }
    if (sound === "loading") return;

    setSound("loading");
    // play() stays inside the tap: Safari only honours the gesture when the
    // call is synchronous. preload flips to auto here, never at first paint.
    audio.preload = "auto";
    audio.volume = 0;
    const started = audio.play();
    void started
      .then(() => {
        setSound("on");
        fadeTo(audio, MUSIC_VOLUME, 600);
      })
      .catch(() => {
        setSound("off");
        audio.currentTime = 0;
      });
  };

  // The heading swaps every 3s. Reduced motion keeps the first phrase still.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      setHeadline((value) => (value + 1) % HEADLINES.length);
    }, 3000);
    return () => window.clearInterval(id);
  }, []);

  // Pause when the tab is hidden, resume only if it was actually playing.
  useEffect(() => {
    function onVisibility() {
      const audio = audioRef.current;
      if (!audio) return;
      if (document.hidden) {
        if (!audio.paused) {
          resumeOnReturn.current = true;
          audio.pause();
        }
      } else if (resumeOnReturn.current) {
        resumeOnReturn.current = false;
        if (sound === "on") void audio.play().catch(() => undefined);
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [sound]);

  // A route change unmounts this component; never leave audio behind.
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
    };
  }, []);

  return (
    <section
      data-theme-lock="dark"
      className="relative isolate min-h-dvh overflow-x-clip bg-ink"
    >
      <link
        rel="preload"
        as="image"
        href="/welcome/patric-mobile-v5.webp"
        media="(max-aspect-ratio: 1/1)"
        fetchPriority="high"
      />
      <link
        rel="preload"
        as="image"
        href="/welcome/patric-pc.webp"
        media="(min-aspect-ratio: 1/1)"
        fetchPriority="high"
      />

      {/* The subscription window: side/top gap, top-only rounding, open bottom.
          The phone portrait is one sharp full-bleed layer that runs to the
          window's bottom edge, so the photo sits behind the card instead of a
          black gap; there is no blurred fill anywhere. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-2 top-2 bottom-0 z-0 overflow-hidden rounded-t-2xl border border-b-0 border-white/10 bg-ink shadow-[0_30px_90px_-30px_rgba(0,0,0,0.9)] sm:inset-x-3 sm:top-3 md:inset-x-4 md:top-4"
      >
        {/* Portrait: one tall crop (1530x1750) starts just above the hair and
            runs full-bleed to the bottom edge, so the torso continues behind
            and below the card instead of a black gap. */}
        <div
          className="absolute inset-0 bg-cover bg-[position:50%_0%] [@media(min-aspect-ratio:1/1)]:hidden"
          style={{ backgroundImage: "url('/welcome/patric-mobile-v5.webp')" }}
        />
        {/* Desktop keeps the wide old frame the user approved. */}
        <div
          className="absolute inset-0 hidden bg-cover bg-top brightness-[0.92] contrast-[1.03] [@media(min-aspect-ratio:1/1)]:block"
          style={{ backgroundImage: "url('/welcome/patric-pc.webp')" }}
        />
        {/* Keeps the notch legible over the cream curtain without a dark bar. */}
        <div className="absolute inset-x-0 top-0 h-28 bg-[linear-gradient(180deg,rgba(8,9,8,0.6)_0%,rgba(8,9,8,0.16)_55%,transparent_100%)]" />
        {/* A light vignette, not a blackout: the portrait runs under and below
            the card, so the wash only seats the card edge and never turns the
            bottom into a black band. */}
        <div className="absolute inset-x-0 bottom-0 h-[34%] bg-[linear-gradient(180deg,transparent_0%,rgba(10,10,10,0.06)_45%,rgba(10,10,10,0.16)_76%,rgba(10,10,10,0.32)_100%)]" />
      </div>

      <WelcomeMusicNotch state={sound} onToggle={toggleSound} />

      {/* The gate's only exit. It must not sign the account out: this screen
          is also shown right after adding a second account, and the previous
          account is still saved on this browser. */}
      <Link
        href={cancelHref}
        title="Not now"
        aria-label="Not now, continue to your account"
        className="fixed right-4 top-4 z-50 inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/35 text-muted backdrop-blur-md transition-colors duration-150 hover:border-paper/40 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime md:right-7 md:top-7"
      >
        <X className="size-4" aria-hidden />
      </Link>

      <div className="relative z-10 mx-2 pt-2 sm:mx-3 sm:pt-3 md:mx-4 md:pt-4">
        <main className="flex min-h-[calc(100dvh-0.5rem)] flex-col items-center justify-end px-0 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-0 sm:min-h-[calc(100dvh-0.75rem)] md:min-h-[calc(100dvh-1rem)] [@media(min-aspect-ratio:1/1)]:px-10 [@media(min-aspect-ratio:1/1)]:pt-24">
          {/* Portrait screens: the fixed portrait above owns the face and
              hand; this spacer just pushes the card to the bottom, over the
              photo's torso. Landscape hides it and uses the PC frame. */}
          <div
            aria-hidden="true"
            className="min-h-6 w-full flex-1 [@media(min-aspect-ratio:1/1)]:hidden"
          />
          <div
            className="mt-3 w-[calc(100%-2rem)] max-w-[420px] rounded-2xl border border-white/12 bg-[#0d0d0d]/72 p-5 text-left shadow-[0_24px_70px_-26px_rgba(0,0,0,0.85)] backdrop-blur-md max-[340px]:p-4 sm:max-w-[460px] md:w-full md:max-w-[540px] md:p-6 lg:max-w-[600px] [@media(min-aspect-ratio:1/1)]:mt-0"
          >
            {saved ? (
              <>
                <h1 className="font-serif text-[27px] leading-[1.1] tracking-[-0.01em] text-paper md:text-[30px]">
                  Password saved.
                </h1>
                <p className="mt-2 text-[12px] leading-[1.55] text-paper/75">
                  {email ? `Use ${email} and your new password next time.` : "Use your email and your new password next time."}
                </p>
                <Link
                  href={destination}
                  className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-sm bg-lime text-[13px] font-medium text-ink transition-colors duration-150 hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
                >
                  Continue
                </Link>
              </>
            ) : (
              <>
                <h1 className="grid items-center text-balance font-serif text-[clamp(23px,6.3vw,29px)] leading-[1.08] tracking-[-0.01em] text-paper max-[340px]:text-[21px]">
                  {HEADLINES.map((line, index) => (
                    <span
                      key={line.text}
                      aria-hidden={index !== headline}
                      className={`start-headline-layer col-start-1 row-start-1 w-full ${
                        index === headline ? "start-headline-active" : "start-headline-idle"
                      }`}
                    >
                      {line.red ? (
                        <span className="start-hackers text-[#f87171]">{line.red}</span>
                      ) : null}
                      {line.text}
                    </span>
                  ))}
                </h1>
                {email ? (
                  <p className="mt-1.5 truncate text-[10.5px] text-paper/45">
                    Signed in as {email}
                  </p>
                ) : null}

                {state.status === "error" && !state.errors ? (
                  <div className="mt-4">
                    <FormMessage state={state} />
                  </div>
                ) : null}

                <form
                  action={action}
                  noValidate
                  onSubmit={() => setEdited(false)}
                  aria-busy={pending}
                  className="mt-4 max-[340px]:mt-3"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label htmlFor="welcome-password" className="field-label max-[340px]:text-[12px]">
                      New password
                      <span
                        className={`ml-1.5 font-normal ${
                          strength
                            ? strength.level === 1
                              ? "text-[#e0a093]"
                              : strength.level === 2
                                ? "text-paper/55"
                                : "text-lime/80"
                            : "text-paper/40"
                        }`}
                      >
                        {strength ? strength.label : "10+ characters"}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setVisible((v) => !v)}
                      aria-controls="welcome-password"
                      className="inline-flex h-7 items-center gap-1 rounded-sm px-1.5 text-[11px] font-medium text-lime transition-colors duration-150 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
                    >
                      {visible ? (
                        <EyeOff className="size-3.5" aria-hidden />
                      ) : (
                        <Eye className="size-3.5" aria-hidden />
                      )}
                      {visible ? "Hide" : "Show"}
                    </button>
                  </div>

                  <input
                    id="welcome-password"
                    name="newPassword"
                    type={visible ? "text" : "password"}
                    value={password}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      if (error) setEdited(true);
                    }}
                    minLength={10}
                    maxLength={128}
                    autoComplete="new-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? "welcome-password-error" : undefined}
                    className="field max-[340px]:min-h-10"
                  />
                  <input type="hidden" name="confirmPassword" value={password} />
                  {strength ? (
                    <div className="mt-2 flex gap-1" aria-hidden="true">
                      {[1, 2, 3, 4].map((step) => (
                        <span
                          key={step}
                          className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
                            step <= strength.level ? strength.bar : "bg-paper/12"
                          }`}
                        />
                      ))}
                    </div>
                  ) : null}
                  <div className="mt-2 grid">
                    <p
                      aria-hidden={showChecklist}
                      className={`start-hint-layer col-start-1 row-start-1 self-center text-[10px] leading-[1.3] text-paper/45 sm:text-[10.5px] ${
                        showChecklist ? "start-hint-idle" : "start-hint-active"
                      }`}
                    >
                      Google works without one. A password adds a backup way in.
                    </p>
                    <ul
                      aria-hidden="true"
                      className={`start-hint-layer col-start-1 row-start-1 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[10px] leading-[1.3] text-paper/45 sm:text-[10.5px] md:grid-cols-4 ${
                        showChecklist ? "start-hint-active" : "start-hint-idle"
                      }`}
                    >
                      {checks.map(({ label, ok }) => (
                        <li key={label} className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex size-3.5 shrink-0 items-center justify-center rounded-full ${
                              ok ? "bg-lime text-ink" : "border border-paper/25"
                            }`}
                          >
                            {ok ? (
                              <Check
                                className="start-check size-2.5"
                                strokeWidth={3}
                                aria-hidden
                              />
                            ) : null}
                          </span>
                          <span className={ok ? "text-paper/75" : undefined}>{label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  {error ? (
                    <p id="welcome-password-error" className="mt-1.5 text-[11.5px] text-[#e0a093]">
                      {error}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    disabled={pending}
                    className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-lime text-[13px] font-medium text-ink transition-colors duration-150 hover:bg-paper disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime max-[340px]:mt-2.5 max-[340px]:h-10"
                  >
                    {pending ? (
                      <>
                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                        Saving…
                      </>
                    ) : (
                      "Save password"
                    )}
                  </button>
                  <p className="mt-2 text-[10.5px] leading-[1.4] text-paper/45 max-[340px]:hidden">
                    Saving signs out your other devices.
                  </p>
                </form>
              </>
            )}
          </div>

        </main>
      </div>

      <audio ref={audioRef} src={MUSIC_SRC} loop preload="none" />
    </section>
  );
}
