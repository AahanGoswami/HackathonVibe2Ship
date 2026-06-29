import type { IssueStatus } from "../types";
import { STATUSES } from "../lib/constants";
import { cn } from "../lib/format";

export function StatusBadge({
  status,
  className,
}: {
  status: IssueStatus;
  className?: string;
}) {
  const meta = STATUSES[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1",
        meta.bg,
        meta.color,
        meta.ring,
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.hex }} />
      {meta.label}
    </span>
  );
}
