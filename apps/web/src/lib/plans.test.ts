import { describe, expect, it } from "vitest";
import { sampleHome } from "@shp/engine";
import { duplicatePlan, newPlanData, parseStore, removePlan, renamePlan, startStore, switchPlan, updateCurrent, uniquePlanName, type PlanData } from "./plans";

const data = (tier = 1): PlanData => ({ ...newPlanData(), home: sampleHome, tier });

describe("saved plans", () => {
  it("migrates the old single plan without loss", () => {
    const legacy = { "shp.home": sampleHome, "shp.ecosystem": "home-assistant", "shp.tier": 2, "shp.goals": ["lights"], "shp.step": "plan" };
    const s = startStore((k) => (legacy as Record<string, unknown>)[k]);
    expect(s.plans).toHaveLength(1);
    const cur = s.plans.find((p) => p.id === s.currentId)!;
    expect(cur.name).toBe("My plan");
    expect(cur.data.home).toEqual(sampleHome);
    expect(cur.data.ecosystemId).toBe("home-assistant");
    expect(cur.data.tier).toBe(2);
    expect(cur.data.step).toBe("plan");
  });

  it("starts empty when nothing was saved", () => {
    const s = startStore(() => undefined);
    expect(s.plans).toHaveLength(1);
    expect(s.plans[0]!.data.home.rooms).toEqual([]);
  });

  it("rejects a broken store", () => {
    expect(parseStore({ nope: 1 })).toBeNull();
    expect(parseStore({ currentId: "x", plans: [] })).toBeNull();
  });

  it("duplicates, switches and keeps edits per plan", () => {
    let s = startStore(() => undefined);
    s = updateCurrent(s, data(1));
    const firstId = s.currentId;
    s = duplicatePlan(s);
    expect(s.plans).toHaveLength(2);
    expect(s.currentId).not.toBe(firstId);
    expect(s.plans.find((p) => p.id === s.currentId)!.name).toBe("My plan copy");
    s = updateCurrent(s, data(3));
    s = switchPlan(s, firstId);
    expect(s.plans.find((p) => p.id === s.currentId)!.data.tier).toBe(1);
  });

  it("renames, and keeps names unique", () => {
    let s = duplicatePlan(startStore(() => undefined));
    s = renamePlan(s, s.currentId, "  Next home ");
    expect(s.plans.find((p) => p.id === s.currentId)!.name).toBe("Next home");
    expect(renamePlan(s, s.currentId, "   ")).toEqual(s);
    expect(uniquePlanName(["A", "A 2"], "A")).toBe("A 3");
  });

  it("deletes the current plan and falls back to another; never deletes the last", () => {
    let s = duplicatePlan(startStore(() => undefined));
    const gone = s.currentId;
    s = removePlan(s, gone);
    expect(s.plans).toHaveLength(1);
    expect(s.currentId).not.toBe(gone);
    expect(removePlan(s, s.currentId)).toEqual(s);
  });
});
