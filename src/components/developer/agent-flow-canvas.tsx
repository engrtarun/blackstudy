"use client";

import { useEffect, useRef } from "react";
import type { McpTierId } from "@/lib/developer-architecture";

interface AgentFlowCanvasProps {
  activeTier: McpTierId;
  onSelectTier?: (tier: McpTierId) => void;
}

interface NodeDef {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  radius: number;
  tier?: McpTierId;
  accent?: string;
}

const TIER_PILLS: { id: McpTierId; label: string; tag: string }[] = [
  { id: "live", label: "Catalog /mcp", tag: "LIVE" },
  { id: "creator", label: "Creator MCP", tag: "PLAN" },
  { id: "developer", label: "Developer MCP", tag: "PLAN" },
  { id: "admin", label: "Admin MCP", tag: "LOCK" },
];

function pointOnQuadBezier(
  p0x: number,
  p0y: number,
  cx: number,
  cy: number,
  p1x: number,
  p1y: number,
  t: number
) {
  const u = 1 - t;
  return {
    x: u * u * p0x + 2 * u * t * cx + t * t * p1x,
    y: u * u * p0y + 2 * u * t * cy + t * t * p1y,
  };
}

/**
 * Native 60fps HTML5 canvas visualizer showing BlackStudy's converging agent flow:
 * Clients + Manifests + Skills -> Protocol Hub -> Scoped MCP Tiers.
 */
