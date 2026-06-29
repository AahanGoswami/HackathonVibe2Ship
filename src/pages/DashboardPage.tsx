import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import {
  Activity,
  CheckCircle2,
  Clock,
  AlertOctagon,
  Sparkles,
  TrendingUp,
  Gauge,
  ShieldCheck,
  Radio,
} from "lucide-react";
import { useApp } from "../context/app-context";
import type { PredictiveInsight } from "../types";
import { CATEGORIES, STATUSES } from "../lib/constants";
import { cn } from "../lib/format";
import { Card, Spinner, Stat } from "../components/ui";
import { LiveActivity } from "../components/LiveActivity";
import { predictInsights } from "../services/gemini";

const DAY = 86400000;

export function DashboardPage() {
  const { issues, activity } = useApp();
  const [insights, setInsights] = useState<PredictiveInsight[]>([]);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [insightsMock, setInsightsMock] = useState(false);

  const stats = useMemo(() => {
    const total = issues.length;
    const resolved = issues.filter((i) => i.status === "resolved");
    const open = total - resolved.length;
    const verified = issues.filter((i) => i.status !== "reported").length;
    const resolutionRate = total ? Math.round((resolved.length / total) * 100) : 0;
    const resolutionDays = resolved
      .map((i) => {
        const ev = i.statusHistory.find((s) => s.status === "resolved");
        return ev ? (ev.at - i.createdAt) / DAY : null;
      })
      .filter((n): n is number => n !== null);
    const avg =
      resolutionDays.length > 0
        ? resolutionDays.reduce((a, b) => a + b, 0) / resolutionDays.length
        : 0;
    return { total, open, resolved: resolved.length, avg, verified, resolutionRate };
  }, [issues]);

  const byCategory = useMemo(
    () =>
      Object.values(CATEGORIES)
        .map((c) => ({
          name: c.label.split(" ")[0],
          value: issues.filter((i) => i.category === c.key).length,
          hex: c.hex,
        }))
        .filter((d) => d.value > 0),
    [issues],
  );

  const byStatus = useMemo(
    () =>
      Object.values(STATUSES)
        .map((s) => ({
          name: s.label,
          value: issues.filter((i) => i.status === s.key).length,
          hex: s.hex,
        }))
        .filter((d) => d.value > 0),
    [issues],
  );

  const trend = useMemo(() => {
    const days: { day: string; count: number }[] = [];
    for (let d = 6; d >= 0; d--) {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const t = start.getTime() - d * DAY;
      const count = issues.filter((i) => i.createdAt >= t && i.createdAt < t + DAY).length;
      days.push({
        day: new Date(t).toLocaleDateString(undefined, { weekday: "short" }),
        count,
      });
    }
    return days;
  }, [issues]);

  const wardScores = useMemo(() => {
    const wards = Array.from(new Set(issues.map((i) => i.ward)));
    return wards
      .map((ward) => {
        const list = issues.filter((i) => i.ward === ward);
        const resolved = list.filter((i) => i.status === "resolved").length;
        const openList = list.filter((i) => i.status !== "resolved");
        const avgOpenSev =
          openList.length > 0
            ? openList.reduce((a, b) => a + b.severity, 0) / openList.length
            : 0;
        const resolvedRate = list.length ? resolved / list.length : 0;
        const score = Math.round((resolvedRate * 0.6 + (1 - avgOpenSev / 100) * 0.4) * 100);
        return { ward, score, total: list.length, resolved };
      })
      .sort((a, b) => b.score - a.score);
  }, [issues]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoadingInsights(true);
      const summary = issues.map((i) => ({
        ward: i.ward,
        category: i.category,
        status: i.status,
        severity: i.severity,
        ageDays: Math.round((Date.now() - i.createdAt) / DAY),
      }));
      try {
        const r = await predictInsights(summary);
        if (cancelled) return;
        setInsights(r.insights || []);
        setInsightsMock(Boolean(r.mock));
      } catch {
        /* keep any prior insights on failure */
      } finally {
        if (!cancelled) setLoadingInsights(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [issues]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="gradient-text text-xl font-extrabold">Impact dashboard</h1>
        <p className="text-sm text-slate-500">Live community health & AI forecasts</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Total reports" value={stats.total} icon={<Activity className="h-4 w-4 text-slate-300" />} />
        <Stat
          label="Resolved"
          value={stats.resolved}
          accent="text-emerald-600"
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-300" />}
        />
        <Stat
          label="Open"
          value={stats.open}
          accent="text-amber-600"
          icon={<AlertOctagon className="h-4 w-4 text-amber-300" />}
        />
        <Stat
          label="Avg. fix time"
          value={`${stats.avg.toFixed(1)}d`}
          icon={<Clock className="h-4 w-4 text-slate-300" />}
        />
        <Stat
          label="Resolution rate"
          value={`${stats.resolutionRate}%`}
          accent="text-emerald-600"
          icon={<Gauge className="h-4 w-4 text-emerald-300" />}
        />
        <Stat
          label="Community verified"
          value={stats.verified}
          accent="text-blue-600"
          icon={<ShieldCheck className="h-4 w-4 text-blue-300" />}
        />
      </div>

      {/* Predictive insights */}
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
            <Sparkles className="h-4 w-4 text-emerald-600" /> Predictive insights
          </h2>
          {insightsMock && <span className="text-[10px] text-amber-600">demo (mock)</span>}
        </div>
        {loadingInsights ? (
          <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
            <Spinner className="h-4 w-4 text-emerald-600" /> Gemini is forecasting hotspots…
          </div>
        ) : (
          <div className="space-y-2.5">
            {insights.map((ins, idx) => (
              <div key={idx} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    {ins.ward} · {CATEGORIES[ins.category]?.label ?? ins.category}
                  </span>
                  <RiskBadge level={ins.riskLevel} />
                </div>
                <p className="text-sm font-semibold text-slate-800">{ins.headline}</p>
                <p className="mt-0.5 text-xs text-slate-500">{ins.rationale}</p>
                <p className="mt-1.5 flex items-start gap-1 text-xs font-medium text-emerald-700">
                  <TrendingUp className="mt-0.5 h-3 w-3 shrink-0" /> {ins.recommendation}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Live activity */}
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
            <Radio className="h-4 w-4 text-emerald-600" /> Live activity
          </h2>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Live
          </span>
        </div>
        <LiveActivity events={activity} />
      </Card>

      {/* Trend */}
      <Card className="p-4">
        <h2 className="mb-3 text-sm font-bold text-slate-800">Reports this week</h2>
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={trend} margin={{ left: -20, right: 8, top: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip />
            <Line type="monotone" dataKey="count" stroke="#059669" strokeWidth={2.5} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      {/* Category + status */}
      <div className="grid grid-cols-1 gap-3">
        <Card className="p-4">
          <h2 className="mb-3 text-sm font-bold text-slate-800">By category</h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={byCategory} margin={{ left: -20, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} interval={0} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip cursor={{ fill: "#f8fafc" }} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                {byCategory.map((d, i) => (
                  <Cell key={i} fill={d.hex} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-4">
          <h2 className="mb-3 text-sm font-bold text-slate-800">By status</h2>
          <div className="flex items-center">
            <ResponsiveContainer width="60%" height={150}>
              <PieChart>
                <Pie data={byStatus} dataKey="value" nameKey="name" innerRadius={36} outerRadius={62} paddingAngle={2}>
                  {byStatus.map((d, i) => (
                    <Cell key={i} fill={d.hex} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 space-y-1.5">
              {byStatus.map((d) => (
                <div key={d.name} className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.hex }} />
                  {d.name} <span className="ml-auto font-semibold">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Ward civic scores */}
      <Card className="p-4">
        <h2 className="mb-1 text-sm font-bold text-slate-800">Ward Civic Score</h2>
        <p className="mb-3 text-xs text-slate-500">Resolution rate weighted by open severity</p>
        <div className="space-y-2.5">
          {wardScores.map((w) => (
            <div key={w.ward}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">{w.ward}</span>
                <span className="font-bold text-slate-900">{w.score}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={cn(
                    "h-full rounded-full",
                    w.score >= 70 ? "bg-emerald-500" : w.score >= 45 ? "bg-amber-400" : "bg-red-400",
                  )}
                  style={{ width: `${Math.max(5, w.score)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function RiskBadge({ level }: { level: "low" | "medium" | "high" }) {
  const map = {
    low: "bg-emerald-100 text-emerald-700",
    medium: "bg-amber-100 text-amber-700",
    high: "bg-red-100 text-red-700",
  };
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", map[level])}>
      {level}
    </span>
  );
}
