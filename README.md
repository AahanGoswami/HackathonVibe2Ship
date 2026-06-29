<<<<<<< HEAD
# HackathonVibe2Ship
=======
<div align="center">

# 🛰️ CivicLens

### Community Hero — Hyperlocal Problem Solver

**From a photo to a fixed street, in one tap — powered by Gemini.**

CivicLens turns any citizen's phone into an AI civic inspector. Snap a photo of a pothole,
overflowing bin, or broken streetlight and Gemini instantly triages it — category, severity,
safety risk, the right municipal department, and a ready-to-send official complaint — then
maps it, de-duplicates it against nearby reports, tracks it to resolution, and forecasts the
next hotspot before it happens.

Built for the **Vibe 2 Ship** hackathon (Coding Ninjas × Google for Developers).

</div>

---

## 🎯 Problem Statement

> **Community Hero – Hyperlocal Problem Solver**

Communities everywhere face everyday infrastructure problems — potholes, water leakages,
damaged streetlights, garbage pile-ups, blocked drains. Reporting them today is slow,
fragmented, and frustrating: citizens don't know which department to call, reports are
duplicated, and nobody sees whether anything actually gets fixed.

**CivicLens** is a platform for citizens to **identify, report, validate, track, and resolve**
community issues through collaboration, data, and intelligent automation — showing exactly how
AI helps communities address local challenges more efficiently.

## 💡 Solution Overview

CivicLens compresses the entire civic-reporting lifecycle into a single, mobile-first flow and
puts **Gemini at the center of it**:

1. **Snap** a photo → Gemini performs **one-tap AI triage** (category, severity 0–100, safety
   risk, department, recommended action, ETA) and auto-drafts a formal complaint.
2. **Locate** automatically via GPS, snapped to the correct municipal ward.
3. **De-duplicate** — nearby same-category reports are merged into one issue with a community
   consensus count, so signal isn't lost in noise.
4. **Verify** through the community ("I see this too") — 3+ confirmations auto-promote a report.
5. **Track** every status change on a transparent timeline through to **Resolved**.
6. **Forecast** — a predictive **Civic Twin** dashboard uses Gemini to surface emerging
   hotspots (e.g. monsoon drainage risk) *before* they become emergencies.
7. **Engage** — points, badges, ward Civic Scores, and a leaderboard turn participation into a
   game the whole neighbourhood plays.

The app runs fully even **without any API keys** (deterministic mock AI + local storage), so
judges can demo it instantly — and lights up with real Gemini, Maps, and Firebase the moment
keys are supplied.

## ✨ Key Features

| # | Feature | What makes it special |
|---|---------|-----------------------|
| 1 | **One-Tap AI Triage ("Snap & Solve")** | A photo or short video becomes structured civic data — category, severity, safety risk, department, ETA, tags, and a formatted complaint — via Gemini structured output. |
| 2 | **Predictive Civic Heatmap ("Civic Twin")** | Gemini forecasts where problems will cluster next, with risk levels and rationale. |
| 3 | **AI Dedup + Community Consensus** | New reports within ~90 m of an open same-category issue are merged, building a verified consensus instead of duplicate noise. |
| 4 | **Auto-drafted Official Complaints** | One click generates a department-ready complaint letter citizens can copy & send. |
| 5 | **Live Map** | Google Maps with category/status colour-coding and a graceful no-key fallback. |
| 6 | **Impact Dashboard** | Reports over time, by category, by status, and per-ward **Civic Score** (resolution rate weighted by open severity). |
| 7 | **Gamification** | Points for reporting/verifying/resolving, **civic levels** (Newcomer → Civic Icon) with a progress bar, unlockable badges, and a city leaderboard. |
| 8 | **Resolution Impact Stories** | When an issue is resolved, Gemini writes a short community impact story. |
| 9 | **Photo & Video Reporting** | Capture a photo or a short video; the clip is stored locally (IndexedDB) and plays back on the issue page, while Gemini triages a keyframe. |
| 10 | **Real-time Activity & Tracking** | A live community activity stream with instant **cross-tab sync** (BroadcastChannel) — report or verify in one tab and every open tab updates immediately. |
| 11 | **Community Verification Meter** | A live progress bar shows confirmations toward the 3 needed to auto-verify a report. |

