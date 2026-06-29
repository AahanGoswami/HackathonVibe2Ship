import { describe, it, expect } from "vitest";
import { computeQuests } from "./quests";
import type { ActivityEvent, ActivityKind } from "../types";

let counter = 0;
function event(kind: ActivityKind, userName: string, at: number): ActivityEvent {
  counter += 1;
  return {
    id: `evt_${counter}`,
    kind,
    issueId: "issue_1",
    issueTitle: "Test issue",
    category: "pothole",
    ward: "Koramangala",
    userName,
    at,
  };
}

const ME = "Asha";

describe("computeQuests", () => {
  it("returns three daily quests, all unstarted with no activity", () => {
    const quests = computeQuests([], ME);
    expect(quests).toHaveLength(3);
    expect(quests.map((q) => q.key)).toEqual(["report", "verify", "comment"]);
    expect(quests.every((q) => q.done === 0)).toBe(true);
  });

  it("counts today's own report, confirm and comment activity", () => {
    const now = Date.now();
    const activity = [
      event("report", ME, now),
      event("confirm", ME, now),
      event("confirm", ME, now),
      event("comment", ME, now),
    ];
    const quests = computeQuests(activity, ME);
    const byKey = Object.fromEntries(quests.map((q) => [q.key, q.done]));
    expect(byKey.report).toBe(1);
    expect(byKey.verify).toBe(2); // verify quest tracks "confirm" events
    expect(byKey.comment).toBe(1);
  });

  it("ignores activity from other users", () => {
    const now = Date.now();
    const quests = computeQuests([event("report", "Someone Else", now)], ME);
    expect(quests.find((q) => q.key === "report")?.done).toBe(0);
  });

  it("ignores activity from previous days", () => {
    const twoDaysAgo = Date.now() - 2 * 24 * 60 * 60 * 1000;
    const quests = computeQuests([event("report", ME, twoDaysAgo)], ME);
    expect(quests.find((q) => q.key === "report")?.done).toBe(0);
  });

  it("exposes a target and reward for every quest", () => {
    const quests = computeQuests([], ME);
    for (const q of quests) {
      expect(q.target).toBeGreaterThan(0);
      expect(q.reward).toBeGreaterThan(0);
    }
  });
});
