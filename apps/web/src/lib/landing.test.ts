import { describe, expect, it } from "vitest";
import { sampleHome } from "@shp/engine";
import { FAQ, TRUST_POINTS, WHAT_YOU_GET, exampleSummary, savedPlanInfo } from "./landing";
import { newPlanData, startStore, updateCurrent } from "./plans";

describe("savedPlanInfo", () => {
  it("is null for a first-time visitor", () => {
    expect(savedPlanInfo(startStore(() => undefined))).toBeNull();
  });
  it("describes a plan that has rooms in it", () => {
    const s = startStore(() => undefined);
    const withRooms = updateCurrent(s, { ...newPlanData(), home: sampleHome });
    expect(savedPlanInfo(withRooms)).toEqual({ name: "My plan", rooms: 3, devices: 14 });
  });
});

describe("exampleSummary", () => {
  it("shows rooms, devices and a positive total for the example home", () => {
    const e = exampleSummary();
    expect(e.rooms).toBe(3);
    expect(e.devices).toBe(14);
    expect(e.total).toBeGreaterThan(0);
  });
});

describe("landing copy", () => {
  it("has three trust points, none promising live prices or verified compatibility", () => {
    expect(TRUST_POINTS).toHaveLength(3);
    const all = JSON.stringify([TRUST_POINTS, FAQ, WHAT_YOU_GET]).toLowerCase();
    expect(all).not.toMatch(/live price|real-time|guaranteed|100% compatible/);
    expect(all).not.toMatch(/compatibility is checked|verified|every device is matched/);
    expect(all).toContain("not yet confirmed");
    expect(all).toContain("example");
    expect(all).toContain("electrician");
  });
  it("answers the basic questions", () => {
    expect(FAQ.length).toBeGreaterThanOrEqual(4);
    for (const f of FAQ) expect(f.q.endsWith("?") && f.a.length > 20).toBe(true);
  });
});
