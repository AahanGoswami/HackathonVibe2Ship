import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Activity, TrendingUp, CheckCircle2, Clock } from "lucide-react";
import { useApp } from "../context/app-context";
import { CITY_NAME } from "../lib/constants";
import { cn } from "../lib/format";
import type { Issue } from "../types";

const DAY_MS = 86_400_000;

/** Resolutions in the last 7 days — kept module-level so the time read stays out of render. */
function recentResolvedCount(resolved: Issue[]): number {
  const weekAgo = Date.now() - 7 * DAY_MS;
  return resolved.filter((i) => i.updatedAt >= weekAgo).length;
}

function band(score: number) {
  if (score >= 75) return { label: "Thriving", text: "text-emerald-600", ring: "#10b981" };
  if (score >= 50) return { label: "Healthy", text: "text-cyan-600", ring: "#0891b2" };
  if (score >= 30) return { label: "Strained", text: "text-amber-600", ring: "#f59e0b" };
  return { label: "Critical", text: "text-rose-600", ring: "#f43f5e" };
}

/**
 * "Civic Pulse" — a single composite community-health score (0–100) derived
 * live from resolution rate, the severity of open issues, and recent momentum.
 * Rendered as an animated SVG ring gauge with a three-metric breakdown.
 */
export function CivicPulse() {
  const { issues } = useApp();

  const { score, resolutionRate, openCount, avgDays } = useMemo(() => {
    const total = issues.length || 1;
    const resolved = issues.filter((i) => i.status === "resolved");
    const open = issues.filter((i) => i.status !== "resolved");

    const resolutionRate = Math.round((resolved.length / total) * 100);
    const avgOpenSeverity = open.length
      ? open.reduce((s, i) => s + i.severity, 0) / open.length
      : 0;

    const recentResolved = recentResolvedCount(resolved);
    const momentum = Math.min(1, recentResolved / Math.max(1, total * 0.15));

    const score = Math.max(
      0,
      Math.min(100, Math.round(0.4 * resolutionRate + 0.3 * (100 - avgOpenSeverity) + 0.3 * momentum * 100)),
    );

    const durations = resolved
      .map((i) => {
        const start = i.statusHistory.find((s) => s.status === "reported");
        const end = i.statusHistory.find((s) => s.status === "resolved");
        return start && end ? (end.at - start.at) / DAY_MS : null;
      })
      .filter((d): d is number => d != null && d >= 0);
    const avgDays = durations.length
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
      : null;

    return { score, resolutionRate, openCount: open.length, avgDays };
  }, [issues]);

  const [shown, setShown] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const dur = 1100;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(score * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [score]);

  const b = band(score);
  const r = 42;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - shown / 100);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/70 bg-white/90 p-4 shadow-sm backdrop-blur">
      <span className="animate-float absolute -right-8 -top-10 h-28 w-28 rounded-full bg-emerald-200/30 blur-2xl" />
      <div className="relative flex items-center gap-4">
        <div className="relative h-[112px] w-[112px] shrink-0">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle cx="50" cy="50" r={r} fill="none" stroke="#eef2f6" strokeWidth="9" />
            <circle
              cx="50"
              cy="50"
              r={r}
              fill="none"
              stroke={b.ring}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-extrabold tabular-nums text-slate-900">{shown}</span>
            <span className={cn("text-[11px] font-bold", b.text)}>{b.label}</span>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Activity className="h-4 w-4 text-emerald-600" /> Civic Pulse
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
            Live community health across {CITY_NAME}.
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <Metric
              icon={<CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
              value={`${resolutionRate}%`}
              label="resolved"
            />
            <Metric
              icon={<TrendingUp className="h-3.5 w-3.5 text-amber-600" />}
              value={openCount}
              label="open"
            />
            <Metric
              icon={<Clock className="h-3.5 w-3.5 text-cyan-600" />}
              value={avgDays != null ? `${avgDays}d` : "—"}
              label="avg fix"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function Metric({ icon, value, label }: { icon: ReactNode; value: ReactNode; label: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-2 py-1.5 text-center">
      <div className="flex items-center justify-center">{icon}</div>
      <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">{value}</div>
      <div className="text-[9px] uppercase tracking-wide text-slate-400">{label}</div>
    </div>
  );
}
