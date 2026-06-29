import { Link } from "react-router-dom";
import { ThumbsUp, Users, MapPin, Play } from "lucide-react";
import type { Issue } from "../types";
import { CATEGORIES } from "../lib/constants";
import { cn, timeAgo, distanceLabel } from "../lib/format";
import { CategoryTile } from "./CategoryIcon";
import { StatusBadge } from "./StatusBadge";
import { VerificationBar } from "./VerificationBar";
import { severityLabel } from "../lib/format";

export function IssueCard({
  issue,
  distanceKm,
}: {
  issue: Issue;
  distanceKm?: number;
}) {
  const meta = CATEGORIES[issue.category] ?? CATEGORIES.other;
  const sev = severityLabel(issue.severity);
  return (
    <Link
      to={`/issue/${issue.id}`}
      className="card-lift block rounded-2xl border border-white/70 bg-white/90 p-3.5 shadow-sm backdrop-blur"
    >
      <div className="flex gap-3">
        {issue.photoUrl ? (
          <div className="relative h-16 w-16 shrink-0">
            <img
              src={issue.photoUrl}
              alt=""
              className="h-16 w-16 rounded-xl object-cover"
            />
            {issue.mediaType === "video" && (
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white">
                  <Play className="h-3.5 w-3.5" />
                </span>
              </span>
            )}
          </div>
        ) : (
          <CategoryTile category={issue.category} size="lg" />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-sm font-semibold text-slate-900">
              {issue.title}
            </h3>
            <StatusBadge status={issue.status} />
          </div>

          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <span className={cn("font-medium", meta.color)}>{meta.label}</span>
            <span>·</span>
            <MapPin className="h-3 w-3" />
            <span className="truncate">{issue.ward}</span>
            {distanceKm !== undefined && (
              <>
                <span>·</span>
                <span>{distanceLabel(distanceKm)}</span>
              </>
            )}
          </div>

          <div className="mt-2 flex items-center justify-between">
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <ThumbsUp className="h-3.5 w-3.5" /> {issue.upvotes}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> {issue.confirmations}
              </span>
              <span>{timeAgo(issue.createdAt)}</span>
            </div>
            <span className={cn("text-xs font-semibold", sev.color)}>
              {sev.label}
            </span>
          </div>
          {issue.status === "reported" && <VerificationBar issue={issue} compact />}
        </div>
      </div>
    </Link>
  );
}
