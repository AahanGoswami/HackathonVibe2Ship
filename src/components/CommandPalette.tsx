import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Home,
  Plus,
  Map as MapIcon,
  BarChart3,
  Trophy,
  CornerDownLeft,
  ArrowUp,
  ArrowDown,
  Command as CommandIcon,
  type LucideIcon,
} from "lucide-react";
import { useApp } from "../context/app-context";
import { CATEGORIES, STATUSES } from "../lib/constants";
import { COMMAND_EVENT } from "../lib/bus";
import { cn } from "../lib/format";

interface CommandItem {
  id: string;
  label: string;
  hint?: string;
  icon?: LucideIcon;
  color?: string;
  run: () => void;
}

/**
 * Spotlight-style command palette (⌘K / Ctrl+K). Jump between pages, fire the
 * report flow, or fuzzy-search every issue — fully keyboard driven, and also
 * openable via the header search button for touch users.
 */
export function CommandPalette() {
  const navigate = useNavigate();
  const { issues } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const openPalette = () => {
      setQuery("");
      setActive(0);
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => {
          if (!o) {
            setQuery("");
            setActive(0);
          }
          return !o;
        });
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(COMMAND_EVENT, openPalette);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(COMMAND_EVENT, openPalette);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open]);

  const results = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const nav: CommandItem[] = [
      { id: "nav-feed", label: "Go to Feed", hint: "Home", icon: Home, run: () => navigate("/") },
      { id: "nav-report", label: "Report a new issue", hint: "Camera", icon: Plus, run: () => navigate("/report") },
      { id: "nav-map", label: "Open live Map", hint: "Map", icon: MapIcon, run: () => navigate("/map") },
      { id: "nav-dash", label: "Open Insights", hint: "Dashboard", icon: BarChart3, run: () => navigate("/dashboard") },
      { id: "nav-leader", label: "Open Leaderboard", hint: "Ranks", icon: Trophy, run: () => navigate("/leaderboard") },
    ];
    const navMatches = q ? nav.filter((n) => n.label.toLowerCase().includes(q)) : nav;
    const pool = q
      ? issues.filter((i) =>
          `${i.title} ${i.ward} ${i.address} ${CATEGORIES[i.category].label}`.toLowerCase().includes(q),
        )
      : issues;
    const issueMatches: CommandItem[] = pool.slice(0, 6).map((i) => ({
      id: `iss-${i.id}`,
      label: i.title,
      hint: `${STATUSES[i.status].label} · ${i.ward}`,
      color: CATEGORIES[i.category].hex,
      run: () => navigate(`/issue/${i.id}`),
    }));
    return [...navMatches, ...issueMatches];
  }, [query, issues, navigate]);

  if (!open) return null;

  const safeActive = results.length ? Math.min(active, results.length - 1) : 0;
  const choose = (item: CommandItem | undefined) => {
    if (!item) return;
    item.run();
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center p-4 pt-[12vh]">
      <button
        aria-label="Close command palette"
        onClick={() => setOpen(false)}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
      />
      <div className="animate-pop relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-white/60 bg-white shadow-2xl">
        <div className="flex items-center gap-2 border-b border-slate-100 px-3.5">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(results.length - 1, a + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                choose(results[safeActive]);
              }
            }}
            placeholder="Search issues or jump to…"
            className="w-full bg-transparent py-3.5 text-sm outline-none placeholder:text-slate-400"
          />
          <kbd className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto p-1.5">
          {results.length === 0 ? (
            <div className="px-3 py-7 text-center text-sm text-slate-400">No matches found.</div>
          ) : (
            results.map((r, idx) => {
              const Icon = r.icon;
              return (
                <button
                  key={r.id}
                  onMouseEnter={() => setActive(idx)}
                  onClick={() => choose(r)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition",
                    idx === safeActive ? "bg-emerald-50 text-emerald-900" : "text-slate-700 hover:bg-slate-50",
                  )}
                >
                  {Icon ? (
                    <Icon className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ background: r.color }}
                    />
                  )}
                  <span className="flex-1 truncate font-medium">{r.label}</span>
                  {r.hint && <span className="shrink-0 text-[11px] text-slate-400">{r.hint}</span>}
                  {idx === safeActive && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-emerald-500" />}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-3.5 py-2 text-[10px] font-medium text-slate-400">
          <span className="flex items-center gap-1">
            <CommandIcon className="h-3 w-3" />K to toggle
          </span>
          <span className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <ArrowUp className="h-3 w-3" />
              <ArrowDown className="h-3 w-3" /> navigate
            </span>
            <span className="flex items-center gap-1">
              <CornerDownLeft className="h-3 w-3" /> open
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
