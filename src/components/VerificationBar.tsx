import { ShieldCheck, Users } from "lucide-react";
import type { Issue } from "../types";
import { cn } from "../lib/format";

const NEEDED = 3;

/**
 * Community verification progress — confirmations toward the 3 needed to
 * auto-verify a report. `compact` renders just the slim bar for cards.
 */
export function VerificationBar({
  issue,
  compact = false,
}: {
  issue: Issue;
  compact?: boolean;
}) {
  const verified = issue.status !== "reported" || issue.confirmations >= NEEDED;
  const pct = verified ? 100 : Math.min(100, (issue.confirmations / NEEDED) * 100);
  const remaining = Math.max(0, NEEDED - issue.confirmations);

  if (compact) {
    return (
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn("h-full rounded-full", verified ? "bg-blue-500" : "bg-amber-400")}
          style={{ width: `${Math.max(8, pct)}%` }}
        />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
          {verified ? (
            <ShieldCheck className="h-4 w-4 text-blue-600" />
          ) : (
            <Users className="h-4 w-4 text-amber-500" />
          )}
          Community verification
        </h2>
        <span className={cn("text-xs font-semibold", verified ? "text-blue-600" : "text-amber-600")}>
          {verified ? "Verified" : `${issue.confirmations}/${NEEDED} to verify`}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            verified ? "bg-blue-500" : "bg-amber-400",
          )}
          style={{ width: `${Math.max(8, pct)}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {verified
          ? "Confirmed by the community and routed to the responsible department."
          : `${remaining} more confirmation${remaining === 1 ? "" : "s"} will auto-verify this report.`}
      </p>
    </div>
  );
}
