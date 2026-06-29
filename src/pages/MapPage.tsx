import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Layers, Flame } from "lucide-react";
import { useApp } from "../context/app-context";
import type { IssueCategory } from "../types";
import { CATEGORY_LIST, STATUSES } from "../lib/constants";
import { cn } from "../lib/format";
import { useGeoWatch } from "../lib/geo";
import { MapView } from "../components/MapView";

export function MapPage() {
  const { issues } = useApp();
  const navigate = useNavigate();
  const live = useGeoWatch();
  const myPoint = live.position?.point ?? null;
  const [category, setCategory] = useState<IssueCategory | "all">("all");
  const [colorBy, setColorBy] = useState<"category" | "status">("category");
  const [heatmap, setHeatmap] = useState(true);

  const filtered = useMemo(
    () => (category === "all" ? issues : issues.filter((i) => i.category === category)),
    [issues, category],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="gradient-text text-xl font-extrabold">Civic map</h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500">
            <span>{filtered.length} issues · live heatmap</span>
            {live.status === "live" && live.position && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-sky-500" />
                </span>
                Tracking · ±{Math.round(live.position.accuracy)}m
              </span>
            )}
            {live.status === "locating" && (
              <span className="text-[11px] font-semibold text-slate-400">Locating…</span>
            )}
            {live.status === "denied" && (
              <span className="text-[11px] font-semibold text-amber-500">Location off</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setHeatmap((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ring-1 transition",
              heatmap
                ? "bg-rose-50 text-rose-600 ring-rose-200"
                : "bg-white text-slate-500 ring-slate-200",
            )}
          >
            <Flame className="h-3.5 w-3.5" /> Heat
          </button>
          <button
            onClick={() => setColorBy(colorBy === "category" ? "status" : "category")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-600 ring-1 ring-slate-200"
          >
            <Layers className="h-3.5 w-3.5" />
            {colorBy === "category" ? "Category" : "Status"}
          </button>
        </div>
      </div>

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

      <MapView
        issues={filtered}
        colorBy={colorBy}
        heatmap={heatmap}
        height={440}
        userPosition={myPoint}
        onSelect={(i) => navigate(`/issue/${i.id}`)}
      />

      {/* Legend */}
      <div className="glass flex flex-wrap gap-3 rounded-2xl border border-white/60 p-3 text-xs shadow-sm">
        {colorBy === "status"
          ? Object.values(STATUSES).map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.hex }} />
                {s.label}
              </span>
            ))
          : CATEGORY_LIST.map((c) => (
              <span key={c.key} className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.hex }} />
                {c.label}
              </span>
            ))}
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
        active ? "bg-emerald-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200",
      )}
    >
      {children}
    </button>
  );
}
