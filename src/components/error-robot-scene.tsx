"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { Home } from "lucide-react";
import { Eyebrow } from "@/components/ui/section";
import { buttonStyles } from "@/components/ui/button";

type Phase = "fly" | "impact" | "settle" | "idle";

/**
 * Full-viewport (100vw x 100dvh) shattered-glass & animated ceramic mini-bot
 * error/404 stage matching the BlackStudy obsidian + ivory + lime palette.
 * Covers site Topbar, left rail, and mobile bottom bar cleanly while active.
 */
export function ErrorRobotScreen({
  eyebrow,
  title,
  description,
  primaryAction,
  secondaryAction,
}: {
  eyebrow: string;
  title: string;
  description: string;
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>("fly");
  const [dizzyFlash, setDizzyFlash] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.errorScreen = "true";
    return () => {
      delete document.documentElement.dataset.errorScreen;
    };
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      // Defer state transition out of effect sync body to satisfy React compiler lint rules.
      const tReduced = window.setTimeout(() => setPhase("idle"), 0);
      return () => window.clearTimeout(tReduced);
    }

    // Timeline begins at 00:01 robot entry -> glass crash -> settle -> endless subtle loop.
    const tImpact = window.setTimeout(() => setPhase("impact"), 460);
    const tSettle = window.setTimeout(() => setPhase("settle"), 1420);
    const tIdle = window.setTimeout(() => setPhase("idle"), 2150);

    const loopInterval = window.setInterval(() => {
      setDizzyFlash(true);
      window.setTimeout(() => setDizzyFlash(false), 1150);
    }, 6800);

    return () => {
      window.clearTimeout(tImpact);
      window.clearTimeout(tSettle);
      window.clearTimeout(tIdle);
      window.clearInterval(loopInterval);
    };
  }, []);

  const showCrack = phase !== "fly";
  const showImpactFlash = phase === "impact";
  const isStartled = phase === "fly";
  const isDizzy = phase === "impact" || (phase === "idle" && dizzyFlash);

  const botPose =
    phase === "fly"
      ? "translate(64px, -30px) scale(0.54) rotate(-18deg)"
      : phase === "impact"
        ? "translate(0px, -12px) scale(1.06, 0.94) rotate(5deg)"
        : phase === "settle"
          ? "translate(0px, 8px) scale(0.98, 1.02) rotate(-2deg)"
          : "translate(0px, 6px) scale(1) rotate(0deg)";

  return (
    <div
      className={
        showImpactFlash
          ? "err-stage-shake fixed inset-0 z-[70] min-h-dvh w-full overflow-y-auto overflow-x-clip bg-ink text-paper select-none"
          : "fixed inset-0 z-[70] min-h-dvh w-full overflow-y-auto overflow-x-clip bg-ink text-paper select-none"
      }
    >
      {/* LAYER 1: Full-screen ambient obsidian code telemetry background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0 opacity-50"
          style={{
            background:
              "radial-gradient(circle at 72% 45%, rgba(200, 241, 105, 0.12) 0%, rgba(23, 28, 24, 0.35) 38%, rgba(11, 13, 12, 0.96) 76%)",
          }}
        />
        <div className="dot-grid absolute inset-0 opacity-35" />

        <div className="err-code-drift grid grid-cols-2 gap-12 p-8 font-mono text-[11px] leading-relaxed text-muted/45 blur-[0.8px] md:grid-cols-3 md:p-14">
          <div className="space-y-2">
            <p>01  const target = await resolveRoute(pathname);</p>
            <p>02  if (!target.found) return boundary.capture();</p>
            <p>03  telemetry: zero_pii · safe_digest=true</p>
            <p>04  glass.impact =&gt; shatter(rays=26, rings=6);</p>
            <p>05  status: waiting_user_action</p>
          </div>
          <div className="hidden space-y-2 md:block">
            <p>async function recoverBoundary(ctx) &#123;</p>
            <p>&nbsp;&nbsp;await portal.trajectory(&quot;entry-01&quot;);</p>
            <p>&nbsp;&nbsp;bot.cap = &quot;lime-backwards&quot;;</p>
            <p>&nbsp;&nbsp;return &#123; home: &quot;/&quot;, retry: true &#125;;</p>
            <p>&#125;</p>
          </div>
          <div className="space-y-2 text-right">
            <p>GET /study/route 404|500</p>
            <p>edge_cache: bypass</p>
            <p>user_privacy: strict_no_pii</p>
            <p>anim_loop: active</p>
          </div>
        </div>
      </div>

      {/* LAYER 2: Full-viewport realistic tempered glass shatter SVG (desktop right-aligned & mobile upper-center aligned) */}
      <GlassShatterCanvas
        cx={1140}
        cy={420}
        viewBox="0 0 1600 900"
        showCrack={showCrack}
        showImpactFlash={showImpactFlash}
        className="pointer-events-none fixed inset-0 z-10 hidden h-full w-full md:block"
      />
      <GlassShatterCanvas
        cx={240}
        cy={235}
        viewBox="0 0 480 860"
        showCrack={showCrack}
        showImpactFlash={showImpactFlash}
        className="pointer-events-none fixed inset-0 z-10 h-full w-full md:hidden"
      />

      {/* LAYER 3: Full-screen responsive content + foreground animated mini-bot */}
      <div className="relative z-20 mx-auto grid min-h-dvh w-full max-w-6xl items-center gap-6 px-5 py-10 md:grid-cols-[1.05fr_0.95fr] md:gap-10 md:px-12 md:py-16">
        {/* Robot first on compact mobile portrait so visual animation shines immediately, right column on desktop */}
        <div className="order-1 flex items-center justify-center md:order-2">
          <svg
            viewBox="-120 -135 240 275"
            aria-hidden="true"
            className="h-[235px] w-full max-w-[290px] overflow-visible sm:h-[300px] sm:max-w-[350px] md:h-[380px] md:max-w-[400px]"
            fill="none"
          >
            <defs>
              <radialGradient id="bot-3d-shell" cx="35%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="52%" stopColor="#ECEAE0" />
                <stop offset="100%" stopColor="#ABA99E" />
              </radialGradient>

              <radialGradient id="bot-3d-dark" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#3B403B" />
                <stop offset="100%" stopColor="#141715" />
              </radialGradient>

              <linearGradient id="bot-cap-crown" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#E1FC9E" />
                <stop offset="52%" stopColor="#C8F169" />
                <stop offset="100%" stopColor="#6D8C24" />
              </linearGradient>

              <linearGradient id="bot-cap-visor" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#2A312B" />
                <stop offset="55%" stopColor="#171C18" />
                <stop offset="100%" stopColor="#0C0F0D" />
              </linearGradient>

              <linearGradient id="bot-visor-glass" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#1D241E" />
                <stop offset="38%" stopColor="#0B0D0C" />
                <stop offset="100%" stopColor="#060807" />
              </linearGradient>

              <linearGradient id="bot-thruster-jet" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="38%" stopColor="#C8F169" />
                <stop offset="100%" stopColor="#E7B37A" stopOpacity="0" />
              </linearGradient>

              <filter id="bot-visor-glow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="2.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Distant portal ring visible on 00:01 fly-in */}
            <g
              transform="translate(22 -24)"
              style={{
                opacity: phase === "fly" ? 0.9 : 0,
                transition: "opacity 500ms ease",
              }}
            >
              <g className="err-portal-spin">
                <circle r="84" stroke="#C8F169" strokeOpacity="0.55" strokeWidth="2.2" strokeDasharray="24 14 8 12" />
                <circle r="64" stroke="#E7B37A" strokeOpacity="0.45" strokeWidth="1.6" strokeDasharray="16 20" />
              </g>
            </g>

            {/* Ground ambient contact shadow */}
            <ellipse
              cx="0"
              cy="112"
              rx="48"
              ry="8"
              fill="#000000"
              fillOpacity={phase === "fly" ? 0.12 : 0.42}
              style={{ transition: "fill-opacity 550ms ease" }}
            />

            {/* Animated Robot Group */}
            <g
              style={{
                transform: botPose,
                transition: "transform 500ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              <g className={phase === "idle" || phase === "settle" ? "err-bot-hover" : undefined}>
                {/* Hovering thruster flames under boots */}
                <g className="err-thruster" filter="url(#bot-visor-glow)">
                  <path d="M-24 96 L-18 122 L-12 96 Z" fill="url(#bot-thruster-jet)" />
                  <path d="M12 96 L18 122 L24 96 Z" fill="url(#bot-thruster-jet)" />
                </g>

                {/* Left leg + 3D boot */}
                <rect x="-24" y="64" width="11" height="16" rx="5.5" fill="url(#bot-3d-dark)" />
                <path
                  d="M-30 78 C-30 74 -11 74 -11 78 L-10 92 C-10 96 -31 96 -31 92 Z"
                  fill="url(#bot-3d-shell)"
                  stroke="#2A2B28"
                  strokeWidth="1.5"
                />
                <rect x="-27" y="89" width="14" height="3.5" rx="1.75" fill="#C8F169" />

                {/* Right leg + 3D boot */}
                <rect x="13" y="64" width="11" height="16" rx="5.5" fill="url(#bot-3d-dark)" />
                <path
                  d="M11 78 C11 74 30 74 30 78 L31 92 C31 96 10 96 10 92 Z"
                  fill="url(#bot-3d-shell)"
                  stroke="#2A2B28"
                  strokeWidth="1.5"
                />
                <rect x="13" y="89" width="14" height="3.5" rx="1.75" fill="#C8F169" />

                {/* ROBOT RIGHT ARM (viewer's left side, anchored accurately at shoulder -34, 24) */}
                <g
                  className={phase === "idle" ? "err-arm-left" : undefined}
                  style={{ transformOrigin: "-34px 24px" }}
                >
                  {/* Shoulder ball joint socket */}
                  <circle cx="-34" cy="24" r="6.5" fill="url(#bot-3d-dark)" stroke="#2A2B28" strokeWidth="1.2" />
                  {phase === "fly" || phase === "impact" ? (
                    /* Outstretched bracing against the glass */
                    <g>
                      <path
                        d="M-36 24 L-50 18"
                        stroke="url(#bot-3d-shell)"
                        strokeWidth="10"
                        strokeLinecap="round"
                      />
                      <circle cx="-50" cy="18" r="5" fill="url(#bot-3d-dark)" />
                      <path
                        d="M-50 18 L-60 4"
                        stroke="url(#bot-3d-shell)"
                        strokeWidth="9.5"
                        strokeLinecap="round"
                      />
                      {/* Proper ceramic gloved hand pressing outward */}
                      <g transform="translate(-62 2) rotate(-25)">
                        <rect x="-7" y="-7" width="14" height="13" rx="6" fill="url(#bot-3d-shell)" stroke="#2A2B28" strokeWidth="1.3" />
                        <rect x="-5" y="-2" width="10" height="5" rx="2.5" fill="#171C18" />
                        <circle cx="5" cy="-5" r="3" fill="url(#bot-3d-shell)" stroke="#2A2B28" strokeWidth="1" />
                      </g>
                    </g>
                  ) : (
                    /* Relaxed hanging hip balance arm */
                    <g>
                      <path
                        d="M-36 25 L-46 40"
                        stroke="url(#bot-3d-shell)"
                        strokeWidth="10"
                        strokeLinecap="round"
                      />
                      <circle cx="-46" cy="40" r="5" fill="url(#bot-3d-dark)" />
                      <path
                        d="M-46 40 L-43 56"
                        stroke="url(#bot-3d-shell)"
                        strokeWidth="9.5"
                        strokeLinecap="round"
                      />
                      <g transform="translate(-42 58) rotate(8)">
                        <rect x="-6.5" y="-5" width="13" height="12" rx="5.5" fill="url(#bot-3d-shell)" stroke="#2A2B28" strokeWidth="1.3" />
                        <rect x="-4" y="-1" width="8" height="4.5" rx="2" fill="#171C18" />
                        <circle cx="5.5" cy="1" r="2.8" fill="url(#bot-3d-shell)" stroke="#2A2B28" strokeWidth="1" />
                      </g>
                    </g>
                  )}
                </g>

                {/* ROBOT LEFT ARM / VIEWER RIGHT HAND (anchored strictly at shoulder +34, 24 — clean L-elbow gesture!) */}
                <g
                  className={phase === "idle" ? "err-arm-cap" : undefined}
                  style={{ transformOrigin: "34px 24px" }}
                >
                  <circle cx="34" cy="24" r="6.5" fill="url(#bot-3d-dark)" stroke="#2A2B28" strokeWidth="1.2" />
                  {phase === "fly" || phase === "impact" ? (
                    /* Outstretched bracing against the cracked glass */
                    <g>
                      <path
                        d="M36 24 L50 18"
                        stroke="url(#bot-3d-shell)"
                        strokeWidth="10"
                        strokeLinecap="round"
                      />
                      <circle cx="50" cy="18" r="5" fill="url(#bot-3d-dark)" />
                      <path
                        d="M50 18 L60 4"
                        stroke="url(#bot-3d-shell)"
                        strokeWidth="9.5"
                        strokeLinecap="round"
                      />
                      <g transform="translate(62 2) rotate(25)">
                        <rect x="-7" y="-7" width="14" height="13" rx="6" fill="url(#bot-3d-shell)" stroke="#2A2B28" strokeWidth="1.3" />
                        <rect x="-5" y="-2" width="10" height="5" rx="2.5" fill="#171C18" />
                        <circle cx="-5" cy="-5" r="3" fill="url(#bot-3d-shell)" stroke="#2A2B28" strokeWidth="1" />
                      </g>
                    </g>
                  ) : (
                    /* Natural articulated bent elbow waving / adjusting cap cleanly from side shoulder */
                    <g>
                      {/* Upper arm going out & slightly down from shoulder */}
                      <path
                        d="M36 24 L54 20"
                        stroke="url(#bot-3d-shell)"
                        strokeWidth="10"
                        strokeLinecap="round"
                      />
                      {/* Dark graphite elbow joint ball */}
                      <circle cx="54" cy="20" r="5.2" fill="url(#bot-3d-dark)" />
                      {/* Forearm angling naturally UPWARD in a neat wave beside cheek (clear of ear!) */}
                      <path
                        d="M54 20 L62 -2"
                        stroke="url(#bot-3d-shell)"
                        strokeWidth="9.5"
                        strokeLinecap="round"
                      />
                      {/* Wrist collar + articulated open palm hand waving cleanly */}
                      <g transform="translate(63 -7) rotate(14)">
                        <rect x="-5" y="4" width="10" height="3.5" rx="1.75" fill="#2A2B28" />
                        <rect x="-7.5" y="-6" width="15" height="12" rx="5.5" fill="url(#bot-3d-shell)" stroke="#2A2B28" strokeWidth="1.3" />
                        <rect x="-4.5" y="-1" width="9" height="4.5" rx="2" fill="#171C18" />
                        {/* Thumb & subtle waving fingers */}
                        <circle cx="-6" cy="-4.5" r="2.8" fill="url(#bot-3d-shell)" stroke="#2A2B28" strokeWidth="1" />
                        <circle cx="-1" cy="-8" r="2.6" fill="url(#bot-3d-shell)" stroke="#2A2B28" strokeWidth="1" />
                        <circle cx="4" cy="-7" r="2.5" fill="url(#bot-3d-shell)" stroke="#2A2B28" strokeWidth="1" />
                      </g>
                    </g>
                  )}
                </g>

                {/* Ceramic Torso + Chest Core */}
                <rect
                  x="-32"
                  y="12"
                  width="64"
                  height="56"
                  rx="22"
                  fill="url(#bot-3d-shell)"
                  stroke="#2A2B28"
                  strokeWidth="1.8"
                />
                <path d="M-21 17 H21 C18 25 -18 25 -21 17 Z" fill="#171C18" />
                <rect x="-11" y="31" width="22" height="14" rx="5" fill="#111512" stroke="#2A2B28" strokeWidth="1.2" />
                <rect x="-6" y="34.5" width="12" height="7" rx="3" fill="#C8F169" filter="url(#bot-visor-glow)" />

                {/* Articulated Neck */}
                <rect x="-12" y="2" width="24" height="14" rx="5" fill="url(#bot-3d-dark)" />

                {/* Head + Antennas + BlackStudy Backwards Lime Cap */}
                <g className={phase === "idle" ? "err-head-bob" : undefined} transform="translate(0 -38)">
                  {/* Left & Right Ear Antennas */}
                  <rect x="-50" y="-18" width="9" height="24" rx="4.5" fill="url(#bot-3d-dark)" />
                  <line x1="-45.5" y1="-18" x2="-45.5" y2="-36" stroke="#F1F0E8" strokeWidth="2.8" strokeLinecap="round" />
                  <circle cx="-45.5" cy="-37" r="3.2" fill="#C8F169" filter="url(#bot-visor-glow)" />

                  <rect x="41" y="-18" width="9" height="24" rx="4.5" fill="url(#bot-3d-dark)" />
                  <line x1="45.5" y1="-18" x2="45.5" y2="-36" stroke="#F1F0E8" strokeWidth="2.8" strokeLinecap="round" />
                  <circle cx="45.5" cy="-37" r="3.2" fill="#C8F169" filter="url(#bot-visor-glow)" />

                  {/* Main rounded ceramic head */}
                  <rect
                    x="-45"
                    y="-38"
                    width="90"
                    height="72"
                    rx="29"
                    fill="url(#bot-3d-shell)"
                    stroke="#2A2B28"
                    strokeWidth="2"
                  />

                  {/* Backwards BlackStudy Lime Cap */}
                  <g transform="translate(0 -35) rotate(-4)">
                    <path
                      d="M-36 10 C-36 -19 36 -19 36 10 Z"
                      fill="url(#bot-cap-crown)"
                      stroke="#171C18"
                      strokeWidth="1.6"
                    />
                    <path d="M0 -11 C-10 -2 -12 6 -12 10" stroke="#171C18" strokeOpacity="0.22" strokeWidth="1.2" />
                    <path d="M0 -11 C10 -2 12 6 12 10" stroke="#171C18" strokeOpacity="0.22" strokeWidth="1.2" />
                    <circle cx="0" cy="-12" r="3.4" fill="#171C18" />
                    <path
                      d="M-24 8 C-10 3 10 3 24 8 L46 14 C50 15 48 21 40 20 L-26 14 Z"
                      fill="url(#bot-cap-visor)"
                      stroke="#C8F169"
                      strokeOpacity="0.55"
                      strokeWidth="1"
                    />
                  </g>

                  {/* Recessed black OLED face visor */}
                  <rect
                    x="-35"
                    y="-19"
                    width="70"
                    height="46"
                    rx="16"
                    fill="url(#bot-visor-glass)"
                    stroke="#2A2B28"
                    strokeWidth="2"
                  />
                  <path
                    d="M-27 -11 C-14 -16 4 -16 20 -13"
                    stroke="#F1F0E8"
                    strokeOpacity="0.16"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />

                  {/* Facial Expressions matching video */}
                  {isStartled ? (
                    <g filter="url(#bot-visor-glow)">
                      <circle cx="-14" cy="-1" r="7.5" fill="#C8F169" />
                      <circle cx="-12.5" cy="-2" r="3" fill="#0B0D0C" />
                      <circle cx="14" cy="-1" r="7.5" fill="#C8F169" />
                      <circle cx="15.5" cy="-2" r="3" fill="#0B0D0C" />
                      <ellipse cx="0" cy="14" rx="6.5" ry="5" fill="#C8F169" />
                    </g>
                  ) : isDizzy ? (
                    <g filter="url(#bot-visor-glow)">
                      <g transform="translate(-14 -1)">
                        <g className="err-dizzy-spin">
                          <circle r="7.5" stroke="#C8F169" strokeWidth="2.2" strokeDasharray="16 6" />
                          <circle r="3.5" stroke="#C8F169" strokeWidth="1.8" strokeDasharray="7 4" />
                        </g>
                      </g>
                      <g transform="translate(14 -1)">
                        <g className="err-dizzy-spin">
                          <circle r="7.5" stroke="#C8F169" strokeWidth="2.2" strokeDasharray="16 6" />
                          <circle r="3.5" stroke="#C8F169" strokeWidth="1.8" strokeDasharray="7 4" />
                        </g>
                      </g>
                      <path
                        d="M-11 13 Q-6 9 0 13 T11 13"
                        stroke="#C8F169"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    </g>
                  ) : (
                    <g filter="url(#bot-visor-glow)">
                      <g className="err-eye-blink">
                        <path
                          d="M-21 1 Q-14 -8 -7 1"
                          stroke="#C8F169"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                        <path
                          d="M7 1 Q14 -8 21 1"
                          stroke="#C8F169"
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                      </g>
                      <path
                        d="M-10 11 Q0 19 10 11"
                        stroke="#C8F169"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                      />
                    </g>
                  )}
                </g>
              </g>
            </g>
          </svg>
        </div>

        {/* Left / bottom copy + Home CTA */}
        <div className="order-2 max-w-lg rounded-2xl bg-ink/55 p-4 backdrop-blur-[2px] md:order-1 md:bg-transparent md:p-0 md:backdrop-blur-none">
          <Eyebrow className="text-[#e7b37a]">{eyebrow}</Eyebrow>
          <h1 className="mt-4 font-serif text-4xl leading-[1.06] tracking-[-0.025em] text-paper sm:text-5xl md:text-6xl">
            {title}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
            {description}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            {primaryAction}
            {secondaryAction ?? (
              <Link href="/" className={buttonStyles({ variant: "outline" })}>
                <Home className="size-4" aria-hidden />
                Go home
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function GlassShatterCanvas({
  cx,
  cy,
  viewBox,
  showCrack,
  showImpactFlash,
  className,
}: {
  cx: number;
  cy: number;
  viewBox: string;
  showCrack: boolean;
  showImpactFlash: boolean;
  className: string;
}) {
  const uid = useId();
  const frostId = `fs-frost-${uid}`;
  const facetAId = `fs-facet-a-${uid}`;
  const facetBId = `fs-facet-b-${uid}`;

  return (
    <svg
      aria-hidden="true"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid slice"
      className={className}
      fill="none"
      style={{
        opacity: showCrack ? 1 : 0,
        transition: "opacity 140ms ease-out",
      }}
    >
      <defs>
        <radialGradient id={frostId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={showImpactFlash ? "0.75" : "0.42"} />
          <stop offset="18%" stopColor="#E6E5DD" stopOpacity="0.22" />
          <stop offset="48%" stopColor="#C8F169" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#0B0D0C" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={facetAId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F1F0E8" stopOpacity="0.11" />
          <stop offset="100%" stopColor="#F1F0E8" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={facetBId} x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#C8F169" stopOpacity="0.09" />
          <stop offset="100%" stopColor="#F1F0E8" stopOpacity="0.01" />
        </linearGradient>
      </defs>

      <g
        transform={`translate(${cx} ${cy})`}
        style={{
          transform: showCrack ? `translate(${cx}px, ${cy}px) scale(1)` : `translate(${cx}px, ${cy}px) scale(0.45)`,
          transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {/* Oblique beveled polygonal glass facets catching studio light */}
        <polygon points="0,0 -280,-420 20,-420" fill={`url(#${facetAId})`} />
        <polygon points="0,0 480,-340 520,60" fill={`url(#${facetBId})`} />
        <polygon points="0,0 440,360 110,540" fill={`url(#${facetAId})`} />
        <polygon points="0,0 -490,260 -190,520" fill={`url(#${facetAId})`} />
        <polygon points="0,0 -620,-120 -340,-360" fill={`url(#${facetBId})`} />

        {/* Milky radial impact rosette */}
        <circle r="155" fill={`url(#${frostId})`} />

        {/* Pass 1: Dark refractive crack shadows for tempered glass depth */}
        <g transform="translate(1.8 2)" stroke="#000000" strokeOpacity="0.65" strokeLinecap="round" strokeLinejoin="round">
          <path d="M0 0 L-82 -68 L-185 -158 L-345 -290 L-540 -480" strokeWidth="2.8" />
          <path d="M0 0 L-120 -22 L-290 -58 L-520 -115 L-980 -190" strokeWidth="2.4" />
          <path d="M0 0 L-145 24 L-330 62 L-610 132 L-1240 245" strokeWidth="2.6" />
          <path d="M0 0 L-96 95 L-240 235 L-420 430 L-620 620" strokeWidth="2.5" />
          <path d="M0 0 L-22 145 L-52 340 L-110 590" strokeWidth="2.4" />
          <path d="M0 0 L52 136 L128 315 L220 560" strokeWidth="2.6" />
          <path d="M0 0 L132 98 L315 240 L560 440" strokeWidth="2.9" />
          <path d="M0 0 L180 28 L390 78 L620 140" strokeWidth="2.4" />
          <path d="M0 0 L165 -52 L380 -132 L590 -220" strokeWidth="2.6" />
          <path d="M0 0 L102 -128 L235 -295 L420 -520" strokeWidth="2.7" />
          <path d="M0 0 L18 -160 L48 -350 L90 -520" strokeWidth="2.3" />
        </g>

        {/* Pass 2: Razor-sharp bright tempered-glass edge catchlights spanning full viewport */}
        <g stroke="#F1F0E8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M0 0 L-82 -68 L-185 -158 L-345 -290 L-540 -480" strokeOpacity="0.62" strokeWidth="1.5" />
          <path d="M0 0 L-120 -22 L-290 -58 L-520 -115 L-980 -190" strokeOpacity="0.52" strokeWidth="1.3" />
          <path d="M0 0 L-145 24 L-330 62 L-610 132 L-1240 245" strokeOpacity="0.58" strokeWidth="1.4" />
          <path d="M0 0 L-96 95 L-240 235 L-420 430 L-620 620" strokeOpacity="0.54" strokeWidth="1.3" />
          <path d="M0 0 L-22 145 L-52 340 L-110 590" strokeOpacity="0.50" strokeWidth="1.2" />
          <path d="M0 0 L52 136 L128 315 L220 560" strokeOpacity="0.60" strokeWidth="1.4" />
          <path d="M0 0 L132 98 L315 240 L560 440" strokeOpacity="0.68" strokeWidth="1.6" />
          <path d="M0 0 L180 28 L390 78 L620 140" strokeOpacity="0.56" strokeWidth="1.3" />
          <path d="M0 0 L165 -52 L380 -132 L590 -220" strokeOpacity="0.62" strokeWidth="1.4" />
          <path d="M0 0 L102 -128 L235 -295 L420 -520" strokeOpacity="0.64" strokeWidth="1.5" />
          <path d="M0 0 L18 -160 L48 -350 L90 -520" strokeOpacity="0.52" strokeWidth="1.3" />

          {/* Secondary micro-forks & hairlines */}
          <path d="M0 0 L-44 -138 L-125 -320 L-220 -520" strokeOpacity="0.4" strokeWidth="1.0" />
          <path d="M0 0 L-156 -64 L-385 -168 L-740 -310" strokeOpacity="0.38" strokeWidth="1.0" />
          <path d="M0 0 L-150 68 L-370 175 L-790 365" strokeOpacity="0.35" strokeWidth="1.0" />
          <path d="M0 0 L146 156 L360 390" strokeOpacity="0.45" strokeWidth="1.1" />
          <path d="M0 0 L152 -102 L370 -260 L580 -410" strokeOpacity="0.42" strokeWidth="1.0" />
          <path d="M-185 -158 L-280 -130 L-365 -148" strokeOpacity="0.42" strokeWidth="0.95" />
          <path d="M-330 62 L-435 128 L-525 142" strokeOpacity="0.35" strokeWidth="0.9" />
          <path d="M315 240 L435 215 L520 238" strokeOpacity="0.45" strokeWidth="1.0" />
          <path d="M235 -295 L325 -285 L395 -310" strokeOpacity="0.4" strokeWidth="0.95" />

          {/* Irregular spiderweb cross-fracture rings */}
          <path d="M-24 -20 L-38 -7 L-42 9 L-28 27 L-6 38 L16 36 L34 25 L46 6 L40 -16 L24 -32 L5 -40 Z" strokeOpacity="0.82" strokeWidth="1.4" />
          <path d="M-54 -45 L-84 -16 L-92 18 L-62 58 L-14 82 L36 78 L76 54 L104 14 L92 -34 L54 -72 L10 -88 Z" strokeOpacity="0.62" strokeWidth="1.25" />
          <path d="M-98 -84 L-152 -28 L-168 32 L-114 106 L-26 150 L64 142 L138 98 L188 26 L166 -62 L98 -132 L18 -160 Z" strokeOpacity="0.42" strokeWidth="1.1" />
          <path d="M-185 -158 L-290 -58 L-330 62 L-240 235 L-52 340 L128 315 L315 240 L390 78 L380 -132 L235 -295 L48 -350 Z" strokeOpacity="0.24" strokeWidth="1.0" />
        </g>

        {/* Subtle BlackStudy lime prism edge highlights near impact */}
        <g stroke="#C8F169" strokeOpacity="0.52" strokeWidth="1.15" strokeLinecap="round">
          <path d="M-28 27 L-6 38 L16 36 L34 25" />
          <path d="M54 -72 L92 -34 L104 14" />
          <path d="M0 0 L132 98" />
        </g>

        {/* Crushed black glass impact point center */}
        <polygon points="-9,-5 4,-9 11,1 5,10 -7,8 -12,0" fill="#0B0D0C" stroke="#F1F0E8" strokeOpacity="0.85" strokeWidth="1.5" />

        {/* Falling tempered glass shards on impact */}
        {showCrack ? (
          <g>
            <polygon points="-46,24 -32,30 -38,44" fill="#F1F0E8" fillOpacity="0.78" className="err-shard" />
            <polygon points="48,18 62,25 53,36" fill="#C8F169" fillOpacity="0.68" className="err-shard" style={{ animationDelay: "55ms" }} />
            <polygon points="-10,64 4,70 -3,82" fill="#F1F0E8" fillOpacity="0.65" className="err-shard" style={{ animationDelay: "110ms" }} />
            <polygon points="32,-48 45,-40 37,-30" fill="#F1F0E8" fillOpacity="0.6" className="err-shard" style={{ animationDelay: "80ms" }} />
            <polygon points="-74,-18 -60,-12 -67,-2" fill="#E6E4D8" fillOpacity="0.55" className="err-shard" style={{ animationDelay: "130ms" }} />
          </g>
        ) : null}
      </g>
    </svg>
  );
}
