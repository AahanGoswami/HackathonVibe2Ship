import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Search, Camera, TrendingUp, Sparkles, LocateFixed } from "lucide-react";
import { useApp } from "../context/app-context";
import type { GeoPoint, IssueCategory, IssueStatus } from "../types";
import { CATEGORY_LIST } from "../lib/constants";
import { cn, distanceKm } from "../lib/format";
import { getCurrentPosition } from "../services/location";
import { IssueCard } from "../components/IssueCard";
import { CivicPulse } from "../components/CivicPulse";
import { CivicQuests } from "../components/CivicQuests";
import { Spinner } from "../components/ui";

const STATUS_FILTERS: Array<{ key: IssueStatus | "all"; label: string }> = [
  { key: "all", label: "All" },
  { key: "reported", label: "Reported" },
  { key: "verified", label: "Verified" },
  { key: "in_progress", label: "In Progress" },
  { key: "resolved", label: "Resolved" },
];

export function FeedPage() {
  const { issues } = useApp();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<IssueCategory | "all">("all");
  const [status, setStatus] = useState<IssueStatus | "all">("all");
  const [nearMe, setNearMe] = useState(false);
  const [myLocation, setMyLocation] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);

  const openCount = issues.filter((i) => i.status !== "resolved").length;
  const resolvedCount = issues.filter((i) => i.status === "resolved").length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = issues.filter((i) => {
      if (category !== "all" && i.category !== category) return false;
      if (status !== "all" && i.status !== status) return false;
      if (q && !`${i.title} ${i.description} ${i.ward} ${i.address}`.toLowerCase().includes(q))
        return false;
      return true;
    });
    if (nearMe && myLocation) {
      return list
        .map((i) => ({ issue: i, dist: distanceKm(myLocation, i.location) }))
        .sort((a, b) => a.dist - b.dist);
    }
    return list.map((i) => ({ issue: i, dist: undefined as number | undefined }));
  }, [issues, query, category, status, nearMe, myLocation]);

  async function toggleNearMe() {
    if (nearMe) {
      setNearMe(false);
      return;
    }
    setLocating(true);
    try {
      const pos = myLocation ?? (await getCurrentPosition());
      setMyLocation(pos);
      setNearMe(true);
    } finally {
      setLocating(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Hero */}
      <div className="aurora gradient-pan relative overflow-hidden rounded-3xl p-5 text-white shadow-[0_20px_45px_-20px_rgba(5,150,105,0.7)]">
        <span className="animate-float absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/15 blur-xl" />
        <span
          className="animate-float absolute -bottom-10 left-10 h-24 w-24 rounded-full bg-cyan-200/20 blur-xl"
          style={{ animationDelay: "1.5s" }}
        />
        <div className="relative z-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">
            <Sparkles className="h-3 w-3" /> Powered by Gemini
          </span>
          <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight">
            Spot it. Snap it. Solved.
          </h1>
          <p className="mt-1 text-sm text-emerald-50/90">
            Your neighbourhood has{" "}
            <span className="font-bold">{openCount} open</span> ·{" "}
            <span className="font-bold">{resolvedCount} resolved</span>.
          </p>
          <Link
            to="/report"
            className="mt-3.5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-700 shadow-lg transition active:scale-95"
          >
            <Camera className="h-4 w-4" /> Report an issue
          </Link>
        </div>
        <TrendingUp className="absolute -right-3 -top-3 h-28 w-28 text-white/10" />
      </div>

      {/* Civic Pulse — live community health score */}
      <CivicPulse />

      {/* Daily civic quests */}
      <CivicQuests />

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search issues, wards, streets…"
          className="w-full rounded-2xl border border-white/60 bg-white/80 py-2.5 pl-9 pr-3 text-sm shadow-sm outline-none ring-emerald-500/30 backdrop-blur placeholder:text-slate-400 focus:ring-2"
        />
      </div>

      {/* Category chips */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        <Chip active={category === "all"} onClick={() => setCategory("all")}>
          All
        </Chip>
        {CATEGORY_LIST.map((c) => (
          <Chip
            key={c.key}
            active={category === c.key}
            onClick={() => setCategory(category === c.key ? "all" : c.key)}
          >
            {c.label}
          </Chip>
        ))}
      </div>

      {/* Status segmented */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s.key}
            onClick={() => setStatus(s.key)}
            className={cn(
              "whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition",
              status === s.key
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-500 ring-1 ring-slate-200",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Near me / proximity sort */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => void toggleNearMe()}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95",
            nearMe
              ? "bg-emerald-600 text-white shadow-sm"
              : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300",
          )}
        >
          {locating ? <Spinner className="h-3.5 w-3.5" /> : <LocateFixed className="h-3.5 w-3.5" />}
          {nearMe ? "Sorted by distance" : "Near me"}
        </button>
        <span className="text-xs text-slate-400">
          {visible.length} {visible.length === 1 ? "issue" : "issues"}
        </span>
      </div>

      {/* List */}
      <div className="space-y-2.5">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No issues match your filters.
          </div>
        ) : (
          visible.map(({ issue, dist }) => (
            <div key={issue.id} className="animate-fade-in-up">
              <IssueCard issue={issue} distanceKm={dist} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
        active
          ? "bg-emerald-600 text-white shadow-sm"
          : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300",
      )}
    >
      {children}
    </button>
  );
}
