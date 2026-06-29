import type { ActivityEvent } from "../types";

export interface Quest {
  key: string;
  label: string;
  target: number;
  done: number;
  reward: number;
}

/** Midnight of the local day — module-level so the time read stays out of render. */
function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Daily civic quests, derived from the user's own activity since midnight.
 * They reset every day, nudging citizens to stay engaged with their ward.
 */
export function computeQuests(activity: ActivityEvent[], userName: string): Quest[] {
  const since = startOfToday();
  const mine = activity.filter((a) => a.userName === userName && a.at >= since);
  const count = (kind: string) => mine.filter((a) => a.kind === kind).length;
  return [
    { key: "report", label: "Report a new issue", target: 1, done: count("report"), reward: 10 },
    { key: "verify", label: "Confirm 3 sightings", target: 3, done: count("confirm"), reward: 15 },
    { key: "comment", label: "Join a discussion", target: 1, done: count("comment"), reward: 2 },
  ];
}
