import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  ActivityEvent,
  ActivityKind,
  Issue,
  IssueStatus,
  User,
} from "../types";
import { POINTS, STATUS_ORDER, BADGES } from "../lib/constants";
import { uid } from "../lib/format";
import { civicLevel } from "../lib/levels";
import { toast } from "../lib/bus";
import { vibrate } from "../lib/haptics";
import * as db from "../services/db";
import { checkHealth } from "../services/gemini";
import {
  cloudEnabled,
  pushActivityToCloud,
  pushIssuesToCloud,
  pushUsersToCloud,
  subscribeActivity,
  subscribeIssues,
  subscribeUsers,
} from "../services/firestore";
import {
  AppContext,
  type AppContextValue,
  type ReportInput,
  type ReportResult,
} from "./app-context";

export function AppProvider({ children }: { children: ReactNode }) {
  const [issues, setIssues] = useState<Issue[]>(() => {
    db.ensureSeed();
    return db.getIssues();
  });
  const [users, setUsers] = useState<User[]>(() => db.getUsers());
  const [activity, setActivity] = useState<ActivityEvent[]>(() => db.ensureActivitySeed());
  const [geminiEnabled, setGeminiEnabled] = useState(false);
  const [ready] = useState(true);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    checkHealth()
      .then((h) => setGeminiEnabled(Boolean(h.geminiEnabled)))
      .catch(() => setGeminiEnabled(false));

    // Real-time sync across open browser tabs — no backend required.
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("civiclens");
      channel.onmessage = (e: MessageEvent) => {
        if (e.data?.type === "sync") {
          setIssues(db.getIssues());
          setUsers(db.getUsers());
          setActivity(db.getActivity());
        }
      };
      channelRef.current = channel;
    }

    // Cloud sync (Firestore) when configured — becomes the source of truth and
    // mirrors into the local store so synchronous reads stay consistent.
    const unsubs: Array<() => void> = [];
    if (cloudEnabled) {
      unsubs.push(
        subscribeIssues((cloud) => {
          if (!cloud.length) return;
          db.saveIssues(cloud);
          setIssues(cloud.slice().sort((a, b) => b.createdAt - a.createdAt));
        }),
        subscribeUsers((cloud) => {
          if (!cloud.length) return;
          db.saveUsers(cloud);
          setUsers(cloud);
        }),
        subscribeActivity((cloud) => setActivity(cloud)),
      );
    }

    return () => {
      channel?.close();
      unsubs.forEach((u) => u());
    };
  }, []);

  const broadcast = useCallback(() => {
    channelRef.current?.postMessage({ type: "sync" });
  }, []);

  const persistIssues = useCallback(
    (next: Issue[]) => {
      db.saveIssues(next);
      setIssues(next.slice().sort((a, b) => b.createdAt - a.createdAt));
      pushIssuesToCloud(next);
      broadcast();
    },
    [broadcast],
  );

  const persistUsers = useCallback(
    (next: User[]) => {
      db.saveUsers(next);
      setUsers(next);
      pushUsersToCloud(next);
      broadcast();
    },
    [broadcast],
  );

  const currentUser = useMemo<User>(
    () =>
      users.find((u) => u.id === db.currentUserId) ?? {
        id: db.currentUserId,
        name: "You",
        avatarColor: "#059669",
        points: 0,
        badges: [],
        reportsCount: 0,
        verificationsCount: 0,
        ward: "Koramangala",
      },
    [users],
  );

  const awardCurrentUser = useCallback(
    (patch: Partial<User>, addPoints: number) => {
      const list = db.getUsers();
      const idx = list.findIndex((u) => u.id === db.currentUserId);
      if (idx === -1) return;
      const u = { ...list[idx] };
      const prevPoints = u.points;
      const prevBadges = u.badges;
      u.points += addPoints;
      Object.assign(u, patch);
      const badges = new Set(u.badges);
      if (u.reportsCount >= 1) badges.add("first_report");
      if (u.reportsCount >= 5) badges.add("pothole_patrol");
      if (u.verificationsCount >= 10) badges.add("verifier");
      u.badges = [...badges];
      list[idx] = u;
      persistUsers(list);

      // Celebrate progress with haptics + toasts.
      if (addPoints > 0) {
        vibrate(10);
        toast({ title: `+${addPoints} points`, kind: "points" });
      }
      for (const badge of u.badges) {
        if (!prevBadges.includes(badge)) {
          vibrate([12, 40, 18]);
          toast({
            title: "Badge unlocked",
            message: BADGES[badge]?.label ?? badge,
            kind: "badge",
            celebrate: true,
          });
        }
      }
      const after = civicLevel(u.points);
      if (after.level > civicLevel(prevPoints).level) {
        vibrate([14, 30, 14, 30, 24]);
        toast({ title: `Level up — ${after.title}!`, kind: "success", celebrate: true });
      }
    },
    [persistUsers],
  );

  const logActivity = useCallback(
    (e: { kind: ActivityKind; issue: Issue; userName?: string; status?: IssueStatus }) => {
      const event: ActivityEvent = {
        id: uid("act"),
        kind: e.kind,
        issueId: e.issue.id,
        issueTitle: e.issue.title,
        category: e.issue.category,
        ward: e.issue.ward,
        userName: e.userName ?? currentUser.name,
        status: e.status,
        at: Date.now(),
      };
      setActivity(db.pushActivity(event));
      pushActivityToCloud(event);
      broadcast();
    },
    [broadcast, currentUser.name],
  );

  const getIssue = useCallback(
    (id: string) => issues.find((i) => i.id === id),
    [issues],
  );

  const reportIssue = useCallback(
    (input: ReportInput): ReportResult => {
      const all = db.getIssues();
      const dup = db.findNearbyDuplicate(all, input.location, input.analysis.category);

      if (dup) {
        const updated = all.map((i) =>
          i.id === dup.id
            ? {
                ...i,
                upvotes: i.upvotes + 1,
                confirmations: i.confirmations + 1,
                updatedAt: Date.now(),
              }
            : i,
        );
        persistIssues(updated);
        awardCurrentUser(
          { verificationsCount: currentUser.verificationsCount + 1 },
          POINTS.VERIFY,
        );
        logActivity({ kind: "confirm", issue: dup });
        return { issue: { ...dup, confirmations: dup.confirmations + 1 }, duplicateOf: dup };
      }

      const now = Date.now();
      const issue: Issue = {
        id: uid("iss"),
        title: input.analysis.title,
        description: input.analysis.description,
        category: input.analysis.category,
        subcategory: input.analysis.subcategory,
        severity: input.analysis.severity,
        safetyRisk: input.analysis.safetyRisk,
        status: "reported",
        department: input.analysis.department,
        recommendedAction: input.analysis.recommendedAction,
        estimatedResolutionDays: input.analysis.estimatedResolutionDays,
        tags: input.analysis.tags,
        location: input.location,
        address: input.address,
        ward: input.ward,
        photoUrl: input.photoUrl,
        mediaType: input.mediaType,
        mediaId: input.mediaId,
        reporterId: currentUser.id,
        reporterName: currentUser.name,
        upvotes: 1,
        confirmations: 1,
        duplicateOf: null,
        comments: [],
        statusHistory: [
          { status: "reported", at: now, note: "Citizen filed the report via CivicLens" },
        ],
        hasUpvoted: true,
        createdAt: now,
        updatedAt: now,
      };
      persistIssues([issue, ...all]);
      awardCurrentUser({ reportsCount: currentUser.reportsCount + 1 }, POINTS.REPORT);
      logActivity({ kind: "report", issue });
      return { issue };
    },
    [awardCurrentUser, currentUser, persistIssues, logActivity],
  );

  const upvote = useCallback(
    (id: string) => {
      const all = db.getIssues();
      const updated = all.map((i) => {
        if (i.id !== id) return i;
        const has = i.hasUpvoted;
        return {
          ...i,
          upvotes: has ? i.upvotes - 1 : i.upvotes + 1,
          hasUpvoted: !has,
          updatedAt: Date.now(),
        };
      });
      persistIssues(updated);
    },
    [persistIssues],
  );

  const confirmSighting = useCallback(
    (id: string) => {
      const all = db.getIssues();
      let promoted = false;
      const updated = all.map((i) => {
        if (i.id !== id) return i;
        const confirmations = i.confirmations + 1;
        let status = i.status;
        let statusHistory = i.statusHistory;
        // community consensus: 3+ confirmations auto-promotes Reported -> Verified
        if (status === "reported" && confirmations >= 3) {
          status = "verified";
          statusHistory = [
            ...statusHistory,
            { status: "verified", at: Date.now(), note: "Auto-verified by community consensus" },
          ];
          promoted = true;
        }
        return { ...i, confirmations, status, statusHistory, updatedAt: Date.now() };
      });
      persistIssues(updated);
      awardCurrentUser(
        { verificationsCount: currentUser.verificationsCount + 1 },
        POINTS.VERIFY,
      );
      const updatedIssue = updated.find((i) => i.id === id);
      if (updatedIssue) {
        logActivity({ kind: "confirm", issue: updatedIssue });
        if (promoted)
          logActivity({
            kind: "verify",
            issue: updatedIssue,
            userName: "Community",
            status: "verified",
          });
      }
    },
    [awardCurrentUser, currentUser, persistIssues, logActivity],
  );

  const advanceStatus = useCallback(
    (id: string) => {
      const all = db.getIssues();
      const updated = all.map((i) => {
        if (i.id !== id) return i;
        const idx = STATUS_ORDER.indexOf(i.status);
        if (idx >= STATUS_ORDER.length - 1) return i;
        const next = STATUS_ORDER[idx + 1] as IssueStatus;
        const notes: Record<IssueStatus, string> = {
          reported: "Reported",
          verified: "Confirmed by residents",
          in_progress: "Acknowledged by the department; work assigned",
          resolved: "Marked resolved by the community",
        };
        return {
          ...i,
          status: next,
          statusHistory: [...i.statusHistory, { status: next, at: Date.now(), note: notes[next] }],
          updatedAt: Date.now(),
        };
      });
      persistIssues(updated);
      const moved = updated.find((i) => i.id === id);
      if (moved) {
        logActivity({
          kind: moved.status === "resolved" ? "resolve" : "status",
          issue: moved,
          status: moved.status,
        });
        if (moved.status === "resolved") {
          awardCurrentUser({}, POINTS.CONFIRM_RESOLVED);
          toast({ title: "Issue resolved!", message: moved.title, kind: "success", celebrate: true });
        }
      }
    },
    [awardCurrentUser, persistIssues, logActivity],
  );

  const addComment = useCallback(
    (id: string, text: string) => {
      const all = db.getIssues();
      const updated = all.map((i) =>
        i.id === id
          ? {
              ...i,
              comments: [
                ...i.comments,
                {
                  id: uid("c"),
                  userId: currentUser.id,
                  userName: currentUser.name,
                  text,
                  createdAt: Date.now(),
                },
              ],
              updatedAt: Date.now(),
            }
          : i,
      );
      persistIssues(updated);
      awardCurrentUser({}, POINTS.COMMENT);
      const commented = updated.find((i) => i.id === id);
      if (commented) logActivity({ kind: "comment", issue: commented });
    },
    [awardCurrentUser, currentUser, persistIssues, logActivity],
  );

  const patchIssue = useCallback(
    (id: string, patch: Partial<Issue>) => {
      const all = db.getIssues();
      persistIssues(all.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: Date.now() } : i)));
    },
    [persistIssues],
  );

  const setDraft = useCallback(
    (id: string, complaint: string) => patchIssue(id, { draftComplaint: complaint }),
    [patchIssue],
  );

  const setImpactStory = useCallback(
    (id: string, story: string) => patchIssue(id, { impactStory: story }),
    [patchIssue],
  );

  const resetDemo = useCallback(() => {
    db.resetDemo();
    setIssues(db.getIssues());
    setUsers(db.getUsers());
    setActivity(db.ensureActivitySeed());
    broadcast();
  }, [broadcast]);

  const value: AppContextValue = {
    issues,
    users,
    activity,
    currentUser,
    geminiEnabled,
    ready,
    getIssue,
    reportIssue,
    upvote,
    confirmSighting,
    advanceStatus,
    addComment,
    setDraft,
    setImpactStory,
    resetDemo,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
