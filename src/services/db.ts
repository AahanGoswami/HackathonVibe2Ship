import type { ActivityEvent, GeoPoint, Issue, IssueCategory, User } from "../types";
import { distanceKm } from "../lib/format";
import { CURRENT_USER_ID, seedIssues, seedUsers } from "../data/seed";

/**
 * Local persistence layer (localStorage) so the app is fully runnable for the
 * demo with zero backend setup. The function surface is intentionally simple so
 * it can be swapped for Firestore in Google AI Studio:
 *   getIssues()  -> onSnapshot(collection(db,"issues"))
 *   addIssue()   -> addDoc(...)
 *   updateIssue()-> updateDoc(...)
 */

const ISSUES_KEY = "civiclens.issues.v2";
const USERS_KEY = "civiclens.users.v2";
const ACTIVITY_KEY = "civiclens.activity.v1";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota errors in demo */
  }
}

export function ensureSeed(): void {
  if (!localStorage.getItem(ISSUES_KEY)) write(ISSUES_KEY, seedIssues);
  if (!localStorage.getItem(USERS_KEY)) write(USERS_KEY, seedUsers);
}

export function resetDemo(): void {
  write(ISSUES_KEY, seedIssues);
  write(USERS_KEY, seedUsers);
  localStorage.removeItem(ACTIVITY_KEY);
}

export function getIssues(): Issue[] {
  return read<Issue[]>(ISSUES_KEY, seedIssues)
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function saveIssues(issues: Issue[]): void {
  write(ISSUES_KEY, issues);
}

export function getUsers(): User[] {
  return read<User[]>(USERS_KEY, seedUsers);
}

export function saveUsers(users: User[]): void {
  write(USERS_KEY, users);
}

export function getActivity(): ActivityEvent[] {
  return read<ActivityEvent[]>(ACTIVITY_KEY, []);
}

export function pushActivity(event: ActivityEvent): ActivityEvent[] {
  const next = [event, ...getActivity()].slice(0, 60);
  write(ACTIVITY_KEY, next);
  return next;
}

/** Seed the activity stream from existing issues' status history on first run. */
export function ensureActivitySeed(): ActivityEvent[] {
  const existing = getActivity();
  if (existing.length) return existing;
  const events: ActivityEvent[] = [];
  for (const i of getIssues()) {
    for (const ev of i.statusHistory) {
      events.push({
        id: `${i.id}_${ev.status}`,
        kind:
          ev.status === "reported"
            ? "report"
            : ev.status === "resolved"
              ? "resolve"
              : ev.status === "verified"
                ? "verify"
                : "status",
        issueId: i.id,
        issueTitle: i.title,
        category: i.category,
        ward: i.ward,
        userName: ev.status === "reported" ? i.reporterName : "Community",
        status: ev.status,
        at: ev.at,
      });
    }
  }
  events.sort((a, b) => b.at - a.at);
  const capped = events.slice(0, 60);
  write(ACTIVITY_KEY, capped);
  return capped;
}

export const currentUserId = CURRENT_USER_ID;

/**
 * Duplicate detection — the core of community consensus. A new report within
 * ~90 m of an existing OPEN issue of the same category is treated as the same
 * problem (the AI/visual layer would refine this further in production).
 */
export function findNearbyDuplicate(
  issues: Issue[],
  point: GeoPoint,
  category: IssueCategory,
  withinKm = 0.09,
): Issue | undefined {
  return issues.find(
    (i) =>
      i.status !== "resolved" &&
      i.category === category &&
      !i.duplicateOf &&
      distanceKm(i.location, point) <= withinKm,
  );
}
