import { useMemo, useState } from "react";
import { Navigation, Flame } from "lucide-react";
import type { Issue, GeoPoint } from "../types";
import { CATEGORIES, CITY_CENTER, STATUSES } from "../lib/constants";
import { WARD_CENTERS } from "../services/location";
import { cn, severityLabel } from "../lib/format";

/**
 * A bespoke, animated "Civic Map" rendered entirely in SVG + CSS — no Google
 * Maps key required. Projects each issue's lat/lng onto a stylised city canvas
 * with a severity heatmap, glowing category pins, ward labels and a live "you"
 * marker. This is the signature, always-on mapping experience.
 */

const BOUNDS = { minLat: 12.892, maxLat: 12.992, minLng: 77.572, maxLng: 77.762 };

function project(lat: number, lng: number) {
  const x = ((lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng)) * 100;
  const y = (1 - (lat - BOUNDS.minLat) / (BOUNDS.maxLat - BOUNDS.minLat)) * 100;
  return { x: Math.max(3, Math.min(97, x)), y: Math.max(5, Math.min(95, y)) };
}

export function CivicMap({
  issues,
  onSelect,
  height = 420,
  colorBy = "category",
  heatmap = true,
  compact = false,
  userPosition = null,
}: {
  issues: Issue[];
  onSelect?: (issue: Issue) => void;
  height?: number;
  colorBy?: "category" | "status";
  heatmap?: boolean;
  compact?: boolean;
  userPosition?: GeoPoint | null;
}) {
  const [hover, setHover] = useState<string | null>(null);

  const points = useMemo(
    () => issues.map((i) => ({ issue: i, ...project(i.location.lat, i.location.lng) })),
    [issues],
  );
  const liveGps = Boolean(userPosition);
  const me = project(
    (userPosition ?? CITY_CENTER).lat,
    (userPosition ?? CITY_CENTER).lng,
  );
  const wards = useMemo(
    () => Object.entries(WARD_CENTERS).map(([name, c]) => ({ name, ...project(c.lat, c.lng) })),
    [],
  );

  const colorOf = (i: Issue) => {
    const meta = colorBy === "status" ? STATUSES[i.status] : CATEGORIES[i.category];
    return meta?.hex ?? "#64748b";
  };

  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-white/60 shadow-[0_18px_50px_-24px_rgba(2,44,34,0.5)]"
      style={{
        height,
        backgroundImage:
          "radial-gradient(120% 90% at 0% 0%, #ecfeff 0%, transparent 45%), radial-gradient(120% 90% at 100% 100%, #ecfdf5 0%, transparent 50%), linear-gradient(135deg, #f0fdfa, #eff6ff)",
      }}
    >
      {/* Decorative city canvas */}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="civic-river" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0.4" />
          </linearGradient>
        </defs>
        <circle cx="22" cy="28" r="20" fill="#bbf7d0" opacity="0.35" />
        <circle cx="80" cy="70" r="24" fill="#bae6fd" opacity="0.3" />
        <path
          d="M-5 70 Q 25 55 45 68 T 105 60"
          fill="none"
          stroke="url(#civic-river)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <g stroke="#0f172a" strokeOpacity="0.06" strokeWidth="0.5">
          {Array.from({ length: 7 }).map((_, i) => (
            <line key={`h${i}`} x1="0" y1={(i + 1) * 12.5} x2="100" y2={(i + 1) * 12.5} />
          ))}
          {Array.from({ length: 7 }).map((_, i) => (
            <line key={`v${i}`} x1={(i + 1) * 12.5} y1="0" x2={(i + 1) * 12.5} y2="100" />
          ))}
        </g>
        <g stroke="#0f172a" strokeOpacity="0.1" strokeWidth="0.9" strokeLinecap="round">
          <line x1="6" y1="92" x2="92" y2="14" />
          <line x1="10" y1="18" x2="86" y2="92" />
        </g>
      </svg>

      {/* Severity heatmap blooms */}
      {heatmap &&
        points.map((p) => {
          const size = 70 + (p.issue.severity / 100) * 120;
          return (
            <span
              key={`heat-${p.issue.id}`}
              className="pointer-events-none absolute rounded-full blur-xl animate-heat"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: size,
                height: size,
                transform: "translate(-50%, -50%)",
                background: `radial-gradient(circle, ${colorOf(p.issue)}66 0%, transparent 70%)`,
                mixBlendMode: "multiply",
              }}
            />
          );
        })}

      {/* Ward labels */}
      {!compact &&
        wards.map((w) => (
          <span
            key={w.name}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 select-none rounded-full bg-white/55 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-slate-500 backdrop-blur-sm"
            style={{ left: `${w.x}%`, top: `${w.y}%` }}
          >
            {w.name}
          </span>
        ))}

      {/* Live location — tracks the device's real GPS position */}
      <span
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${me.x}%`, top: `${me.y}%`, zIndex: 28 }}
      >
        {liveGps && (
          <span className="absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-sky-400/30" />
        )}
        <span
          className={cn(
            "relative block h-3.5 w-3.5 rounded-full border-2 border-white shadow-[0_0_0_4px_rgba(14,165,233,0.3)]",
            liveGps ? "bg-sky-500" : "bg-slate-400",
          )}
        />
      </span>

      {/* Issue pins */}
      {points.map((p, idx) => {
        const hex = colorOf(p.issue);
        const critical = p.issue.severity >= 80;
        const isHover = hover === p.issue.id;
        return (
          <button
            key={p.issue.id}
            onMouseEnter={() => setHover(p.issue.id)}
            onMouseLeave={() => setHover((h) => (h === p.issue.id ? null : h))}
            onClick={() => onSelect?.(p.issue)}
            className="group absolute -translate-x-1/2 -translate-y-1/2 animate-pop"
            style={{ left: `${p.x}%`, top: `${p.y}%`, zIndex: isHover ? 30 : 10, animationDelay: `${idx * 40}ms` }}
            aria-label={p.issue.title}
          >
            <span
              className={cn(
                "relative flex h-5 w-5 items-center justify-center rounded-full border-2 border-white shadow-md transition-transform duration-200 group-hover:scale-125",
                critical && "animate-pulse-ring",
              )}
              style={{ background: hex }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-white/90" />
            </span>
            {isHover && (
              <span className="animate-pop absolute bottom-7 left-1/2 w-44 -translate-x-1/2 rounded-xl bg-slate-900/92 p-2 text-left text-white shadow-xl">
                <span className="block truncate text-[11px] font-bold">{p.issue.title}</span>
                <span className="mt-0.5 block text-[10px] text-slate-300">
                  {CATEGORIES[p.issue.category]?.label ?? p.issue.category} · {p.issue.ward}
                </span>
                <span className="mt-0.5 block text-[10px] font-semibold" style={{ color: hex }}>
                  {severityLabel(p.issue.severity).label} severity
                </span>
              </span>
            )}
          </button>
        );
      })}

      {/* Corner chips */}
      {!compact && (
        <>
          <span className="glass pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-slate-600">
            <Navigation className="h-3 w-3 text-emerald-600" /> Bengaluru · {issues.length} live
          </span>
          {heatmap && (
            <span className="glass pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-rose-500">
              <Flame className="h-3 w-3" /> Heatmap
            </span>
          )}
          {liveGps && (
            <span className="glass pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-sky-600">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-500" />
              </span>
              GPS live
            </span>
          )}
        </>
      )}
    </div>
  );
}
