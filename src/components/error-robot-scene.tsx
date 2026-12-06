"use client";

import { useEffect, useState } from "react";

type Phase = "fly" | "impact" | "settle" | "idle";

export function ErrorRobotScene() {
  const [phase, setPhase] = useState<Phase>("fly");
  const [dizzyFlash, setDizzyFlash] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      // Defer by a tick: React's lint rule rejects a synchronous setState in
      // an effect body, and the first paint can stay on the fly pose.
      const tReduced = window.setTimeout(() => setPhase("idle"), 0);
      return () => window.clearTimeout(tReduced);
    }

    // Video starts directly from 00:01 where the mini-bot enters -> glass impact -> continuous live idle loop.
    const tImpact = window.setTimeout(() => setPhase("impact"), 520);
    const tSettle = window.setTimeout(() => setPhase("settle"), 1480);
    const tIdle = window.setTimeout(() => setPhase("idle"), 2250);

    // Subtle playful dizzy cameo every few seconds so the bot stays expressive ("end tak hilta rahe").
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

  const botTransform =
    phase === "fly"
      ? "translate(74px, -26px) scale(0.56) rotate(-18deg)"
      : phase === "impact"
        ? "translate(0px, -12px) scale(1.06, 0.94) rotate(5deg)"
        : phase === "settle"
          ? "translate(0px, 6px) scale(0.98, 1.02) rotate(-2deg)"
          : "translate(0px, 4px) scale(1) rotate(0deg)";

  return (
    <div
      className={
        showImpactFlash
          ? "err-stage-shake relative mx-auto aspect-[4/3] w-full max-w-[440px] select-none overflow-hidden"
          : "relative mx-auto aspect-[4/3] w-full max-w-[440px] select-none overflow-hidden"
      }
      aria-hidden="true"
    >
      {/* Background blurred diagnostic code matrix styled like video depth */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden opacity-25 [mask-image:radial-gradient(ellipse_at_center,black_38%,transparent_80%)]"
      >
        <div className="err-code-drift space-y-2 p-6 font-mono text-[10px] leading-relaxed text-muted blur-[0.8px]">
          <p>01  const route = await resolveStudyTarget(slug);</p>
          <p>02  if (!response.ok) throw new BoundaryFault(digest);</p>
          <p>03  portal.trajectory =&gt; impact(glass_plane_z0);</p>
          <p>04  telemetry: zero_pii · status=500 · retrying=ready</p>
          <p>05  bot.stance = &quot;upright&quot;; bot.cap = &quot;lime-backwards&quot;;</p>
          <p>06  // waiting for Try again or Home</p>
          <p>07  const route = await resolveStudyTarget(slug);</p>
          <p>08  telemetry: zero_pii · status=500 · retrying=ready</p>
        </div>
      </div>

      {/* Subtle ambient lime & amber glow behind robot & portal */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 60% 48%, rgba(200, 241, 105, 0.14) 0%, rgba(23, 28, 24, 0.35) 42%, transparent 72%)",
        }}
      />

      <svg
        viewBox="0 0 440 330"
        className="relative z-10 h-full w-full overflow-visible"
        fill="none"
      >
        <defs>
          {/* Ceramic white-paper shell shading for 3D depth */}
          <radialGradient id="bs-bot-shell" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FAFAF5" />
            <stop offset="55%" stopColor="#ECEAE0" />
            <stop offset="100%" stopColor="#B8B6AC" />
          </radialGradient>

          <linearGradient id="bs-cap-lime" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#DCF88D" />
            <stop offset="55%" stopColor="#C8F169" />
            <stop offset="100%" stopColor="#7C9E2B" />
          </linearGradient>

          <linearGradient id="bs-cap-brim" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#262C27" />
            <stop offset="50%" stopColor="#171C18" />
            <stop offset="100%" stopColor="#0E120F" />
          </linearGradient>

          <linearGradient id="bs-visor" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1B211C" />
            <stop offset="40%" stopColor="#0B0D0C" />
            <stop offset="100%" stopColor="#060807" />
          </linearGradient>

          <linearGradient id="bs-flame" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F1F0E8" />
            <stop offset="35%" stopColor="#C8F169" />
            <stop offset="100%" stopColor="#E7B37A" stopOpacity="0" />
          </linearGradient>

          <filter id="bs-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Distant portal ring present during 00:01 fly-in and glowing softly behind */}
        <g
          transform="translate(290 120)"
          style={{
            opacity: phase === "fly" ? 0.92 : phase === "impact" ? 0.35 : 0.14,
            transition: "opacity 700ms ease",
          }}
        >
          <g className="err-portal-spin">
            <circle
              r="76"
              stroke="#C8F169"
              strokeOpacity="0.45"
              strokeWidth="2"
              strokeDasharray="24 14 8 12"
            />
            <circle
              r="58"
              stroke="#E7B37A"
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeDasharray="16 20"
            />
          </g>
        </g>

        {/* Cracked glass impact web (erupts cleanly right behind robot at 00:03 and stays visible) */}
        <g
          transform="translate(252 132)"
          style={{
            opacity: showCrack ? 1 : 0,
            transform: showCrack ? "translate(252px, 132px) scale(1)" : "translate(252px, 132px) scale(0.45)",
            transition: "opacity 160ms ease-out, transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {/* Impact frosted flash core */}
          <circle
            r="26"
            fill="#F1F0E8"
            fillOpacity={showImpactFlash ? 0.24 : 0.06}
            style={{ transition: "fill-opacity 450ms ease" }}
          />
          <circle r="7" fill="#0B0D0C" stroke="#F1F0E8" strokeOpacity="0.7" strokeWidth="1.4" />

          {/* Radial shatter fractures */}
          <g stroke="#F1F0E8" strokeOpacity="0.58" strokeLinecap="round">
            <path d="M0 0 L-128 -96" strokeWidth="1.4" />
            <path d="M0 0 L-168 -18 L-198 -28" strokeWidth="1.1" />
            <path d="M0 0 L-148 72 L-176 92" strokeWidth="1.3" />
            <path d="M0 0 L-58 148" strokeWidth="1.1" />
            <path d="M0 0 L52 146 L72 178" strokeWidth="1.2" />
            <path d="M0 0 L134 84 L166 112" strokeWidth="1.5" />
            <path d="M0 0 L164 -24 L196 -14" strokeWidth="1.1" />
            <path d="M0 0 L106 -112 L132 -136" strokeWidth="1.4" />
            <path d="M0 0 L-12 -128" strokeWidth="1.2" />
            {/* Secondary hairline forks */}
            <path d="M-74 -55 L-98 -38" strokeWidth="0.9" strokeOpacity="0.45" />
            <path d="M84 52 L114 42" strokeWidth="0.9" strokeOpacity="0.45" />
            <path d="M62 -66 L94 -64" strokeWidth="0.9" strokeOpacity="0.45" />
          </g>

          {/* Concentric spiderweb fracture rings + subtle lime glint */}
          <g stroke="#F1F0E8" strokeOpacity="0.34" strokeWidth="1">
            <path d="M-24 -18 L-30 -3 L-26 14 L-10 26 L11 25 L25 14 L30 -4 L19 -20 L-2 -24 Z" />
            <path d="M-54 -40 L-68 -8 L-58 28 L-23 58 L22 57 L55 34 L68 -9 L44 -45 L-6 -54 Z" />
            <path d="M-92 -69 L-114 -12 L-96 47 L-38 96 L36 96 L92 58 L112 -16 L75 -78 L-9 -92 Z" strokeOpacity="0.22" />
          </g>
          <path d="M-12 26 L11 25 L25 14" stroke="#C8F169" strokeOpacity="0.55" strokeWidth="1.1" />

          {/* Tiny glass shards falling off impact */}
          {showCrack ? (
            <g>
              <polygon points="-24,18 -14,22 -18,32" fill="#F1F0E8" fillOpacity="0.72" className="err-shard" />
              <polygon points="36,12 46,18 39,26" fill="#C8F169" fillOpacity="0.65" className="err-shard" style={{ animationDelay: "60ms" }} />
              <polygon points="-4,38 5,42 1,50" fill="#F1F0E8" fillOpacity="0.6" className="err-shard" style={{ animationDelay: "120ms" }} />
              <polygon points="18,-28 28,-22 22,-15" fill="#F1F0E8" fillOpacity="0.55" className="err-shard" style={{ animationDelay: "90ms" }} />
            </g>
          ) : null}
        </g>

        {/* Ground reflection shadow once settled */}
        <ellipse
          cx="228"
          cy="288"
          rx="48"
          ry="8"
          fill="#000000"
          fillOpacity={phase === "fly" ? 0.15 : 0.45}
          style={{ transition: "fill-opacity 600ms ease" }}
        />

        {/* BLACKSTUDY MINI-BOT */}
        <g
          transform="translate(228 178)"
          style={{
            transform: `translate(228px, 178px) ${botTransform}`,
            transition: "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          <g className={phase === "idle" || phase === "settle" ? "err-bot-hover" : undefined}>
            {/* Twin hovering boot thrusters */}
            <g className="err-thruster" filter="url(#bs-glow)">
              <path d="M-24 94 L-18 118 L-12 94 Z" fill="url(#bs-flame)" />
              <path d="M12 94 L18 118 L24 94 Z" fill="url(#bs-flame)" />
            </g>

            {/* Left leg + boot */}
            <rect x="-24" y="64" width="11" height="16" rx="5" fill="#2A2B28" />
            <path
              d="M-30 78 C-30 74 -11 74 -11 78 L-10 92 C-10 95 -31 95 -31 92 Z"
              fill="url(#bs-bot-shell)"
              stroke="#2A2B28"
              strokeWidth="1.5"
            />
            <rect x="-27" y="88" width="14" height="3.5" rx="1.75" fill="#C8F169" fillOpacity="0.85" />

            {/* Right leg + boot */}
            <rect x="13" y="64" width="11" height="16" rx="5" fill="#2A2B28" />
            <path
              d="M11 78 C11 74 30 74 30 78 L31 92 C31 95 10 95 10 92 Z"
              fill="url(#bs-bot-shell)"
              stroke="#2A2B28"
              strokeWidth="1.5"
            />
            <rect x="13" y="88" width="14" height="3.5" rx="1.75" fill="#C8F169" fillOpacity="0.85" />

            {/* Left articulated arm (counter-balance sway) */}
            <g className="err-arm-left">
              <circle cx="-36" cy="24" r="6" fill="#2A2B28" />
              <path
                d="M-38 26 C-49 32 -53 46 -49 56"
                stroke="url(#bs-bot-shell)"
                strokeWidth="11"
                strokeLinecap="round"
              />
              <circle cx="-48" cy="58" r="7" fill="#2A2B28" />
              <circle cx="-48" cy="58" r="3" fill="#C8F169" fillOpacity="0.7" />
            </g>

            {/* Right articulated arm (waves / taps cap visor continuously in idle!) */}
            <g className={phase === "idle" ? "err-arm-cap" : undefined}>
              <circle cx="36" cy="24" r="6" fill="#2A2B28" />
              <path
                d={
                  phase === "fly" || phase === "impact"
                    ? "M38 26 C52 18 58 6 54 -6"
                    : "M38 26 C53 16 56 -8 46 -28"
                }
                stroke="url(#bs-bot-shell)"
                strokeWidth="11"
                strokeLinecap="round"
              />
              <circle
                cx={phase === "fly" || phase === "impact" ? "54" : "45"}
                cy={phase === "fly" || phase === "impact" ? "-8" : "-30"}
                r="7"
                fill="#2A2B28"
              />
              <circle
                cx={phase === "fly" || phase === "impact" ? "54" : "45"}
                cy={phase === "fly" || phase === "impact" ? "-8" : "-30"}
                r="3"
                fill="#C8F169"
                fillOpacity="0.85"
              />
            </g>

            {/* Compact ceramic torso + chest core */}
            <rect
              x="-32"
              y="12"
              width="64"
              height="56"
              rx="22"
              fill="url(#bs-bot-shell)"
              stroke="#2A2B28"
              strokeWidth="1.8"
            />
            {/* Dark chest collar plate */}
            <path d="M-21 17 H21 C18 25 -18 25 -21 17 Z" fill="#171C18" />
            {/* Glowing lime core badge */}
            <rect x="-11" y="31" width="22" height="14" rx="5" fill="#111512" stroke="#2A2B28" strokeWidth="1.2" />
            <rect
              x="-6"
              y="34.5"
              width="12"
              height="7"
              rx="3"
              fill="#C8F169"
              filter="url(#bs-glow)"
            />

            {/* Neck joint */}
            <rect x="-12" y="2" width="24" height="14" rx="5" fill="#2A2B28" />

            {/* Articulated Robot Head + Backwards BlackStudy Lime Cap */}
            <g className={phase === "idle" ? "err-head-bob" : undefined} transform="translate(0 -38)">
              {/* Left & right antenna ears */}
              <rect x="-49" y="-18" width="9" height="24" rx="4.5" fill="#2A2B28" />
              <line x1="-45" y1="-18" x2="-45" y2="-36" stroke="#F1F0E8" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="-45" cy="-37" r="3" fill="#C8F169" filter="url(#bs-glow)" />

              <rect x="40" y="-18" width="9" height="24" rx="4.5" fill="#2A2B28" />
              <line x1="45" y1="-18" x2="45" y2="-36" stroke="#F1F0E8" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="45" cy="-37" r="3" fill="#C8F169" filter="url(#bs-glow)" />

              {/* Main rounded head housing */}
              <rect
                x="-44"
                y="-38"
                width="88"
                height="72"
                rx="28"
                fill="url(#bs-bot-shell)"
                stroke="#2A2B28"
                strokeWidth="2"
              />

              {/* Backwards BlackStudy cap sitting tilted on head */}
              <g transform="translate(0 -34) rotate(-4)">
                <path
                  d="M-36 10 C-36 -18 36 -18 36 10 Z"
                  fill="url(#bs-cap-lime)"
                  stroke="#171C18"
                  strokeWidth="1.6"
                />
                {/* Cap panel seam highlights */}
                <path d="M0 -10 C-10 -2 -12 6 -12 10" stroke="#171C18" strokeOpacity="0.22" strokeWidth="1.2" />
                <path d="M0 -10 C10 -2 12 6 12 10" stroke="#171C18" strokeOpacity="0.22" strokeWidth="1.2" />
                <circle cx="0" cy="-12" r="3.2" fill="#171C18" />
                {/* Backwards cap snapback strap cutout + wide brim protruding backward/sideways */}
                <path
                  d="M-24 8 C-10 3 10 3 24 8 L46 14 C50 15 48 21 40 20 L-26 14 Z"
                  fill="url(#bs-cap-brim)"
                  stroke="#C8F169"
                  strokeOpacity="0.55"
                  strokeWidth="1"
                />
              </g>

              {/* Recessed black OLED face visor */}
              <rect
                x="-34"
                y="-19"
                width="68"
                height="46"
                rx="16"
                fill="url(#bs-visor)"
                stroke="#2A2B28"
                strokeWidth="2"
              />
              {/* Crisp curved glass reflection across visor */}
              <path
                d="M-27 -11 C-14 -16 4 -16 20 -13"
                stroke="#F1F0E8"
                strokeOpacity="0.16"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {/* VISOR FACIAL EXPRESSIONS MATCHING VIDEO PHASES */}
              {isStartled ? (
                /* 00:01–00:02 Startled fly-in eyes & mouth */
                <g filter="url(#bs-glow)">
                  <circle cx="-14" cy="-1" r="7.5" fill="#C8F169" />
                  <circle cx="-12.5" cy="-2" r="3" fill="#0B0D0C" />
                  <circle cx="14" cy="-1" r="7.5" fill="#C8F169" />
                  <circle cx="15.5" cy="-2" r="3" fill="#0B0D0C" />
                  <ellipse cx="0" cy="14" rx="6.5" ry="5" fill="#C8F169" />
                </g>
              ) : isDizzy ? (
                /* 00:03–00:05 Dizzy crash spiral eyes & squiggly mouth */
                <g filter="url(#bs-glow)">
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
                /* 00:07–00:09+ Continuous alive happy squinting eyes + cheerful blink loop */
                <g filter="url(#bs-glow)">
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
  );
}
