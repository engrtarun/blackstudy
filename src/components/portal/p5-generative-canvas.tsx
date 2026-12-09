"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { McpTierId } from "@/lib/developer-architecture";

interface ProtocolMeshCanvasProps {
  activeTier: McpTierId;
  onSelectTier?: (tier: McpTierId) => void;
}

const TIER_PILLS: { id: McpTierId; label: string; tag: string; detail: string }[] = [
  { id: "live", label: "Catalog /mcp", tag: "LIVE", detail: "18 read-only tools, zero auth" },
  { id: "creator", label: "Creator MCP", tag: "PLANNED", detail: "OAuth PKCE article drafts" },
  { id: "developer", label: "Developer MCP", tag: "PLANNED", detail: "Catalog + OpenAPI + Skills" },
  { id: "admin", label: "Admin MCP", tag: "RESTRICTED", detail: "Cloudflare Access + HMAC only" },
];

function quadPoint(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  t: number
) {
  const u = 1 - t;
  return {
    x: u * u * x0 + 2 * u * t * cx + t * t * x1,
    y: u * u * y0 + 2 * u * t * cy + t * t * y1,
  };
}

/**
 * Focused architectural routing diagram for /developer. Shows real protocol
 * flows (Clients + Discovery + Skills -> BlackStudy Edge -> MCP Tiers) with a
 * clean mobile DOM fallback so 390px viewports stay readable.
 */
