import { describe, it, expect } from "vitest";
import { civicLevel } from "./levels";

describe("civicLevel", () => {
  it("starts at Newcomer (level 1) with zero points", () => {
    const l = civicLevel(0);
    expect(l.level).toBe(1);
    expect(l.title).toBe("Newcomer");
    expect(l.floor).toBe(0);
    expect(l.ceiling).toBe(50);
    expect(l.progress).toBe(0);
    expect(l.toNext).toBe(50);
  });

  it("computes mid-tier progress correctly", () => {
    const l = civicLevel(100); // Civic Scout tier is 50..150
    expect(l.title).toBe("Civic Scout");
    expect(l.level).toBe(2);
    expect(l.intoLevel).toBe(50);
    expect(l.progress).toBeCloseTo(0.5, 5);
    expect(l.toNext).toBe(50);
  });

  it("promotes exactly at a tier boundary", () => {
    expect(civicLevel(50).title).toBe("Civic Scout");
    expect(civicLevel(150).title).toBe("Ward Warrior");
    expect(civicLevel(300).title).toBe("Community Hero");
    expect(civicLevel(600).title).toBe("Civic Legend");
  });

  it("caps at the top tier with no ceiling", () => {
    const l = civicLevel(5000);
    expect(l.title).toBe("Civic Icon");
    expect(l.level).toBe(6);
    expect(l.ceiling).toBeNull();
    expect(l.progress).toBe(1);
    expect(l.toNext).toBe(0);
  });

  it("never reports progress above 1 or negative toNext", () => {
    for (const p of [0, 49, 149, 999, 1001, 9999]) {
      const l = civicLevel(p);
      expect(l.progress).toBeGreaterThanOrEqual(0);
      expect(l.progress).toBeLessThanOrEqual(1);
      expect(l.toNext).toBeGreaterThanOrEqual(0);
    }
  });
});
