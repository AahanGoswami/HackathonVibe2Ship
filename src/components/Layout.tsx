import { NavLink, useLocation } from "react-router-dom";
import { useState, type ReactNode } from "react";
import {
  Home,
  Map as MapIcon,
  Plus,
  BarChart3,
  Trophy,
  ScanEye,
  Sparkles,
  Download,
  WifiOff,
  Search,
  Flame,
} from "lucide-react";
import { useApp } from "../context/app-context";
import { civicLevel } from "../lib/levels";
import { usePwaInstall, useOnlineStatus } from "../lib/pwa";
import { openCommandPalette } from "../lib/bus";
import { recordVisit } from "../lib/streak";
import { cn } from "../lib/format";
import { Avatar } from "./ui";
import { AssistantChat } from "./AssistantChat";
import { AuthButton } from "./AuthButton";
import { CommandPalette } from "./CommandPalette";
import { Toaster } from "./Toaster";

const NAV = [
  { to: "/", label: "Feed", icon: Home, end: true },
  { to: "/map", label: "Map", icon: MapIcon, end: false },
  { to: "/dashboard", label: "Insights", icon: BarChart3, end: false },
  { to: "/leaderboard", label: "Ranks", icon: Trophy, end: false },
];

export function Layout({ children }: { children: ReactNode }) {
  const { currentUser, geminiEnabled, ready } = useApp();
  const location = useLocation();
  const onReport = location.pathname === "/report";
  const level = civicLevel(currentUser.points);
  const { canInstall, promptInstall } = usePwaInstall();
  const online = useOnlineStatus();
  const [streak] = useState(() => recordVisit());

  return (
    <div className="relative mx-auto flex min-h-full max-w-md flex-col bg-slate-50/80 shadow-2xl shadow-emerald-950/10 ring-1 ring-black/5 sm:my-4 sm:min-h-[calc(100vh-2rem)] sm:overflow-hidden sm:rounded-[2rem]">
      {/* Header */}
      <header className="glass sticky top-0 z-20 flex items-center justify-between border-b border-white/60 px-4 py-3">
        <NavLink to="/" className="flex items-center gap-2">
          <span className="ring-glow aurora gradient-pan flex h-9 w-9 items-center justify-center rounded-xl text-white">
            <ScanEye className="h-5 w-5" />
          </span>
          <span className="text-lg font-extrabold tracking-tight text-slate-900">
            Civic<span className="gradient-text">Lens</span>
          </span>
        </NavLink>
        <div className="flex items-center gap-2">
          <button
            onClick={openCommandPalette}
            aria-label="Search (Ctrl+K)"
            title="Search · Ctrl+K"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-slate-500 ring-1 ring-slate-200 transition hover:text-emerald-600 active:scale-95"
          >
            <Search className="h-4 w-4" />
          </button>
          {streak.count >= 2 && (
            <span
              title={`Active ${streak.count} days in a row · best ${streak.best}`}
              className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-1 text-[11px] font-bold text-orange-700"
            >
              <Flame className="h-3.5 w-3.5" /> {streak.count}
            </span>
          )}
          {canInstall && (
            <button
              onClick={() => void promptInstall()}
              className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white transition active:scale-95"
              aria-label="Install CivicLens app"
            >
              <Download className="h-3 w-3" /> Install
            </button>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-[11px] font-bold text-emerald-700">
            <Sparkles className="h-3 w-3" /> Lvl {level.level}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-700">
            <Trophy className="h-3.5 w-3.5" /> {currentUser.points}
          </span>
          <AuthButton />
          <Avatar name={currentUser.name} color={currentUser.avatarColor} size={32} />
        </div>
      </header>

      {!online && (
        <div className="flex items-center gap-2 bg-slate-800 px-4 py-2 text-xs font-medium text-white">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>You're offline — showing saved data. New reports will sync when you reconnect.</span>
        </div>
      )}

      {ready && !geminiEnabled && (
        <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 text-xs text-amber-800">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>
            Demo AI (mock responses). Add <code className="font-mono">GEMINI_API_KEY</code> to go live.
          </span>
        </div>
      )}

      {/* Content */}
      <main className="flex-1 overflow-y-auto px-4 pb-28 pt-4">{children}</main>

      {/* Bottom nav */}
      <nav className="glass sticky bottom-0 z-20 border-t border-white/60">
        <div className="relative mx-auto grid max-w-md grid-cols-5 items-center px-2 py-1.5">
          {NAV.slice(0, 2).map((n) => (
            <NavItem key={n.to} {...n} />
          ))}

          <div className="flex justify-center">
            <NavLink
              to="/report"
              className={cn(
                "ring-glow aurora gradient-pan flex h-14 w-14 -translate-y-4 items-center justify-center rounded-full text-white transition active:scale-95",
                onReport && "animate-pulse-ring",
              )}
              aria-label="Report an issue"
            >
              <Plus className="h-7 w-7" />
            </NavLink>
          </div>

          {NAV.slice(2).map((n) => (
            <NavItem key={n.to} {...n} />
          ))}
        </div>
      </nav>

      {/* Floating AI assistant — available on every screen */}
      <AssistantChat />

      {/* Global overlays */}
      <CommandPalette />
      <Toaster />
    </div>
  );
}

function NavItem({
  to,
  label,
  icon: Icon,
  end,
}: {
  to: string;
  label: string;
  icon: typeof Home;
  end: boolean;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium transition",
          isActive ? "text-emerald-600" : "text-slate-400 hover:text-slate-600",
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={cn(
              "flex h-7 w-9 items-center justify-center rounded-full transition",
              isActive && "bg-emerald-100/80 ring-1 ring-emerald-200",
            )}
          >
            <Icon className="h-5 w-5" />
          </span>
          {label}
        </>
      )}
    </NavLink>
  );
}
