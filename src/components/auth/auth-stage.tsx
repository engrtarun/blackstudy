"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { LoginForm, SignupForm } from "@/components/forms/auth-forms";
import { cn } from "@/lib/utils";

const AuthConstellation = dynamic(
  () => import("@/components/auth/auth-constellation"),
  {
    ssr: false,
    loading: () => (
      <div
        aria-hidden="true"
        className="dot-grid pointer-events-none absolute inset-0 z-0 opacity-50"
      />
    ),
  },
);

type AuthMode = "login" | "signup";

export function AuthStage({
  initialMode,
  nextPath,
  startedAt,
  siteKey,
  googleEnabled,
  oauthError: initialOauthError,
  resumeChallenge,
  allowAccountSwitch = false,
}: {
  initialMode: AuthMode;
  nextPath: string;
  startedAt: number;
  siteKey: string | null;
  googleEnabled: boolean;
  oauthError?: string;
  resumeChallenge?: { challengeId: string; maskedEmail: string } | null;
  allowAccountSwitch?: boolean;
}) {
  const [oauthError, setOauthError] = useState<string | undefined>(initialOauthError);
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [curtainMode, setCurtainMode] = useState<AuthMode>(initialMode);
  const [dockMode, setDockMode] = useState<AuthMode>(initialMode);
  const [leavingMode, setLeavingMode] = useState<AuthMode | null>(null);

  const inCardRef = useRef<HTMLElement>(null);
  const upCardRef = useRef<HTMLElement>(null);
  const inBodyRef = useRef<HTMLDivElement>(null);
  const upBodyRef = useRef<HTMLDivElement>(null);
  const inVeilRef = useRef<HTMLDivElement>(null);
  const upVeilRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const animatingRef = useRef(false);
  const draggingRef = useRef(false);
  const justDraggedRef = useRef(false);
  const rafRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const setCardTransform = useCallback(
    (
      el: HTMLElement | null,
      {
        x = 0,
        y = 0,
        z = 0,
        s = 1,
        rz = 0,
        ry = 0,
      }: {
        x?: number;
        y?: number;
        z?: number;
        s?: number;
        rz?: number;
        ry?: number;
      } = {},
    ) => {
      if (!el) return;
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) scale(${s.toFixed(4)}) rotateZ(${rz.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    },
    [],
  );

  const syncDeckRest = useCallback(
    (currentMode: AuthMode) => {
      if (typeof window === "undefined") return;
      if (window.innerWidth >= 1024) {
        [inCardRef.current, upCardRef.current, ghostRef.current].forEach((el) => {
          if (el) {
            el.style.transform = "";
            el.style.zIndex = "";
          }
        });
        [inBodyRef.current, upBodyRef.current, inVeilRef.current, upVeilRef.current].forEach(
          (el) => {
            if (el) el.style.opacity = "";
          },
        );
        return;
      }

      const isSignin = currentMode === "login";
      const frontCard = isSignin ? inCardRef.current : upCardRef.current;
      const backCard = isSignin ? upCardRef.current : inCardRef.current;
      const frontBody = isSignin ? inBodyRef.current : upBodyRef.current;
      const backBody = isSignin ? upBodyRef.current : inBodyRef.current;
      const frontVeil = isSignin ? inVeilRef.current : upVeilRef.current;
      const backVeil = isSignin ? upVeilRef.current : inVeilRef.current;

      if (frontCard) frontCard.style.zIndex = "3";
      if (backCard) backCard.style.zIndex = "2";
      setCardTransform(frontCard, { x: 0, y: 0, z: 0, s: 1, rz: 0, ry: 0 });
      setCardTransform(backCard, { x: 10, y: 8, z: -22, s: 0.974, rz: 1.2 });
      setCardTransform(ghostRef.current, { x: 18, y: 14, z: -44, s: 0.948, rz: 2.1 });

      if (frontVeil) frontVeil.style.opacity = "0";
      if (backVeil) backVeil.style.opacity = "1";
      if (frontBody) frontBody.style.opacity = "1";
      if (backBody) backBody.style.opacity = "0.44";
    },
    [setCardTransform],
  );

  useEffect(() => {
    syncDeckRest(mode);
    const onResize = () => syncDeckRest(mode);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [mode, syncDeckRest]);

  const updateUrl = useCallback((nextMode: AuthMode) => {
    if (typeof window === "undefined") return;
    const targetPath = nextMode === "login" ? "/login" : "/signup";
    const sp = new URLSearchParams(window.location.search);
    sp.delete("error");
    const qs = sp.toString();
    window.history.replaceState(null, "", qs ? `${targetPath}?${qs}` : targetPath);
  }, []);

  const springBack = useCallback(
    (card: HTMLElement, start: { x: number; y: number; rz: number }) => {
      animatingRef.current = true;
      const t0 = performance.now();
      const frame = (now: number) => {
        const p = Math.min(1, (now - t0) / 240);
        const e = 1 - Math.pow(1 - p, 3);
        setCardTransform(card, {
          x: start.x * (1 - e),
          y: start.y * (1 - e),
          rz: start.rz * (1 - e),
        });
        if (p < 1) {
          rafRef.current = requestAnimationFrame(frame);
        } else {
          animatingRef.current = false;
          syncDeckRest(mode);
        }
      };
      rafRef.current = requestAnimationFrame(frame);
    },
    [mode, setCardTransform, syncDeckRest],
  );

  const switchMode = useCallback(
    (nextMode: AuthMode, dir = -1, drag = { x: 0, y: 0, rz: 0 }) => {
      if (animatingRef.current || nextMode === mode) return;

      // An OAuth error from the URL belongs to the pane the user just left.
      setOauthError(undefined);

      const reduce =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const isDesktop =
        typeof window !== "undefined" && window.innerWidth >= 1024;

      if (reduce) {
        setCurtainMode(nextMode);
        setDockMode(nextMode);
        setLeavingMode(null);
        setMode(nextMode);
        updateUrl(nextMode);
        return;
      }

      // Desktop 200%-width diagonal curtain sweep (modeled after instadownloader-bulk sample).
      if (isDesktop) {
        clearTimers();
        animatingRef.current = true;
        setDockMode(nextMode);
        setCurtainMode(nextMode);
        setLeavingMode(mode);

        const midTimer = window.setTimeout(() => {
          setLeavingMode(null);
          setMode(nextMode);
          updateUrl(nextMode);
        }, 275);

        const unlockTimer = window.setTimeout(() => {
          animatingRef.current = false;
        }, 600);

        timersRef.current.push(midTimer, unlockTimer);
        return;
      }

      // Mobile 3D deck shuffle arc (modeled after mobileLoginidea.zip).
      const isToSignup = nextMode === "signup";
      const frontCard = isToSignup ? inCardRef.current : upCardRef.current;
      const backCard = isToSignup ? upCardRef.current : inCardRef.current;
      const frontBody = isToSignup ? inBodyRef.current : upBodyRef.current;
      const backBody = isToSignup ? upBodyRef.current : inBodyRef.current;
      const frontVeil = isToSignup ? inVeilRef.current : upVeilRef.current;
      const backVeil = isToSignup ? upVeilRef.current : inVeilRef.current;

      if (!frontCard || !backCard) {
        setCurtainMode(nextMode);
        setDockMode(nextMode);
        setMode(nextMode);
        updateUrl(nextMode);
        return;
      }

      animatingRef.current = true;
      setDockMode(nextMode);
      const t0 = performance.now();
      const arcX = 185 * dir;
      let swapped = false;

      const frame = (now: number) => {
        const p = Math.min(1, (now - t0) / 560);
        const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        const bell = Math.sin(p * Math.PI);

        if (p >= 0.5 && !swapped) {
          swapped = true;
          frontCard.style.zIndex = "2";
          backCard.style.zIndex = "3";
        }

        setCardTransform(frontCard, {
          x: drag.x * (1 - e) + 10 * e + arcX * bell,
          y: drag.y * (1 - e) + 8 * e - 16 * bell,
          z: -22 * e + 52 * bell,
          s: 1 - 0.026 * e,
          rz: drag.rz * (1 - e) + 1.2 * e + dir * 16 * bell,
          ry: -dir * 14 * bell,
        });
        setCardTransform(backCard, {
          x: 10 * (1 - e) - arcX * 0.42 * bell,
          y: 8 * (1 - e) + 6 * bell,
          z: -22 * (1 - e) - 14 * bell,
          s: 0.974 + 0.026 * e,
          rz: 1.2 * (1 - e) - dir * 4 * bell,
          ry: dir * 8 * bell,
        });
        setCardTransform(ghostRef.current, {
          x: 18 - 3 * bell,
          y: 14 + 2 * bell,
          z: -44,
          s: 0.948 + 0.008 * bell,
          rz: 2.1 + dir * 0.8 * bell,
        });

        if (frontVeil) frontVeil.style.opacity = e.toFixed(3);
        if (backVeil) backVeil.style.opacity = (1 - e).toFixed(3);
        if (frontBody) frontBody.style.opacity = (1 - 0.56 * e).toFixed(3);
        if (backBody) backBody.style.opacity = (0.44 + 0.56 * e).toFixed(3);

        if (p < 1) {
          rafRef.current = requestAnimationFrame(frame);
        } else {
          animatingRef.current = false;
          setCurtainMode(nextMode);
          setMode(nextMode);
          updateUrl(nextMode);
        }
      };

      rafRef.current = requestAnimationFrame(frame);
    },
    [clearTimers, mode, setCardTransform, updateUrl],
  );

  // Mobile card-deck drag-to-shuffle with axis locking & tap-to-bring-front on back card.
  useEffect(() => {
    const cards = [
      { el: inCardRef.current, cardMode: "login" as AuthMode },
      { el: upCardRef.current, cardMode: "signup" as AuthMode },
    ];
    const cleanups: (() => void)[] = [];

    for (const item of cards) {
      const card = item.el;
      if (!card) continue;
      let pid: number | null = null;
      let sx = 0;
      let sy = 0;
      let dx = 0;
      let dy = 0;
      let t0 = 0;
      let locked = false;

      const finish = () => {
        if (!draggingRef.current) {
          pid = null;
          locked = false;
          return;
        }
        const vx = dx / Math.max(16, performance.now() - t0);
        const fdx = dx;
        const fdy = dy;
        const rz = Math.max(-14, Math.min(14, fdx * 0.055));
        pid = null;
        locked = false;
        draggingRef.current = false;
        justDraggedRef.current = true;
        window.setTimeout(() => {
          justDraggedRef.current = false;
        }, 50);

        if (Math.abs(fdx) > 80 || (Math.abs(vx) > 0.45 && Math.abs(fdx) > 30)) {
          const nextMode = item.cardMode === "login" ? "signup" : "login";
          switchMode(nextMode, fdx > 25 ? 1 : -1, { x: fdx, y: fdy, rz });
        } else {
          springBack(card, { x: fdx, y: fdy, rz });
        }
      };

      const onPointerDown = (e: PointerEvent) => {
        if (window.innerWidth >= 1024 || animatingRef.current) return;
        if (card.dataset.pos !== "front") return;
        const target = e.target as HTMLElement | null;
        if (target?.closest("input, button, a, label, textarea, select")) return;
        pid = e.pointerId;
        sx = e.clientX;
        sy = e.clientY;
        dx = 0;
        dy = 0;
        t0 = performance.now();
        locked = false;
      };

      const onPointerMove = (e: PointerEvent) => {
        if (pid !== e.pointerId || animatingRef.current || card.dataset.pos !== "front") return;
        const rx = e.clientX - sx;
        const ry = e.clientY - sy;
        if (!locked) {
          if (Math.hypot(rx, ry) < 8) return;
          if (Math.abs(ry) > Math.abs(rx)) {
            pid = null;
            return;
          }
          locked = true;
          draggingRef.current = true;
          try {
            card.setPointerCapture(pid);
          } catch {
            // Pointer capture can reject on synthesized events.
          }
        }
        dx = rx;
        dy = ry * 0.3;
        const pull = Math.min(1, Math.hypot(dx, dy) / 28);
        setCardTransform(card, {
          x: dx,
          y: dy,
          z: -4 + 32 * pull,
          s: 0.992 + 0.022 * pull,
          rz: Math.max(-14, Math.min(14, dx * 0.055)),
        });
      };

      const onPointerEnd = (e: PointerEvent) => {
        if (pid === e.pointerId) finish();
      };

      const onClick = () => {
        if (window.innerWidth >= 1024) return;
        if (!animatingRef.current && !draggingRef.current && !justDraggedRef.current && card.dataset.pos === "back") {
          switchMode(item.cardMode, -1);
        }
      };

      card.addEventListener("pointerdown", onPointerDown);
      card.addEventListener("pointermove", onPointerMove);
      card.addEventListener("pointerup", onPointerEnd);
      card.addEventListener("pointercancel", onPointerEnd);
      card.addEventListener("lostpointercapture", onPointerEnd);
      card.addEventListener("click", onClick);

      cleanups.push(() => {
        card.removeEventListener("pointerdown", onPointerDown);
        card.removeEventListener("pointermove", onPointerMove);
        card.removeEventListener("pointerup", onPointerEnd);
        card.removeEventListener("pointercancel", onPointerEnd);
        card.removeEventListener("lostpointercapture", onPointerEnd);
        card.removeEventListener("click", onClick);
      });
    }

    return () => cleanups.forEach((fn) => fn());
  }, [setCardTransform, springBack, switchMode]);

  const isLogin = mode === "login";

  return (
    <section
      data-theme-lock="dark"
      className="relative isolate flex min-h-[calc(100dvh-7rem)] items-center justify-center overflow-hidden px-3 py-3 lg:min-h-[calc(100dvh-3.5rem)] lg:px-10 lg:py-8"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="sticky top-0 h-dvh w-full">
          <AuthConstellation mode={mode} />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_62%,rgba(11,13,12,0.22)_100%)]" />
        </div>
      </div>

      <div className="auth-stage-wrap relative z-10 pb-10 lg:pb-0">
        <div
          className="auth-portal"
          data-mode={mode}
          data-curtain={curtainMode}
        >
          <div ref={ghostRef} className="auth-ghost" aria-hidden="true" />

          {/* Diagonal Sweeping Curtain (Desktop >= 1024px) */}
          <div className="auth-curtain" aria-hidden="true" />

          {/* Curtain Panel shown on Right when viewing Sign in */}
          <aside
            className={cn(
              "auth-cp auth-cp--in text-left",
              leavingMode === "login" && "is-leaving",
            )}
            inert={!isLogin || undefined}
            aria-hidden={!isLogin || undefined}
          >
            <h2 className="font-serif text-[2rem] leading-[1.08] tracking-[-0.02em] text-paper">
              New here?
            </h2>
            <p className="mt-2.5 max-w-[17rem] text-[0.9375rem] leading-relaxed text-paper/80">
              Create your account in seconds and start writing.
            </p>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className="mt-5 inline-flex h-[42px] items-center gap-2 rounded-md bg-paper px-5 text-[0.9375rem] font-semibold text-ink transition-colors hover:bg-lime"
            >
              <span>Sign up</span>
              <ArrowRight className="size-4" aria-hidden />
            </button>
          </aside>

          {/* Curtain Panel shown on Left when viewing Create account */}
          <aside
            className={cn(
              "auth-cp auth-cp--up text-left",
              leavingMode === "signup" && "is-leaving",
            )}
            inert={isLogin || undefined}
            aria-hidden={isLogin || undefined}
          >
            <h2 className="font-serif text-[2rem] leading-[1.08] tracking-[-0.02em] text-paper">
              Welcome back.
            </h2>
            <p className="mt-2.5 max-w-[17rem] text-[0.9375rem] leading-relaxed text-paper/80">
              Sign in with your account details to pick up where you left off.
            </p>
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="mt-5 inline-flex h-[42px] items-center gap-2 rounded-md bg-paper px-5 text-[0.9375rem] font-semibold text-ink transition-colors hover:bg-lime"
            >
              <ArrowLeft className="size-4" aria-hidden />
              <span>Sign in</span>
            </button>
          </aside>

          {/* Sign In Pane (Desktop left / Mobile front card) */}
          <section
            ref={inCardRef}
            data-pos={isLogin ? "front" : "back"}
            aria-label="Sign in"
            aria-hidden={!isLogin || undefined}
            className={cn(
              "auth-pane auth-pane--in",
              leavingMode === "login" && "is-leaving",
            )}
          >
            <div className="auth-card-edge" aria-hidden="true" />
            <div ref={inVeilRef} className="auth-card-veil" aria-hidden="true" />
            <div
              ref={inBodyRef}
              inert={!isLogin || undefined}
              className="auth-pane-body"
            >
              <div className="mb-3.5">
                {isLogin ? (
                  <h1 className="font-serif text-[1.75rem] leading-[1.08] tracking-[-0.02em] text-paper">
                    Sign in
                  </h1>
                ) : (
                  <p
                    aria-hidden="true"
                    className="font-serif text-[1.75rem] leading-[1.08] tracking-[-0.02em] text-paper"
                  >
                    Sign in
                  </p>
                )}
                <p className="mt-1 text-[0.875rem] text-muted">
                  {allowAccountSwitch
                    ? "Add an account here. Switch between saved accounts from this sidebar icon."
                    : "Enter your account details to continue."}
                </p>
              </div>
              <LoginForm
                nextPath={nextPath}
                googleEnabled={googleEnabled}
                oauthError={oauthError}
                active={isLogin}
                allowAccountSwitch={allowAccountSwitch}
                onSwitchToSignup={() => switchMode("signup", -1)}
              />
            </div>
          </section>

          {/* Create Account Pane (Desktop right / Mobile stacked card) */}
          <section
            ref={upCardRef}
            data-pos={!isLogin ? "front" : "back"}
            aria-label="Create account"
            aria-hidden={isLogin || undefined}
            className={cn(
              "auth-pane auth-pane--up",
              leavingMode === "signup" && "is-leaving",
            )}
          >
            <div className="auth-card-edge" aria-hidden="true" />
            <div ref={upVeilRef} className="auth-card-veil" aria-hidden="true" />
            <div
              ref={upBodyRef}
              inert={isLogin || undefined}
              className="auth-pane-body"
            >
              <div className="mb-3">
                {!isLogin ? (
                  <h1 className="font-serif text-[1.75rem] leading-[1.08] tracking-[-0.02em] text-paper">
                    Create account
                  </h1>
                ) : (
                  <p
                    aria-hidden="true"
                    className="font-serif text-[1.75rem] leading-[1.08] tracking-[-0.02em] text-paper"
                  >
                    Create account
                  </p>
                )}
                <p className="mt-1 text-[0.875rem] text-muted">
                  {allowAccountSwitch
                    ? "Create an account and keep both accounts available from the sidebar icon."
                    : "Join with Google, Gmail or phone."}
                </p>
              </div>
              <SignupForm
                startedAt={startedAt}
                siteKey={siteKey}
                nextPath={nextPath}
                googleEnabled={googleEnabled}
                oauthError={oauthError}
                resumeChallenge={resumeChallenge}
                active={!isLogin}
                allowAccountSwitch={allowAccountSwitch}
                onSwitchToLogin={() => switchMode("login", 1)}
              />
            </div>
          </section>
        </div>

        {/* Mobile Card-Deck Switcher Dock (< 1024px) */}
        <nav
          aria-label="Authentication mode"
          className="auth-mobile-dock inline-flex gap-1.5 rounded-full border border-line bg-[#111512]/90 p-1.5 backdrop-blur-md lg:hidden"
        >
          <button
            type="button"
            aria-pressed={dockMode === "login"}
            onClick={() => switchMode("login", 1)}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
              dockMode === "login"
                ? "bg-lime text-ink"
                : "text-paper/75 hover:text-paper",
            )}
          >
            Sign in
          </button>
          <button
            type="button"
            aria-pressed={dockMode === "signup"}
            onClick={() => switchMode("signup", -1)}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
              dockMode === "signup"
                ? "bg-lime text-ink"
                : "text-paper/75 hover:text-paper",
            )}
          >
            Create account
          </button>
        </nav>
      </div>
    </section>
  );
}
