# CivicLens — Project Description

> **Paste this document into a Google Doc and set sharing to "Anyone with the link can view."**
> Then fill in the three links at the top before submitting.

**Project name:** CivicLens — Community Hero (Hyperlocal Problem Solver)
**Tagline:** From a photo to a fixed street, in one tap — powered by Gemini.
**Hackathon:** Vibe 2 Ship (Coding Ninjas × Google for Developers)

| Submission link | URL |
|-----------------|-----|
| 🌐 Deployed application (Google AI Studio / Cloud Run) | `<paste your public URL>` |
| 💻 GitHub repository | `<paste your repo URL>` |
| 📄 This project description (Google Doc) | `<paste this doc's shareable URL>` |

---

## 1. Problem Statement Selected

**Community Hero – Hyperlocal Problem Solver.**

Communities face a constant stream of everyday infrastructure problems — potholes, water
leakages, damaged streetlights, garbage accumulation, blocked drains, and other public
infrastructure issues. The reporting process today is slow and fragmented: citizens rarely know
which municipal department is responsible, the same problem gets reported many times over,
reports disappear into a void, and there is no transparency on whether anything is ever fixed.

The challenge is to build a platform that empowers citizens to **identify, report, validate,
track, and resolve** community issues through collaboration, data, and intelligent automation —
demonstrating how AI helps communities address local challenges more efficiently through
improved reporting, verification, tracking, and resolution.

## 2. Solution Overview

**CivicLens** turns any citizen's phone into an AI civic inspector and compresses the entire
civic-reporting lifecycle into a single, mobile-first flow, with **Gemini at the center**:

1. **Snap** a photo → Gemini performs one-tap triage: category, severity (0–100), safety risk,
   responsible department, recommended action, and estimated resolution time — and auto-drafts a
   formal complaint.
2. **Locate** automatically via GPS, snapped to the correct municipal ward.
3. **De-duplicate** — a new report within ~90 m of an open same-category issue is merged into a
   single issue with a growing community-consensus count, so signal isn't lost in duplicate noise.
4. **Verify** through the community ("I see this too") — three or more confirmations
   automatically promote a report from *Reported* to *Verified*.
5. **Track** every status change on a transparent timeline through to *Resolved*.
6. **Forecast** — a predictive "Civic Twin" dashboard uses Gemini to surface emerging hotspots
   (e.g. monsoon drainage risk) before they escalate.
7. **Engage** — points, badges, per-ward Civic Scores, and a city leaderboard make sustained
   participation rewarding.

CivicLens is fully demoable **without any API keys** (deterministic mock AI + local storage) and
upgrades seamlessly to live Gemini, Google Maps, and Firebase when keys are provided.

## 3. Key Features

1. **One-Tap AI Triage ("Snap & Solve").** A single photo becomes structured civic data —
   category, severity, safety risk, department, ETA, tags, and a ready-to-send complaint — using
   Gemini's structured (JSON-schema) output.
2. **Predictive Civic Heatmap ("Civic Twin").** Gemini forecasts where problems will cluster
   next, with risk levels and a short rationale for each prediction.
3. **AI De-duplication + Community Consensus.** Nearby same-category reports are merged into one
   verified issue rather than scattered duplicates.
4. **Auto-drafted Official Complaints.** One click produces a department-ready complaint letter
   the citizen can copy and send.
5. **Live Issue Map.** Google Maps with category/status colour-coding, plus a graceful fallback
   when no Maps key is configured.
6. **Impact Dashboard.** Reports over time, by category, and by status, plus a per-ward **Civic
   Score** (resolution rate weighted by open severity).
7. **Gamification.** Points for reporting, verifying, and confirming resolutions; unlockable
   badges; and a neighbourhood leaderboard.
8. **Resolution Impact Stories.** When an issue is resolved, Gemini writes a short community
   impact story to close the loop.
9. **Photo & Video Reporting.** Citizens report with a photo or a short video; the clip is stored
   locally (IndexedDB) and plays back on the issue page, while Gemini triages a keyframe.
10. **Real-time Activity & Tracking.** A live community activity stream updates instantly across
    open browser tabs (via BroadcastChannel) — no backend required — alongside a transparent
    per-issue status timeline.
11. **Community Verification Meter & Civic Levels.** A progress bar shows confirmations toward
    auto-verification, and citizens climb civic tiers (Newcomer → Civic Icon) as they contribute.

## 4. Technologies Used

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Recharts, lucide-react.
- **Backend:** Node.js with Express 5 — a thin server-side AI layer that keeps the Gemini key
  off the client and exposes small, schema-validated endpoints.
- **AI SDK:** `@google/genai` with the `gemini-2.5-flash` model and JSON structured output.
- **Data & media:** Browser localStorage for records and **IndexedDB** for video/media blobs, with
  an optional Firebase Firestore persistence layer.
- **Real-time:** the BroadcastChannel API for instant cross-tab synchronisation.
- **Maps & location:** `@vis.gl/react-google-maps` and the browser Geolocation API.

## 5. Google Technologies Utilized

- **Google AI Studio** — the primary build and deployment environment (Build Mode → Cloud Run),
  hosting the publicly accessible application.
- **Gemini API** (`gemini-2.5-flash`) — powers photo/video issue triage, official complaint
  drafting, predictive hotspot insights, and resolution impact stories, all via structured JSON
  output with response schemas.
- **Google Maps Platform** — the interactive issue map and geolocation experience.
- **Firebase (Firestore + Authentication)** — optional cloud persistence and Google Sign-in,
  auto-provisioned within Google AI Studio.
- **Cloud Run** — serverless hosting for the deployed, always-on public app.
