"use client";

import { useState } from "react";
import { Play } from "lucide-react";

const SAMPLE_REQUESTS = [
  { label: "GET /api/v1", path: "/api/v1", note: "Discovery index" },
  { label: "GET /programmes", path: "/api/v1/programmes", note: "Programmes + counts" },
  { label: "GET /universities", path: "/api/v1/universities", note: "Universities + boards" },
  { label: "GET /subjects", path: "/api/v1/subjects?programme=BCA&pageSize=4", note: "BCA subjects" },
  { label: "GET /resources", path: "/api/v1/resources?kind=paper&pageSize=4", note: "Papers sample" },
  { label: "GET /articles", path: "/api/v1/articles?pageSize=4", note: "Community guides" },
  { label: "GET /exams", path: "/api/v1/exams?programme=BCA", note: "IST schedules" },
  { label: "GET /search", path: "/api/v1/search?q=dbms", note: "Grouped search" },
  { label: "GET /skills", path: "/api/v1/skills", note: "Installable agent skills" },
] as const;

export function PortalApiExplorer() {
  const [selectedPath, setSelectedPath] = useState<string>("/api/v1");
  const [running, setRunning] = useState(false);
  const [statusLine, setStatusLine] = useState("Ready · CORS * · GET only");
  const [responseText, setResponseText] = useState(
    `// Select any GET endpoint above and click "Send GET" to inspect real JSON.`
  );

  async function runGetRequest() {
    if (running) return;
    setRunning(true);
    setStatusLine(`GET ${selectedPath} ...`);
    const started = performance.now();
    try {
      const res = await fetch(selectedPath, { method: "GET" });
      const elapsed = Math.round(performance.now() - started);
      const cacheHeader = res.headers.get("cache-control") ?? "none";
      const raw = await res.text();
      let formatted = raw;
      try {
        formatted = JSON.stringify(JSON.parse(raw), null, 2);
      } catch {
        // Keep raw payload
      }
      setStatusLine(`HTTP ${res.status} · ${elapsed}ms · cache: ${cacheHeader}`);
      setResponseText(formatted.slice(0, 4800));
    } catch (err) {
      setStatusLine("Network error");
      setResponseText(
        `Unable to fetch ${selectedPath}: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="rounded-2xl border border-white/12 bg-[#0e0e10] p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="portal-mono text-xs uppercase tracking-wider text-[#ff9352]">
            Live REST v1 Runner
          </p>
          <p className="mt-0.5 text-sm text-[#a1a1a8]">
            Runs a live <code className="portal-mono text-white">GET</code> call against this
            BlackStudy deployment.
          </p>
        </div>

        <button
          type="button"
          onClick={runGetRequest}
          disabled={running}
          className="portal-orange-btn inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold disabled:opacity-60"
        >
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          <span>{running ? "Fetching..." : "Send GET"}</span>
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {SAMPLE_REQUESTS.map((req) => {
          const active = selectedPath === req.path;
          return (
            <button
              key={req.path}
              type="button"
              onClick={() => setSelectedPath(req.path)}
              className={`portal-mono min-h-[38px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                active
                  ? "border-[#f36712]/70 bg-[#f36712]/18 text-[#ff9352]"
                  : "border-white/10 bg-[#0a0a0b] text-[#a1a1a8] hover:text-white"
              }`}
            >
              {req.label}
            </button>
          );
        })}
      </div>

      <div className="mt-4 rounded-xl border border-white/10 bg-[#0a0a0b] p-3.5">
        <div className="portal-mono flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2 text-[11px] text-[#73737c]">
          <span className="truncate text-white">GET {selectedPath}</span>
          <span className="text-[#ff9352]">{statusLine}</span>
        </div>
        <pre className="portal-mono mt-2.5 max-h-[280px] overflow-auto text-xs leading-relaxed text-[#d7d7de]">
          <code>{responseText}</code>
        </pre>
      </div>
    </div>
  );
}
