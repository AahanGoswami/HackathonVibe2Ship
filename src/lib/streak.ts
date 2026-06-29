/**
 * Daily civic-engagement streak, persisted in localStorage. Encourages people
 * to keep an eye on their neighbourhood every day. Pure helpers — no React.
 */

const KEY = "civiclens.streak.v1";

export interface StreakState {
  /** consecutive days active, including today */
  count: number;
  /** best streak ever reached */
  best: number;
  /** YYYY-MM-DD of the last active day */
  lastDay: string;
}

function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function read(): StreakState | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as StreakState) : null;
  } catch {
    return null;
  }
}

/**
 * Record a visit for "today" and return the updated streak. Calling multiple
 * times the same day is idempotent. A gap of more than one day resets to 1.
 */
export function recordVisit(): StreakState {
  const today = dayKey();
  const prev = read();

  let state: StreakState;
  if (!prev) {
    state = { count: 1, best: 1, lastDay: today };
  } else if (prev.lastDay === today) {
    state = prev;
  } else {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    const continued = prev.lastDay === dayKey(y);
    const count = continued ? prev.count + 1 : 1;
    state = { count, best: Math.max(prev.best, count), lastDay: today };
  }

  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full / unavailable — streak is best-effort */
  }
  return state;
}
