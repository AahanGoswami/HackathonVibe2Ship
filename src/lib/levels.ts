/**
 * Civic levels — gamification progression derived purely from points.
 * Citizens climb tiers as they report, verify and help resolve issues.
 */

export interface CivicLevel {
  level: number;
  title: string;
  /** points at the start of the current tier */
  floor: number;
  /** points required to reach the next tier (null at max tier) */
  ceiling: number | null;
  /** points earned within the current tier */
  intoLevel: number;
  /** 0..1 progress toward the next tier */
  progress: number;
  /** points remaining to the next tier */
  toNext: number;
}

const TIERS: Array<{ title: string; min: number }> = [
  { title: "Newcomer", min: 0 },
  { title: "Civic Scout", min: 50 },
  { title: "Ward Warrior", min: 150 },
  { title: "Community Hero", min: 300 },
  { title: "Civic Legend", min: 600 },
  { title: "Civic Icon", min: 1000 },
];

export function civicLevel(points: number): CivicLevel {
  let idx = 0;
  for (let i = 0; i < TIERS.length; i++) {
    if (points >= TIERS[i].min) idx = i;
  }
  const floor = TIERS[idx].min;
  const next = TIERS[idx + 1] ?? null;
  const ceiling = next ? next.min : null;
  const span = ceiling !== null ? ceiling - floor : 1;
  const intoLevel = points - floor;
  const progress = ceiling !== null ? Math.min(1, intoLevel / span) : 1;
  const toNext = ceiling !== null ? Math.max(0, ceiling - points) : 0;
  return { level: idx + 1, title: TIERS[idx].title, floor, ceiling, intoLevel, progress, toNext };
}
