import type { Comment, Issue, IssueCategory, IssueStatus, StatusEvent, User } from "../types";
import { CATEGORIES } from "../lib/constants";

const DAY = 86400000;
const now = Date.now();

function history(status: IssueStatus, createdAt: number): StatusEvent[] {
  const order: IssueStatus[] = ["reported", "verified", "in_progress", "resolved"];
  const idx = order.indexOf(status);
  const notes: Record<IssueStatus, string> = {
    reported: "Citizen filed the report via CivicLens",
    verified: "Confirmed by neighbouring residents",
    in_progress: "Acknowledged by the department; work assigned",
    resolved: "Marked resolved and confirmed by the community",
  };
  const out: StatusEvent[] = [];
  for (let i = 0; i <= idx; i++) {
    out.push({ status: order[i], at: createdAt + i * Math.round(DAY * 1.5), note: notes[order[i]] });
  }
  return out;
}

export const CURRENT_USER_ID = "u_you";

export const seedUsers: User[] = [
  { id: "u_you", name: "You", avatarColor: "#059669", points: 145, badges: ["first_report", "verifier"], reportsCount: 6, verificationsCount: 11, ward: "Koramangala" },
  { id: "u_arjun", name: "Arjun Mehta", avatarColor: "#2563eb", points: 320, badges: ["first_report", "pothole_patrol", "ward_guardian", "verifier"], reportsCount: 14, verificationsCount: 28, ward: "Koramangala" },
  { id: "u_priya", name: "Priya Nair", avatarColor: "#db2777", points: 268, badges: ["first_report", "verifier", "streak_7"], reportsCount: 11, verificationsCount: 22, ward: "Indiranagar" },
  { id: "u_rahul", name: "Rahul Verma", avatarColor: "#7c3aed", points: 190, badges: ["first_report", "pothole_patrol"], reportsCount: 9, verificationsCount: 14, ward: "HSR Layout" },
  { id: "u_sara", name: "Sara Khan", avatarColor: "#ea580c", points: 156, badges: ["first_report", "verifier"], reportsCount: 7, verificationsCount: 13, ward: "Jayanagar" },
  { id: "u_dev", name: "Dev Patel", avatarColor: "#0891b2", points: 98, badges: ["first_report"], reportsCount: 4, verificationsCount: 6, ward: "BTM Layout" },
  { id: "u_meera", name: "Meera Iyer", avatarColor: "#16a34a", points: 84, badges: ["first_report"], reportsCount: 3, verificationsCount: 5, ward: "Whitefield" },
];

let seq = 0;
interface Seed {
  cat: IssueCategory;
  title: string;
  desc: string;
  sub: string;
  sev: number;
  risk: number;
  status: IssueStatus;
  lat: number;
  lng: number;
  address: string;
  ward: string;
  by: string;
  byName: string;
  up: number;
  conf: number;
  daysAgo: number;
  eta: number;
  tags: string[];
  action: string;
  comments?: Comment[];
}

function mk(o: Seed): Issue {
  const createdAt = now - o.daysAgo * DAY;
  return {
    id: `iss_${++seq}`,
    title: o.title,
    description: o.desc,
    category: o.cat,
    subcategory: o.sub,
    severity: o.sev,
    safetyRisk: o.risk,
    status: o.status,
    department: CATEGORIES[o.cat].department,
    recommendedAction: o.action,
    estimatedResolutionDays: o.eta,
    tags: o.tags,
    location: { lat: o.lat, lng: o.lng },
    address: o.address,
    ward: o.ward,
    reporterId: o.by,
    reporterName: o.byName,
    upvotes: o.up,
    confirmations: o.conf,
    duplicateOf: null,
    comments: o.comments ?? [],
    statusHistory: history(o.status, createdAt),
    createdAt,
    updatedAt: createdAt + DAY,
  };
}

