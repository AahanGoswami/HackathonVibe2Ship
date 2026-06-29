import type { IssueCategory, IssueStatus } from "../types";

/** Default map center — Bengaluru. Change to your city for the demo. */
export const CITY_CENTER = { lat: 12.9716, lng: 77.5946 };
export const CITY_NAME = "Bengaluru";

export interface CategoryMeta {
  key: IssueCategory;
  label: string;
  /** lucide-react icon name, resolved in CategoryIcon.tsx */
  icon: string;
  /** tailwind text color class */
  color: string;
  /** tailwind bg color class (soft) */
  bg: string;
  /** hex used for map markers */
  hex: string;
  department: string;
}

export const CATEGORIES: Record<IssueCategory, CategoryMeta> = {
  pothole: {
    key: "pothole",
    label: "Pothole",
    icon: "Construction",
    color: "text-amber-700",
    bg: "bg-amber-100",
    hex: "#d97706",
    department: "Public Works Department (Roads)",
  },
  water: {
    key: "water",
    label: "Water Leakage",
    icon: "Droplets",
    color: "text-blue-700",
    bg: "bg-blue-100",
    hex: "#2563eb",
    department: "Water Supply & Sewerage Board",
  },
  streetlight: {
    key: "streetlight",
    label: "Streetlight",
    icon: "Lightbulb",
    color: "text-yellow-700",
    bg: "bg-yellow-100",
    hex: "#ca8a04",
    department: "Electrical / Street Lighting Department",
  },
  garbage: {
    key: "garbage",
    label: "Garbage / Waste",
    icon: "Trash2",
    color: "text-green-700",
    bg: "bg-green-100",
    hex: "#16a34a",
    department: "Solid Waste Management",
  },
  sewage: {
    key: "sewage",
    label: "Sewage / Drainage",
    icon: "Waves",
    color: "text-cyan-700",
    bg: "bg-cyan-100",
    hex: "#0891b2",
    department: "Water Supply & Sewerage Board",
  },
  traffic: {
    key: "traffic",
    label: "Traffic / Signage",
    icon: "TrafficCone",
    color: "text-orange-700",
    bg: "bg-orange-100",
    hex: "#ea580c",
    department: "Traffic Police / Public Works",
  },
  stray_animals: {
    key: "stray_animals",
    label: "Stray Animals",
    icon: "PawPrint",
    color: "text-rose-700",
    bg: "bg-rose-100",
    hex: "#e11d48",
    department: "Animal Control / Veterinary Services",
  },
  other: {
    key: "other",
    label: "Other",
    icon: "CircleHelp",
    color: "text-slate-700",
    bg: "bg-slate-100",
    hex: "#475569",
    department: "Municipal Grievance Cell",
  },
};

export const CATEGORY_LIST = Object.values(CATEGORIES);

export interface StatusMeta {
  key: IssueStatus;
  label: string;
  color: string;
  bg: string;
  ring: string;
  hex: string;
}

export const STATUSES: Record<IssueStatus, StatusMeta> = {
  reported: {
    key: "reported",
    label: "Reported",
    color: "text-slate-700",
    bg: "bg-slate-100",
    ring: "ring-slate-200",
    hex: "#64748b",
  },
  verified: {
    key: "verified",
    label: "Verified",
    color: "text-blue-700",
    bg: "bg-blue-100",
    ring: "ring-blue-200",
    hex: "#2563eb",
  },
  in_progress: {
    key: "in_progress",
    label: "In Progress",
    color: "text-amber-700",
    bg: "bg-amber-100",
    ring: "ring-amber-200",
    hex: "#d97706",
  },
  resolved: {
    key: "resolved",
    label: "Resolved",
    color: "text-emerald-700",
    bg: "bg-emerald-100",
    ring: "ring-emerald-200",
    hex: "#059669",
  },
};

export const STATUS_ORDER: IssueStatus[] = [
  "reported",
  "verified",
  "in_progress",
  "resolved",
];

export const WARDS = [
  "Koramangala",
  "Indiranagar",
  "Jayanagar",
  "HSR Layout",
  "BTM Layout",
  "Whitefield",
];

export const POINTS = {
  REPORT: 10,
  VERIFY: 5,
  CONFIRM_RESOLVED: 15,
  COMMENT: 2,
};

export interface BadgeMeta {
  key: string;
  label: string;
  icon: string;
  description: string;
}

export const BADGES: Record<string, BadgeMeta> = {
  first_report: {
    key: "first_report",
    label: "First Responder",
    icon: "Flag",
    description: "Filed your first community report",
  },
  pothole_patrol: {
    key: "pothole_patrol",
    label: "Pothole Patrol",
    icon: "Construction",
    description: "Reported 5+ road issues",
  },
  verifier: {
    key: "verifier",
    label: "Community Verifier",
    icon: "ShieldCheck",
    description: "Verified 10+ neighbourhood issues",
  },
  ward_guardian: {
    key: "ward_guardian",
    label: "Ward Guardian",
    icon: "Crown",
    description: "Top contributor in your ward",
  },
  streak_7: {
    key: "streak_7",
    label: "Civic Streak",
    icon: "Flame",
    description: "Active 7 days in a row",
  },
};

/** How fast an issue should be addressed based on severity, for SLA display. */
export function slaForSeverity(severity: number): string {
  if (severity >= 80) return "24 hours";
  if (severity >= 60) return "3 days";
  if (severity >= 40) return "1 week";
  return "2 weeks";
}
