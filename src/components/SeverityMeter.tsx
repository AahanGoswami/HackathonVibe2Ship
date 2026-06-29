import { cn } from "../lib/format";
import { severityLabel } from "../lib/format";

function barColor(v: number): string {
  if (v >= 80) return "bg-red-500";
  if (v >= 60) return "bg-orange-500";
  if (v >= 40) return "bg-amber-400";
  return "bg-emerald-500";
}

export function SeverityMeter({
  value,
  label,
  className,
}: {
  value: number;
  label?: string;
  className?: string;
}) {
  const sev = severityLabel(value);
  return (
    <div className={cn("w-full", className)}>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-500">{label ?? "Severity"}</span>
        <span className={cn("font-semibold", sev.color)}>
          {sev.label} · {value}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={cn("h-full rounded-full transition-all", barColor(value))}
          style={{ width: `${Math.max(4, value)}%` }}
        />
      </div>
    </div>
  );
}