export function AgentFlowCanvas({ activeTier, onSelectTier }: AgentFlowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef<{ x: number; y: number; inside: boolean }>({
    x: 0.5,
    y: 0.5,
    inside: false,
  });
  const activeTierRef = useRef<McpTierId>(activeTier);

  useEffect(() => {
    activeTierRef.current = activeTier;
  }, [activeTier]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let width = 640;
    let height = 340;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let visible = true;
    let rafId = 0;
    const startTime = performance.now();

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      width = Math.max(280, Math.floor(rect.width));
      height = Math.max(240, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (reducedMotion) drawFrame(0);
    });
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

    function drawFrame(elapsedMs: number) {
      if (!ctx) return;
      const t = elapsedMs * 0.001;
      const tier = activeTierRef.current;
      const compact = width < 560;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Subtle background gradient + 36px bento grid
      const bg = ctx.createRadialGradient(
        width * (pointerRef.current.inside ? pointerRef.current.x : 0.5),
        height * (pointerRef.current.inside ? pointerRef.current.y : 0.45),
        20,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      bg.addColorStop(0, "rgba(200, 241, 105, 0.08)");
      bg.addColorStop(0.5, "rgba(17, 21, 18, 0.42)");
      bg.addColorStop(1, "rgba(11, 13, 12, 0.96)");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "rgba(42, 43, 40, 0.55)";
      ctx.lineWidth = 1;
      const step = compact ? 32 : 40;
      for (let gx = (width % step) * 0.5; gx < width; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (let gy = (height % step) * 0.5; gy < height; gy += step) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      const sources: NodeDef[] = compact
        ? [
            { id: "ide", label: "IDE / Agent", sublabel: "MCP client", x: width * 0.2, y: 46, radius: 13 },
            { id: "llms", label: "/llms.txt", sublabel: "OpenAPI 3.1", x: width * 0.5, y: 46, radius: 13 },
            { id: "skills", label: "Skills", sublabel: "SKILL.md", x: width * 0.8, y: 46, radius: 13 },
          ]
        : [
            { id: "ide", label: "IDE / Agent", sublabel: "Cursor · Claude", x: width * 0.16, y: height * 0.23, radius: 16 },
            { id: "llms", label: "/llms.txt + Schema", sublabel: "Discovery", x: width * 0.16, y: height * 0.5, radius: 16 },
            { id: "skills", label: "Workspace Skills", sublabel: "14 SKILL.md", x: width * 0.16, y: height * 0.77, radius: 16 },
          ];

      const hub: NodeDef = compact
        ? { id: "hub", label: "Protocol Hub", sublabel: "HTTP · JSON-RPC", x: width * 0.5, y: height * 0.45, radius: 22 }
        : { id: "hub", label: "BlackStudy Hub", sublabel: "Origin + Schema", x: width * 0.5, y: height * 0.5, radius: 26 };

      const targets: NodeDef[] = compact
        ? [
            { id: "live", tier: "live", label: "/mcp", sublabel: "LIVE · 18 tools", x: width * 0.14, y: height - 52, radius: 13, accent: "#C8F169" },
            { id: "creator", tier: "creator", label: "Creator", sublabel: "OAuth PKCE", x: width * 0.38, y: height - 52, radius: 13, accent: "#C8F169" },
            { id: "developer", tier: "developer", label: "Dev MCP", sublabel: "Superset", x: width * 0.62, y: height - 52, radius: 13, accent: "#C8F169" },
            { id: "admin", tier: "admin", label: "Admin", sublabel: "Restricted", x: width * 0.86, y: height - 52, radius: 13, accent: "#F59E0B" },
          ]
        : [
            { id: "live", tier: "live", label: "Catalog MCP (/mcp)", sublabel: "LIVE · 18 read tools", x: width * 0.83, y: height * 0.17, radius: 15, accent: "#C8F169" },
            { id: "creator", tier: "creator", label: "Creator MCP", sublabel: "OAuth PKCE · Planned", x: width * 0.83, y: height * 0.39, radius: 15, accent: "#C8F169" },
            { id: "developer", tier: "developer", label: "Developer MCP", sublabel: "Live + OpenAPI + Skills", x: width * 0.83, y: height * 0.61, radius: 15, accent: "#C8F169" },
            { id: "admin", tier: "admin", label: "Admin MCP", sublabel: "CF Access · Restricted", x: width * 0.83, y: height * 0.83, radius: 15, accent: "#F59E0B" },
          ];

      // Draw paths Sources -> Hub
      sources.forEach((src, i) => {
        const cx = compact ? (src.x + hub.x) * 0.5 : (src.x + hub.x) * 0.52;
        const cy = compact ? (src.y + hub.y) * 0.48 : src.y;

        ctx.beginPath();
        ctx.moveTo(src.x, src.y);
        ctx.quadraticCurveTo(cx, cy, hub.x, hub.y);
        ctx.strokeStyle = "rgba(200, 241, 105, 0.32)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        if (!reducedMotion) {
          const pt = pointOnQuadBezier(src.x, src.y, cx, cy, hub.x, hub.y, (t * 0.36 + i * 0.28) % 1);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
          ctx.fillStyle = "#C8F169";
          ctx.fill();
        }
      });

      // Draw paths Hub -> Targets
      targets.forEach((dst, i) => {
        const isActive = dst.tier === tier;
        const accent = dst.accent ?? "#C8F169";
        const cx = compact ? (hub.x + dst.x) * 0.5 : (hub.x + dst.x) * 0.48;
        const cy = compact ? (hub.y + dst.y) * 0.52 : dst.y;

        ctx.beginPath();
        ctx.moveTo(hub.x, hub.y);
        ctx.quadraticCurveTo(cx, cy, dst.x, dst.y);
        ctx.strokeStyle = isActive
          ? accent
          : dst.tier === "live"
            ? "rgba(200, 241, 105, 0.28)"
            : "rgba(150, 149, 143, 0.22)";
        ctx.lineWidth = isActive ? 2.4 : 1.1;
        if (dst.tier === "admin" && !isActive) {
          ctx.setLineDash([4, 4]);
        } else {
          ctx.setLineDash([]);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        if (!reducedMotion && (isActive || dst.tier === "live")) {
          const speed = isActive ? 0.5 : 0.25;
          const pt = pointOnQuadBezier(hub.x, hub.y, cx, cy, dst.x, dst.y, (t * speed + i * 0.19) % 1);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isActive ? 4 : 2.6, 0, Math.PI * 2);
          ctx.fillStyle = accent;
          ctx.fill();
        }
      });

      // Hub concentric pulse
      const pulse = reducedMotion ? 0.4 : (Math.sin(t * 2.4) + 1) * 0.5;
      ctx.beginPath();
      ctx.arc(hub.x, hub.y, hub.radius + 9 + pulse * 8, 0, Math.PI * 2);
      ctx.strokeStyle =
        tier === "admin"
          ? `rgba(245, 158, 11, ${0.14 + pulse * 0.16})`
          : `rgba(200, 241, 105, ${0.14 + pulse * 0.18})`;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Draw all nodes
      const drawNode = (node: NodeDef, isActive: boolean, isHub = false) => {
        const accent = node.accent ?? "#C8F169";
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
        ctx.fillStyle = isHub ? "#171C18" : isActive ? "#1B2217" : "#111512";
        ctx.fill();
        ctx.lineWidth = isActive || isHub ? 2 : 1.1;
        ctx.strokeStyle = isActive || isHub ? accent : "#2A2B28";
        ctx.stroke();

        // Core dot
        ctx.beginPath();
        ctx.arc(node.x, node.y, isHub ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = isActive || isHub ? accent : "#96958F";
        ctx.fill();

        // Labels
        ctx.textAlign = "center";
        ctx.font = compact
          ? "600 10px ui-monospace, SFMono-Regular, monospace"
          : "600 11px ui-monospace, SFMono-Regular, monospace";
        ctx.fillStyle = isActive || isHub ? "#F1F0E8" : "rgba(241, 240, 232, 0.78)";
        const labelOffsetY = isHub ? node.radius + 16 : compact ? node.radius + 13 : node.radius + 15;
        ctx.fillText(node.label, node.x, node.y + labelOffsetY);

        if (!compact || isHub) {
          ctx.font = "400 10px ui-monospace, SFMono-Regular, monospace";
          ctx.fillStyle = isActive ? accent : "#96958F";
          ctx.fillText(node.sublabel, node.x, node.y + labelOffsetY + 13);
        }
      };

      sources.forEach((s) => drawNode(s, false));
      drawNode(hub, true, true);
      targets.forEach((dst) => drawNode(dst, dst.tier === tier));

      ctx.restore();
    }

    function loop(now: number) {
      if (visible && !reducedMotion) {
        drawFrame(now - startTime);
      }
      rafId = window.requestAnimationFrame(loop);
    }

    drawFrame(0);
    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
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
    <div className="relative overflow-hidden rounded-2xl border border-line bg-ink shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/80 bg-forest/80 px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-xs text-paper">
          <span className="h-2 w-2 rounded-full bg-lime" aria-hidden="true" />
          <span>Agent Signal Topology · 60fps Canvas</span>
        </div>
        <span className="font-mono text-[11px] text-muted">
          Click a plane below to trace active routes
        </span>
      </div>

      <div className="relative h-[280px] w-full sm:h-[340px]">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => {
            pointerRef.current.inside = false;
          }}
          aria-label="Interactive diagram connecting IDEs, llms.txt manifests, and repository skills through BlackStudy protocol hub to Live /mcp, Creator MCP, Developer MCP, and Restricted Admin MCP."
          className="block h-full w-full"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/80 bg-card/75 px-3 py-2.5 sm:px-4">
        <div className="flex flex-wrap gap-1.5">
          {TIER_PILLS.map((pill) => {
            const active = activeTier === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => onSelectTier?.(pill.id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${
                  active
                    ? pill.id === "admin"
                      ? "border-amber-400/60 bg-amber-400/15 text-amber-200"
                      : "border-lime/60 bg-lime/15 text-lime"
                    : "border-line bg-ink/80 text-muted hover:border-line hover:text-paper"
                }`}
              >
                <span>{pill.label}</span>
                <span className="rounded bg-ink/80 px-1.5 py-0.5 text-[9px] tracking-wider">
                  {pill.tag}
                </span>
              </button>
            );
          })}
        </div>
        <span className="font-mono text-[11px] text-muted">
          {activeTier === "live"
            ? "Active production endpoint: POST /mcp"
            : activeTier === "admin"
              ? "Isolated operator boundary (never public)"
              : `Viewing roadmap plane: ${activeTier.toUpperCase()}`}
        </span>
      </div>
    </div>
  );
}
