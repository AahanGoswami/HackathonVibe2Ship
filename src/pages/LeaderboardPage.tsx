import { useMemo } from "react";
import { Flag, ShieldCheck, Crown, Flame, Construction, Trophy, Medal, Award, Zap } from "lucide-react";
import type { ComponentType } from "react";
import type { LucideProps } from "lucide-react";
import { useApp } from "../context/app-context";
import { BADGES } from "../lib/constants";
import { civicLevel } from "../lib/levels";
import { cn } from "../lib/format";
import { Avatar, Card } from "../components/ui";

const BADGE_ICONS: Record<string, ComponentType<LucideProps>> = {
  Flag,
  ShieldCheck,
  Crown,
  Flame,
  Construction,
};

export function LeaderboardPage() {
  const { users, currentUser } = useApp();

  const ranked = useMemo(
    () => users.slice().sort((a, b) => b.points - a.points),
    [users],
  );
  const myRank = ranked.findIndex((u) => u.id === currentUser.id) + 1;
  const level = civicLevel(currentUser.points);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="gradient-text text-xl font-extrabold">Community heroes</h1>
        <p className="text-sm text-slate-500">Earn points for reporting, verifying & resolving</p>
      </div>

      {/* Your card */}
      <Card className="bg-gradient-to-br from-emerald-600 to-teal-700 p-4 text-white">
        <div className="flex items-center gap-3">
          <Avatar name={currentUser.name} color="#ffffff33" size={48} />
          <div className="flex-1">
            <p className="text-sm font-bold">{currentUser.name}</p>
            <p className="text-xs text-emerald-50/80">
              {currentUser.ward} · Rank #{myRank || "—"}
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-extrabold">{currentUser.points}</p>
            <p className="text-[11px] text-emerald-50/80">points</p>
          </div>
        </div>
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold">
              <Zap className="h-3.5 w-3.5" /> Level {level.level} · {level.title}
            </span>
            <span className="text-emerald-50/80">
              {level.ceiling !== null ? `${level.toNext} pts to next` : "Max level"}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/25">
            <div
              className="h-full rounded-full bg-white transition-all duration-500"
              style={{ width: `${Math.max(4, Math.round(level.progress * 100))}%` }}
            />
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <MiniStat label="Reports" value={currentUser.reportsCount} />
          <MiniStat label="Verified" value={currentUser.verificationsCount} />
          <MiniStat label="Badges" value={currentUser.badges.length} />
        </div>
      </Card>

      {/* Badges */}
      <Card className="p-4">
        <h2 className="mb-3 text-sm font-bold text-slate-800">Your badges</h2>
        <div className="flex flex-wrap gap-2">
          {Object.values(BADGES).map((b) => {
            const earned = currentUser.badges.includes(b.key);
            const Icon = BADGE_ICONS[b.icon] ?? Award;
            return (
              <div
                key={b.key}
                className={cn(
                  "flex items-center gap-2 rounded-xl px-3 py-2 text-xs ring-1",
                  earned
                    ? "bg-amber-50 text-amber-800 ring-amber-200"
                    : "bg-slate-50 text-slate-400 ring-slate-200",
                )}
                title={b.description}
              >
                <Icon className={cn("h-4 w-4", earned ? "text-amber-500" : "text-slate-300")} />
                <span className="font-semibold">{b.label}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Leaderboard */}
      <Card className="divide-y divide-slate-100">
        {ranked.map((u, i) => {
          const isMe = u.id === currentUser.id;
          return (
            <div
              key={u.id}
              className={cn("flex items-center gap-3 p-3", isMe && "bg-emerald-50/60")}
            >
              <span className="w-6 text-center">
                {i === 0 ? (
                  <Trophy className="mx-auto h-5 w-5 text-amber-400" />
                ) : i === 1 ? (
                  <Medal className="mx-auto h-5 w-5 text-slate-400" />
                ) : i === 2 ? (
                  <Award className="mx-auto h-5 w-5 text-orange-400" />
                ) : (
                  <span className="text-sm font-bold text-slate-400">{i + 1}</span>
                )}
              </span>
              <Avatar name={u.name} color={u.avatarColor} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">
                  {u.name} {isMe && <span className="text-emerald-600">· you</span>}
                </p>
                <p className="text-xs text-slate-500">
                  {u.ward} · {u.reportsCount} reports
                </p>
              </div>
              <div className="flex -space-x-1">
                {u.badges.slice(0, 3).map((bk) => {
                  const b = BADGES[bk];
                  if (!b) return null;
                  const Icon = BADGE_ICONS[b.icon] ?? Award;
                  return (
                    <span
                      key={bk}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 ring-2 ring-white"
                    >
                      <Icon className="h-3 w-3 text-amber-500" />
                    </span>
                  );
                })}
              </div>
              <span className="w-12 text-right text-sm font-extrabold text-slate-900">
                {u.points}
              </span>
            </div>
          );
        })}
      </Card>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex-1 rounded-xl bg-white/15 px-3 py-2 text-center">
      <p className="text-lg font-extrabold">{value}</p>
      <p className="text-[10px] text-emerald-50/80">{label}</p>
    </div>
  );
}
