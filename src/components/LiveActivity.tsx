import { useEffect, useState, type ComponentType } from "react";
import type { LucideProps } from "lucide-react";
import {
  FilePlus2,
  Users,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  MessageSquare,
} from "lucide-react";
import type { ActivityEvent, ActivityKind } from "../types";
import { CATEGORIES } from "../lib/constants";
import { cn, timeAgo } from "../lib/format";

const KIND_META: Record<
  ActivityKind,
  { icon: ComponentType<LucideProps>; color: string; bg: string; verb: string }
> = {
  report: { icon: FilePlus2, color: "text-emerald-600", bg: "bg-emerald-100", verb: "reported" },
  confirm: { icon: Users, color: "text-amber-600", bg: "bg-amber-100", verb: "confirmed" },
  verify: { icon: ShieldCheck, color: "text-blue-600", bg: "bg-blue-100", verb: "verified" },
  status: { icon: ArrowRight, color: "text-indigo-600", bg: "bg-indigo-100", verb: "advanced" },
  resolve: { icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-100", verb: "resolved" },
  comment: { icon: MessageSquare, color: "text-slate-600", bg: "bg-slate-100", verb: "commented on" },
};

/** Real-time community activity stream. Re-ticks so relative times stay fresh. */
export function LiveActivity({
  events,
  limit = 8,
}: {
  events: ActivityEvent[];
  limit?: number;
}) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 15000);
    return () => clearInterval(t);
  }, []);

  const list = events.slice(0, limit);
  if (list.length === 0) {
    return <p className="text-xs text-slate-400">No recent activity yet.</p>;
  }

  return (
    <ul className="space-y-3">
      {list.map((e) => {
        const m = KIND_META[e.kind];
        const Icon = m.icon;
        return (
          <li key={e.id} className="flex items-start gap-3">
            <span
              className={cn(
                "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                m.bg,
              )}
            >
              <Icon className={cn("h-3.5 w-3.5", m.color)} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs leading-snug text-slate-600">
                <span className="font-semibold text-slate-800">{e.userName}</span> {m.verb}{" "}
                <span className="font-medium text-slate-800">{e.issueTitle}</span>
              </p>
              <p className="text-[11px] text-slate-400">
                {CATEGORIES[e.category]?.label ?? e.category} · {e.ward} · {timeAgo(e.at)}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
