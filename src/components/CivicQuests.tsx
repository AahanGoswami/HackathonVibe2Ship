import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Target, Camera, ShieldCheck, MessageSquare, Check, Sparkles, type LucideIcon } from "lucide-react";
import { useApp } from "../context/app-context";
import { computeQuests } from "../lib/quests";
import { cn } from "../lib/format";

const ICONS: Record<string, LucideIcon> = {
  report: Camera,
  verify: ShieldCheck,
  comment: MessageSquare,
};

const GO: Record<string, string> = {
  report: "/report",
  verify: "/",
  comment: "/",
};

/** Daily quests card — gamified goals that refresh every day. */
export function CivicQuests() {
  const navigate = useNavigate();
  const { activity, currentUser } = useApp();
  const quests = useMemo(
    () => computeQuests(activity, currentUser.name),
    [activity, currentUser.name],
  );

  const done = quests.filter((q) => q.done >= q.target).length;
  const allDone = done === quests.length;
  const bonus = quests.reduce((s, q) => s + q.reward, 0);

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/70 bg-white/90 p-4 shadow-sm backdrop-blur">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <Target className="h-4 w-4 text-emerald-600" /> Daily quests
        </div>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[11px] font-bold",
            allDone ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500",
          )}
        >
          {done}/{quests.length} done
        </span>
      </div>

      <div className="mt-3 space-y-2.5">
        {quests.map((q) => {
          const Icon = ICONS[q.key] ?? Target;
          const complete = q.done >= q.target;
          const pct = Math.min(100, Math.round((q.done / q.target) * 100));
          return (
            <button
              key={q.key}
              onClick={() => navigate(GO[q.key] ?? "/")}
              className="flex w-full items-center gap-3 text-left"
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition",
                  complete ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500",
                )}
              >
                {complete ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "truncate text-sm font-semibold",
                      complete ? "text-slate-400 line-through" : "text-slate-700",
                    )}
                  >
                    {q.label}
                  </span>
                  <span className="shrink-0 text-[11px] font-bold text-emerald-600">+{q.reward}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      complete ? "bg-emerald-500" : "aurora",
                    )}
                    style={{ width: `${Math.max(6, pct)}%` }}
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {allDone && (
        <div className="animate-fade-in-up mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 py-2 text-xs font-bold text-emerald-700">
          <Sparkles className="h-3.5 w-3.5" /> All quests cleared today · +{bonus} earned
        </div>
      )}
    </div>
  );
}
