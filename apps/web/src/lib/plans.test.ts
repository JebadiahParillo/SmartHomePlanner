import { describe, expect, it } from "vitest";
import { sampleHome } from "@shp/engine";
import { emptyPlan } from "./floorplan";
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

  it("loads plans saved before phases existed as all Start now with no budget", () => {
    const old = { ...newPlanData(), home: sampleHome } as Partial<PlanData>;
    delete old.phases;
    delete old.budget;
    const s = parseStore({ currentId: "a", plans: [{ id: "a", name: "Old", updatedAt: "x", data: old }] })!;
    expect(s.plans[0]!.data.phases).toEqual({});
    expect(s.plans[0]!.data.budget).toBeNull();
  });

  it("keeps plans saved before the hub choice on their old behaviour, and starts new ones hub-light", () => {
    const old = { ...newPlanData(), home: sampleHome } as Partial<PlanData>;
    delete old.fewestHubs;
    const s = parseStore({ currentId: "a", plans: [{ id: "a", name: "Old", updatedAt: "x", data: old }] })!;
    expect(s.plans[0]!.data.fewestHubs).toBe(false);
    expect(newPlanData().fewestHubs).toBe(true);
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

  it("keeps the floor plan, picture, hub and device positions separate per plan", () => {
    let s = startStore(() => undefined);
    const bg = { href: "data:x", x: 0, y: 0, w: 10, h: 10, opacity: 0.5 };
    s = updateCurrent(s, { ...newPlanData(), floorPlan: { ...emptyPlan(), background: bg, hubPos: { h: { x: 1, y: 2 } }, deviceOffsets: { a: { dx: 5, dy: 6 } } } });
    const firstId = s.currentId;
    s = duplicatePlan(s);
    const copy = s.plans.find((p) => p.id === s.currentId)!;
    expect(copy.data.floorPlan.deviceOffsets).toEqual({ a: { dx: 5, dy: 6 } });
    s = updateCurrent(s, { ...copy.data, floorPlan: { ...emptyPlan(), deviceOffsets: { a: { dx: 99, dy: 99 } } } });
    const first = s.plans.find((p) => p.id === firstId)!;
    expect(first.data.floorPlan.deviceOffsets).toEqual({ a: { dx: 5, dy: 6 } });
    expect(first.data.floorPlan.background).toEqual(bg);
    expect(first.data.floorPlan.hubPos).toEqual({ h: { x: 1, y: 2 } });
    s = removePlan(s, s.currentId);
    expect(s.plans.find((p) => p.id === s.currentId)!.data.floorPlan.background).toEqual(bg);
  });

  it("moves old device positions into the migrated plan", () => {
    const s = startStore((k) => (k === "shp.deviceOffsets" ? { a: { dx: 1, dy: 2 } } : undefined));
    expect(s.plans[0]!.data.floorPlan.deviceOffsets).toEqual({ a: { dx: 1, dy: 2 } });
  });
});

describe("exclusions belong to one plan", () => {
  it("start empty, and stay in the plan they were made in", async () => {
    const { newPlanData, startStore, updateCurrent, duplicatePlan, switchPlan } = await import("./plans");
    const s0 = startStore(() => undefined);
    const firstId = s0.currentId;
    const s1 = updateCurrent(s0, { ...newPlanData(), bans: { products: [], brands: ["Lutron"] } });
    const s2 = duplicatePlan(s1);
    const copy = s2.plans.find((p) => p.id === s2.currentId)!;
    expect(copy.data.bans).toEqual({ products: [], brands: ["Lutron"] });
    const s3 = updateCurrent(s2, { ...copy.data, bans: { products: [], brands: [] } });
    expect(s3.plans.find((p) => p.id === firstId)!.data.bans.brands).toEqual(["Lutron"]);
    expect(switchPlan(s3, firstId).plans.find((p) => p.id === firstId)!.data.bans.brands).toEqual(["Lutron"]);
  });

  it("are empty for plans saved before this existed", async () => {
    const { parseStore, newPlanData } = await import("./plans");
    const { bans: _b, ...old } = newPlanData();
    const s = parseStore({ currentId: "a", plans: [{ id: "a", name: "A", updatedAt: "x", data: old }] });
    expect(s!.plans[0]!.data.bans).toEqual({ products: [], brands: [] });
  });
});

describe("second ecosystem belongs to one plan", () => {
  it("starts empty, and plans saved before it existed still load", async () => {
    const { newPlanData, parseStore, startStore } = await import("./plans");
    expect(newPlanData().secondEcosystemId).toBeNull();
    const s = startStore(() => undefined);
    const old = JSON.parse(JSON.stringify(s));
    delete old.plans[0].data.secondEcosystemId;
    expect(parseStore(old)!.plans[0]!.data.secondEcosystemId).toBeNull();
    old.plans[0].data.secondEcosystemId = 5;
    expect(parseStore(old)!.plans[0]!.data.secondEcosystemId).toBeNull();
  });
});
