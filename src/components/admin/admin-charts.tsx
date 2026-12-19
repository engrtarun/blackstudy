"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export type PieSlice = {
  label: string;
  value: number;
  color: string;
};

export type DailyBarPoint = {
  label: string;
  articles: number;
  users: number;
  comments: number;
};

function DonutChartCard({
  title,
  subtitle,
  slices,
  centerLabel,
}: {
  title: string;
  subtitle: string;
  slices: PieSlice[];
  centerLabel: string;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);

  const radius = 52;
  const circumference = 2 * Math.PI * radius;

  const segments = slices.reduce<
    (PieSlice & { dash: number; offset: number; pct: number })[]
  >((acc, slice) => {
    const prevUsed = acc.reduce((sum, item) => sum + item.dash, 0);
    const ratio = total > 0 ? slice.value / total : 0;
    const dash = ratio * circumference;
    acc.push({
      ...slice,
      dash,
      offset: -prevUsed,
      pct: Math.round(ratio * 100),
    });
    return acc;
  }, []);

  const activeSlice = hovered ? segments.find((s) => s.label === hovered) : null;

  return (
    <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#121316] p-4 sm:p-5">
      <div>
        <h3 className="text-sm font-semibold text-[#f4f4f5]">{title}</h3>
        <p className="mt-0.5 text-xs text-[#a1a1aa]">{subtitle}</p>
      </div>

      <div className="my-5 flex items-center justify-center gap-6">
        <div className="relative size-36 shrink-0">
          <svg viewBox="0 0 132 132" className="size-full -rotate-90" aria-label={title}>
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="18"
            />
            {total > 0
              ? segments.map((seg) =>
                  seg.value > 0 ? (
                    <circle
                      key={seg.label}
                      cx="66"
                      cy="66"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={hovered === seg.label ? 21 : 18}
                      strokeDasharray={`${seg.dash} ${circumference}`}
                      strokeDashoffset={seg.offset}
                      onMouseEnter={() => setHovered(seg.label)}
                      onMouseLeave={() => setHovered(null)}
                      className="cursor-pointer transition-all duration-150"
                    />
                  ) : null,
                )
              : null}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-xl font-bold text-[#f4f4f5] tabular-nums">
              {activeSlice ? activeSlice.value : total}
            </span>
            <span className="max-w-[78px] truncate font-mono text-[10px] uppercase tracking-[0.08em] text-[#a1a1aa]">
              {activeSlice ? `${activeSlice.pct}%` : centerLabel}
            </span>
          </div>
        </div>
      </div>

      <ul className="space-y-1.5 border-t border-white/10 pt-3">
        {segments.map((seg) => (
          <li
            key={seg.label}
            onMouseEnter={() => setHovered(seg.label)}
            onMouseLeave={() => setHovered(null)}
            className={cn(
              "flex items-center justify-between gap-2 rounded-md px-1.5 py-0.5 text-xs transition-colors",
              hovered === seg.label ? "bg-white/[0.06] text-white" : "text-[#a1a1aa]",
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: seg.color }}
                aria-hidden
              />
              <span className="truncate">{seg.label}</span>
            </span>
            <span className="shrink-0 font-mono text-[#f4f4f5] tabular-nums">
              {seg.value} <span className="text-[#71717a]">({seg.pct}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SevenDayBarChart({ data }: { data: DailyBarPoint[] }) {
  const totals = data.map((d) => d.articles + d.users + d.comments);
  const maxTotal = Math.max(1, ...totals);

  return (
    <div className="rounded-xl border border-white/10 bg-[#121316] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#f4f4f5]">7-day activity</h3>
          <p className="mt-0.5 text-xs text-[#a1a1aa]">
            New accounts, published articles, and comments per day.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#a1a1aa]">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#c8f169]" aria-hidden />
            Articles
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#60a5fa]" aria-hidden />
            Users
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#f59e0b]" aria-hidden />
            Comments
          </span>
        </div>
      </div>

      <div className="mt-6 grid h-40 grid-cols-7 items-end gap-2 sm:gap-3">
        {data.map((day, idx) => {
          const total = totals[idx];
          const heightPct = total === 0 ? 4 : Math.max(12, Math.round((total / maxTotal) * 100));
          const aPct = total > 0 ? (day.articles / total) * 100 : 0;
          const uPct = total > 0 ? (day.users / total) * 100 : 0;
          const cPct = total > 0 ? (day.comments / total) * 100 : 0;

          return (
            <div key={day.label} className="group flex h-full flex-col items-center justify-end gap-2">
              <span className="font-mono text-[10px] text-[#a1a1aa] tabular-nums opacity-80 group-hover:text-white">
                {total}
              </span>
              <div
                className="flex w-full max-w-[38px] flex-col-reverse overflow-hidden rounded-t-md bg-white/[0.06] transition-opacity group-hover:opacity-90"
                style={{ height: `${heightPct}%` }}
                title={`${day.label}: ${day.articles} articles, ${day.users} users, ${day.comments} comments`}
              >
                {day.articles > 0 ? (
                  <div style={{ height: `${aPct}%`, backgroundColor: "#c8f169" }} />
                ) : null}
                {day.users > 0 ? (
                  <div style={{ height: `${uPct}%`, backgroundColor: "#60a5fa" }} />
                ) : null}
                {day.comments > 0 ? (
                  <div style={{ height: `${cPct}%`, backgroundColor: "#f59e0b" }} />
                ) : null}
              </div>
              <span className="font-mono text-[10px] text-[#71717a]">{day.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminCharts({
  catalogSlices,
  moderationSlices,
  userSlices,
  weeklyActivity,
}: {
  catalogSlices: PieSlice[];
  moderationSlices: PieSlice[];
  userSlices: PieSlice[];
  weeklyActivity: DailyBarPoint[];
}) {
  return (
    <section aria-label="Analytics charts" className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[#f4f4f5]">Analytics &amp; breakdown</h2>
        <span className="font-mono text-[11px] text-[#71717a]">Live D1 data</span>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <DonutChartCard
          title="Catalog mix"
          subtitle="Published articles & study resources"
          slices={catalogSlices}
          centerLabel="Total items"
        />
        <DonutChartCard
          title="Moderation health"
          subtitle="Live vs queued vs hidden items"
          slices={moderationSlices}
          centerLabel="Reviewed"
        />
        <DonutChartCard
          title="User tiers"
          subtitle="Verification & account standing"
          slices={userSlices}
          centerLabel="Accounts"
        />
      </div>

      <SevenDayBarChart data={weeklyActivity} />
    </section>
  );
}