export function ProtocolMeshCanvas({
  activeTier,
  onSelectTier,
}: ProtocolMeshCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(paused);
  const tierRef = useRef<McpTierId>(activeTier);
  const pointerRef = useRef({ x: 0.5, y: 0.5, inside: false });

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    tierRef.current = activeTier;
  }, [activeTier]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const reduceTimer = reducedMotion
      ? window.requestAnimationFrame(() => setPaused(true))
      : null;

    let width = 760;
    let height = 340;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let visible = true;
    let rafId = 0;
    let phase = 0;

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect.width));
      height = Math.max(260, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    resize();
    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              visible = Boolean(entries[0]?.isIntersecting);
            },
            { threshold: 0.05 }
          )
        : null;
    io?.observe(canvas);

    function drawFrame(t: number) {
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const mx = (pointerRef.current.inside ? pointerRef.current.x : 0.5) * width;
      const my = (pointerRef.current.inside ? pointerRef.current.y : 0.5) * height;

      const bg = ctx.createRadialGradient(mx, my, 16, width * 0.5, height * 0.5, width * 0.72);
      bg.addColorStop(0, "rgba(243, 103, 18, 0.11)");
      bg.addColorStop(0.6, "rgba(14, 14, 16, 0.92)");
      bg.addColorStop(1, "#0a0a0b");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle structural 40px grid
      ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
      ctx.lineWidth = 1;
      for (let x = (width % 40) * 0.5; x < width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = (height % 40) * 0.5; y < height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      const sources = [
        { label: "Cursor / Claude / CLI", sub: "MCP Clients", x: width * 0.17, y: height * 0.22 },
        { label: "/llms.txt + /openapi.json", sub: "Static Discovery", x: width * 0.17, y: height * 0.5 },
        { label: "/api/v1/skills", sub: "Downloadable SKILL.md", x: width * 0.17, y: height * 0.78 },
      ];

      const hub = { label: "BlackStudy Edge", sub: "D1 + Workers", x: width * 0.5, y: height * 0.5, r: 26 };

      const targets: { tier: McpTierId; label: string; sub: string; x: number; y: number; color: string }[] = [
        { tier: "live", label: "POST /mcp", sub: "Live · 18 tools", x: width * 0.83, y: height * 0.17, color: "#f36712" },
        { tier: "creator", label: "Creator MCP", sub: "OAuth PKCE · Planned", x: width * 0.83, y: height * 0.39, color: "#ff9352" },
        { tier: "developer", label: "Developer MCP", sub: "Schema + Skills · Planned", x: width * 0.83, y: height * 0.61, color: "#ff9352" },
        { tier: "admin", label: "Admin MCP", sub: "Restricted · Not public", x: width * 0.83, y: height * 0.83, color: "#f59e0b" },
      ];

      const active = tierRef.current;

      sources.forEach((s, i) => {
        const cx = (s.x + hub.x) * 0.52;
        const cy = s.y;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.quadraticCurveTo(cx, cy, hub.x, hub.y);
        ctx.strokeStyle = "rgba(243, 103, 18, 0.32)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        if (!pausedRef.current) {
          const p = quadPoint(s.x, s.y, cx, cy, hub.x, hub.y, (t * 0.38 + i * 0.31) % 1);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = "#ff8133";
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(s.x, s.y, 13, 0, Math.PI * 2);
        ctx.fillStyle = "#141418";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.font = "600 11px ui-monospace, monospace";
        ctx.fillStyle = "#ededef";
        ctx.fillText(s.label, s.x, s.y + 27);
        ctx.font = "400 10px ui-monospace, monospace";
        ctx.fillStyle = "#a1a1a8";
        ctx.fillText(s.sub, s.x, s.y + 40);
      });

      targets.forEach((dst, i) => {
        const isActive = dst.tier === active;
        const cx = (hub.x + dst.x) * 0.48;
        const cy = dst.y;
        ctx.beginPath();
        ctx.moveTo(hub.x, hub.y);
        ctx.quadraticCurveTo(cx, cy, dst.x, dst.y);
        ctx.strokeStyle = isActive ? dst.color : "rgba(255,255,255,0.16)";
        ctx.lineWidth = isActive ? 2.4 : 1.1;
        if (dst.tier === "admin" && !isActive) ctx.setLineDash([4, 4]);
        else ctx.setLineDash([]);
        ctx.stroke();
        ctx.setLineDash([]);

        if (!pausedRef.current && (isActive || dst.tier === "live")) {
          const speed = isActive ? 0.5 : 0.25;
          const p = quadPoint(hub.x, hub.y, cx, cy, dst.x, dst.y, (t * speed + i * 0.21) % 1);
          ctx.beginPath();
          ctx.arc(p.x, p.y, isActive ? 4 : 2.6, 0, Math.PI * 2);
          ctx.fillStyle = dst.color;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(dst.x, dst.y, 14, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? "#22150e" : "#121216";
        ctx.fill();
        ctx.lineWidth = isActive ? 2 : 1;
        ctx.strokeStyle = isActive ? dst.color : "rgba(255,255,255,0.18)";
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.font = "600 11px ui-monospace, monospace";
        ctx.fillStyle = isActive ? "#ffffff" : "#a1a1a8";
        ctx.fillText(dst.label, dst.x, dst.y + 27);
        ctx.font = "400 10px ui-monospace, monospace";
        ctx.fillStyle = isActive ? dst.color : "#73737c";
        ctx.fillText(dst.sub, dst.x, dst.y + 40);
      });

      const pulse = pausedRef.current ? 0.4 : (Math.sin(t * 2.5) + 1) * 0.5;
      ctx.beginPath();
      ctx.arc(hub.x, hub.y, hub.r + 8 + pulse * 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(243, 103, 18, ${0.18 + pulse * 0.18})`;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(hub.x, hub.y, hub.r, 0, Math.PI * 2);
      ctx.fillStyle = "#18120e";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#f36712";
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.font = "700 11px ui-monospace, monospace";
      ctx.fillStyle = "#ededef";
      ctx.fillText(hub.label, hub.x, hub.y + hub.r + 17);
      ctx.font = "400 10px ui-monospace, monospace";
      ctx.fillStyle = "#a1a1a8";
      ctx.fillText(hub.sub, hub.x, hub.y + hub.r + 30);

      ctx.restore();
    }

    function loop() {
      if (visible && !pausedRef.current) {
        phase += 0.016;
      }
      drawFrame(phase);
      rafId = window.requestAnimationFrame(loop);
    }

    drawFrame(0);
    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      if (reduceTimer !== null) window.cancelAnimationFrame(reduceTimer);
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      io?.disconnect();
    };
  }, []);

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: (e.clientX - rect.left) / Math.max(1, rect.width),
      y: (e.clientY - rect.top) / Math.max(1, rect.height),
      inside: true,
    };
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#0b0b0d]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#121215] px-4 py-2.5">
        <span className="portal-mono text-xs text-[#ededef]">
          BlackStudy Protocol Routing
        </span>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Resume diagram animation" : "Pause diagram animation"}
          className="portal-mono inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/12 bg-[#1a1a1f] px-3 py-1 text-[11px] text-[#ededef] hover:border-[#f36712]/50"
        >
          {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          <span>{paused ? "Play" : "Pause"}</span>
        </button>
      </div>

      {/* Desktop interactive canvas */}
      <div className="hidden h-[340px] w-full sm:block">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => {
            pointerRef.current.inside = false;
          }}
          aria-label="Interactive diagram showing Clients, llms.txt, and skills routing through BlackStudy Edge to Catalog /mcp, Creator MCP, Developer MCP, and Admin MCP."
          className="block h-full w-full"
        />
      </div>

      {/* Clean mobile architecture stack so 390px viewports stay sharp and legible */}
      <div className="space-y-3 p-4 sm:hidden">
        <div className="rounded-xl border border-white/10 bg-[#121215] p-3">
          <p className="portal-mono text-[10px] uppercase tracking-wider text-[#a1a1a8]">
            Inputs &amp; Clients
          </p>
          <p className="mt-1 text-sm text-[#ededef]">
            Cursor, Claude Code, /llms.txt, /openapi.json, /api/v1/skills
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2">
          {TIER_PILLS.map((pill) => {
            const active = activeTier === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => onSelectTier?.(pill.id)}
                className={`flex min-h-[48px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left ${
                  active
                    ? "border-[#f36712]/70 bg-[#f36712]/14 text-white"
                    : "border-white/10 bg-[#121215] text-[#c6c6ce]"
                }`}
              >
                <div>
                  <p className="text-sm font-medium">{pill.label}</p>
                  <p className="text-xs text-[#a1a1a8]">{pill.detail}</p>
                </div>
                <span className="portal-mono shrink-0 rounded-full border border-white/15 bg-black/50 px-2 py-0.5 text-[10px] text-[#ff9352]">
                  {pill.tag}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop synchronized tier switcher bar */}
      <div className="hidden flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#121215] px-4 py-2.5 sm:flex">
        <div className="flex flex-wrap gap-1.5">
          {TIER_PILLS.map((pill) => {
            const active = activeTier === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => onSelectTier?.(pill.id)}
                className={`portal-mono inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] transition-colors ${
                  active
                    ? pill.id === "admin"
                      ? "border-amber-400/60 bg-amber-500/15 text-amber-200"
                      : "border-[#f36712]/70 bg-[#f36712]/16 text-[#ff9352]"
                    : "border-white/10 bg-[#0a0a0b] text-[#a1a1a8] hover:text-white"
                }`}
              >
                <span>{pill.label}</span>
                <span className="rounded bg-black/50 px-1.5 py-0.5 text-[9px] tracking-wider">
                  {pill.tag}
                </span>
              </button>
            );
          })}
        </div>
        <span className="portal-mono text-[11px] text-[#73737c]">
          Selected: <span className="text-[#ff9352]">{activeTier.toUpperCase()}</span>
        </span>
      </div>
    </div>
  );
}
