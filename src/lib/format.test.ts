import { describe, it, expect } from "vitest";
import {
  cn,
  formatNumber,
  distanceKm,
  distanceLabel,
  severityLabel,
  timeAgo,
} from "./format";

describe("cn", () => {
  it("joins truthy class names and drops falsy ones", () => {
    expect(cn("a", false, null, undefined, "b")).toBe("a b");
    expect(cn()).toBe("");
  });
});

describe("formatNumber", () => {
  it("leaves values below 1000 untouched", () => {
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(999)).toBe("999");
  });
  it("abbreviates thousands with one decimal", () => {
    expect(formatNumber(1000)).toBe("1.0k");
    expect(formatNumber(1500)).toBe("1.5k");
    expect(formatNumber(12340)).toBe("12.3k");
  });
});

describe("distanceKm", () => {
  it("is zero for identical points", () => {
    const p = { lat: 12.97, lng: 77.59 };
    expect(distanceKm(p, p)).toBe(0);
  });
  it("matches a known short distance within tolerance", () => {
    // ~1.11 km per 0.01 degree of latitude near the equator.
    const d = distanceKm({ lat: 12.9, lng: 77.6 }, { lat: 12.91, lng: 77.6 });
    expect(d).toBeGreaterThan(1.0);
    expect(d).toBeLessThan(1.2);
  });
  it("is symmetric", () => {
    const a = { lat: 12.93, lng: 77.62 };
    const b = { lat: 12.97, lng: 77.64 };
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 9);
  });
});

describe("distanceLabel", () => {
  it("shows metres below 1 km", () => {
    expect(distanceLabel(0.5)).toBe("500 m");
    expect(distanceLabel(0.012)).toBe("12 m");
  });
  it("shows kilometres at or above 1 km", () => {
    expect(distanceLabel(2.34)).toBe("2.3 km");
  });
});

describe("severityLabel", () => {
  it("buckets severity into civic-friendly bands", () => {
    expect(severityLabel(90).label).toBe("Critical");
    expect(severityLabel(80).label).toBe("Critical");
    expect(severityLabel(65).label).toBe("High");
    expect(severityLabel(45).label).toBe("Moderate");
    expect(severityLabel(10).label).toBe("Low");
  });
});

describe("timeAgo", () => {
  it("reports recent timestamps as 'just now'", () => {
    expect(timeAgo(Date.now())).toBe("just now");
  });
  it("formats minutes, hours and days", () => {
    const now = Date.now();
    expect(timeAgo(now - 5 * 60 * 1000)).toBe("5m ago");
    expect(timeAgo(now - 3 * 60 * 60 * 1000)).toBe("3h ago");
    expect(timeAgo(now - 2 * 24 * 60 * 60 * 1000)).toBe("2d ago");
  });
});