export const seedIssues: Issue[] = [
  mk({ cat: "pothole", title: "Deep pothole near 80ft Road junction", desc: "A wide, deep pothole has formed at the junction, worsened by recent rain. Two-wheelers are swerving dangerously to avoid it.", sub: "Deep pothole", sev: 82, risk: 74, status: "in_progress", lat: 12.9352, lng: 77.6245, address: "80ft Road, near 6th Block", ward: "Koramangala", by: "u_arjun", byName: "Arjun Mehta", up: 47, conf: 23, daysAgo: 5, eta: 4, tags: ["road", "pothole", "rain"], action: "Fill and re-surface the patch; add temporary warning markers.", comments: [{ id: "c1", userId: "u_priya", userName: "Priya Nair", text: "Almost fell here yesterday. Please fix soon!", createdAt: now - 4 * DAY }] }),
  mk({ cat: "streetlight", title: "Streetlight out for a week on 5th Cross", desc: "The entire stretch of 5th Cross has been dark after sunset for over a week, making it unsafe for women and senior citizens.", sub: "Non-functional streetlight", sev: 61, risk: 58, status: "verified", lat: 12.9379, lng: 77.6271, address: "5th Cross, 6th Block", ward: "Koramangala", by: "u_you", byName: "You", up: 31, conf: 18, daysAgo: 3, eta: 3, tags: ["lighting", "safety", "night"], action: "Replace the faulty luminaires and check the feeder line." }),
  mk({ cat: "garbage", title: "Garbage overflowing near Indiranagar market", desc: "The public bin near the market entrance is overflowing onto the footpath, attracting stray dogs and creating a foul smell.", sub: "Overflowing bin", sev: 57, risk: 33, status: "reported", lat: 12.9719, lng: 77.6412, address: "100ft Road, near CMH Road", ward: "Indiranagar", by: "u_priya", byName: "Priya Nair", up: 22, conf: 14, daysAgo: 1, eta: 2, tags: ["garbage", "hygiene", "market"], action: "Immediate clearance and increased pickup frequency at this point." }),
  mk({ cat: "water", title: "Water pipeline leak flooding the road", desc: "A burst pipeline is continuously leaking clean water onto the road, wasting hundreds of litres daily and eroding the road edge.", sub: "Pipeline burst", sev: 76, risk: 49, status: "in_progress", lat: 12.9250, lng: 77.5938, address: "11th Main, 4th Block", ward: "Jayanagar", by: "u_sara", byName: "Sara Khan", up: 38, conf: 19, daysAgo: 4, eta: 3, tags: ["water", "leak", "wastage"], action: "Shut the valve, replace the ruptured section, and restore the road." }),
  mk({ cat: "sewage", title: "Sewage overflow on HSR 27th Main", desc: "Manhole overflow has spread sewage across the pedestrian crossing. It is a serious health hazard, especially for schoolchildren.", sub: "Manhole overflow", sev: 88, risk: 81, status: "verified", lat: 12.9116, lng: 77.6389, address: "27th Main, Sector 2", ward: "HSR Layout", by: "u_rahul", byName: "Rahul Verma", up: 54, conf: 31, daysAgo: 2, eta: 2, tags: ["sewage", "health", "school"], action: "Vacuum-clear the blockage and disinfect the affected stretch." }),
  mk({ cat: "traffic", title: "Faded zebra crossing near school gate", desc: "The pedestrian crossing outside the school has completely faded, and vehicles no longer slow down during school hours.", sub: "Faded road marking", sev: 52, risk: 60, status: "reported", lat: 12.9166, lng: 77.6101, address: "16th Main, near Govt School", ward: "BTM Layout", by: "u_dev", byName: "Dev Patel", up: 17, conf: 9, daysAgo: 2, eta: 5, tags: ["traffic", "school", "pedestrian"], action: "Repaint zebra crossing and add a speed-calming sign." }),
  mk({ cat: "pothole", title: "Cluster of potholes on Whitefield Main Rd", desc: "A stretch of about 200 metres has multiple potholes causing traffic to crawl and frequent two-wheeler skids.", sub: "Multiple potholes", sev: 70, risk: 63, status: "reported", lat: 12.9698, lng: 77.7500, address: "Whitefield Main Road", ward: "Whitefield", by: "u_meera", byName: "Meera Iyer", up: 29, conf: 16, daysAgo: 3, eta: 6, tags: ["road", "pothole", "corridor"], action: "Bundle the corridor into a single re-surfacing work order." }),
  mk({ cat: "garbage", title: "Construction debris dumped on footpath", desc: "Someone has dumped construction debris blocking the entire footpath, forcing pedestrians onto the busy road.", sub: "Debris dumping", sev: 48, risk: 40, status: "resolved", lat: 12.9340, lng: 77.6210, address: "1st Main, 7th Block", ward: "Koramangala", by: "u_arjun", byName: "Arjun Mehta", up: 26, conf: 12, daysAgo: 9, eta: 2, tags: ["debris", "footpath"], action: "Remove debris and issue a dumping warning notice." }),
  mk({ cat: "streetlight", title: "Flickering light causing distraction", desc: "A streetlight flickers all night near the residential gate, disturbing residents and confusing drivers.", sub: "Flickering luminaire", sev: 35, risk: 28, status: "resolved", lat: 12.9722, lng: 77.6395, address: "12th Main, HAL 2nd Stage", ward: "Indiranagar", by: "u_priya", byName: "Priya Nair", up: 14, conf: 7, daysAgo: 12, eta: 3, tags: ["lighting", "residential"], action: "Replace the failing driver unit." }),
  mk({ cat: "water", title: "Stagnant water breeding mosquitoes", desc: "Rainwater has collected in a roadside pit for two weeks and is now a mosquito breeding spot, raising dengue concerns.", sub: "Stagnant water", sev: 64, risk: 55, status: "verified", lat: 12.9132, lng: 77.6402, address: "Sector 1, near park", ward: "HSR Layout", by: "u_rahul", byName: "Rahul Verma", up: 33, conf: 21, daysAgo: 3, eta: 4, tags: ["water", "dengue", "health"], action: "Drain the pit, fill the depression, and fog the area." }),
  mk({ cat: "stray_animals", title: "Aggressive stray dog pack near park", desc: "A pack of stray dogs has been aggressive towards morning walkers and children near the park entrance.", sub: "Stray dog pack", sev: 50, risk: 52, status: "reported", lat: 12.9258, lng: 77.5951, address: "4th Block Park entrance", ward: "Jayanagar", by: "u_sara", byName: "Sara Khan", up: 19, conf: 13, daysAgo: 1, eta: 5, tags: ["animals", "park", "safety"], action: "Animal control to assess, vaccinate, and sterilise the pack." }),
  mk({ cat: "traffic", title: "Missing manhole cover on busy lane", desc: "An open manhole without a cover sits in the middle of a busy lane — an extremely dangerous trap at night.", sub: "Open manhole", sev: 91, risk: 95, status: "in_progress", lat: 12.9170, lng: 77.6115, address: "29th Main, near bus stop", ward: "BTM Layout", by: "u_dev", byName: "Dev Patel", up: 61, conf: 34, daysAgo: 2, eta: 1, tags: ["manhole", "danger", "night"], action: "Install a cover immediately and barricade until fixed." }),
];