## 🧰 Technologies Used

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, lucide-react
- **Backend:** Node.js + Express 5 (thin server-side Gemini layer, mirroring AI Studio's pattern)
- **AI:** `@google/genai` SDK · `gemini-2.5-flash` · JSON structured output (response schemas)
- **Data:** Browser localStorage + **IndexedDB** (video/media), with an optional Firebase Firestore layer
- **Real-time:** BroadcastChannel for instant cross-tab sync (no backend required)
- **Maps:** `@vis.gl/react-google-maps`

## 🟦 Google Technologies Utilized

- **Google AI Studio** — primary build & deployment environment (Build Mode → Cloud Run).
- **Gemini API** (`gemini-2.5-flash`) — image triage, complaint drafting, predictive insights,
  and impact stories, all via structured JSON output.
- **Google Maps Platform** — interactive issue map and geolocation.
- **Firebase** (Firestore + Authentication) — optional cloud persistence and Google Sign-in,
  auto-provisioned by AI Studio.
- **Cloud Run** — serverless hosting for the published, publicly accessible app.

## 🏗️ Architecture

```
 Citizen's phone (camera + GPS)
        │  photo + location
        ▼
 React SPA (Vite, Tailwind)  ──/api──►  Express server  ──►  Gemini API (@google/genai)
        │                                    │  structured JSON (schema-validated)
        │  localStorage / Firestore          ▼
        └────────────  Issues, users, points, status history
```

The server keeps the Gemini key **server-side only** (never shipped to the browser), exposing
small, schema-validated endpoints: `/api/analyze`, `/api/draft`, `/api/predict`, `/api/impact`.

## 🚀 Quick Start (Local)

> Requires Node.js 18+.

```bash
# 1. Install dependencies
npm install

# 2. (Optional) add API keys for live AI / Maps / Firebase
cp .env.example .env      # then edit .env

# 3. Run the web app + API together
npm run dev
```

- Web: http://localhost:5173
- API: http://localhost:8787

**No keys? No problem.** Without `GEMINI_API_KEY` the app serves realistic mock AI responses,
and without a Maps key it renders a clean map fallback — the full UX is demoable offline.

### Environment variables

| Variable | Used by | Required? |
|----------|---------|-----------|
| `GEMINI_API_KEY` | Server (Gemini calls) | Optional — falls back to mock AI |
| `VITE_GOOGLE_MAPS_API_KEY` | Map view | Optional — falls back to list view |
| `VITE_FIREBASE_*` | Cloud persistence + auth | Optional — falls back to localStorage |
| `PORT` | API server port (default 8787) | Optional |

## ☁️ Deploying with Google AI Studio

The submission target is a **publicly accessible app deployed via Google AI Studio**
([docs](https://ai.google.dev/gemini-api/docs/aistudio-deploying)). This repo doubles as the
full spec + source for that build.

1. Open **[Google AI Studio → Build](https://aistudio.google.com/)** and create a new app.
2. Recreate the project (this codebase is structured to map 1:1 onto an AI Studio app: a React
   frontend + a Node server runtime). Paste the components/pages and the server endpoints.
3. In AI Studio, **"add a database"** to provision **Firestore** and **"set up Google
   Sign-in"** for Auth — then point the optional Firebase layer at them.
4. `GEMINI_API_KEY` is configured **server-side automatically** by AI Studio.
5. `metadata.json` already requests the **camera** and **geolocation** permissions the Report
   flow needs.
6. Click **Publish → Get Started → Publish App** to deploy to **Cloud Run** and get your public
   URL. Keep the app active throughout evaluation.

## 📁 Project Structure

```
hackathonvibe2ship/
├─ server/
│  └─ index.js            # Express + Gemini (server-side) endpoints, with mock fallbacks
├─ src/
│  ├─ components/         # Layout, IssueCard, MapView, badges, shared UI
│  ├─ context/            # AppContext — global state & actions
│  ├─ data/               # Seed users + issues for the demo
│  ├─ lib/                # constants, formatters, optional Firebase init
│  ├─ pages/              # Feed, Report, Map, IssueDetail, Dashboard, Leaderboard
│  ├─ services/           # gemini (client), db (localStorage), location
│  └─ types.ts            # Domain model
├─ metadata.json          # AI Studio frame permissions (camera, geolocation)
├─ .env.example
└─ vite.config.ts         # Tailwind v4 plugin + /api proxy
```

## 📜 License

Released under the [MIT License](LICENSE).

>>>>>>> 076748b (Initial commit)
