import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { roomProgress, setStatus, statusOf, stillToBuy, testLine } from "./progress";
import { guideFor } from "./guideText";
import { choosePicks } from "./picks";
import { newPlanData, parseStore, type PlansStore } from "./plans";

const result = plan(sampleHome, "home-assistant");
const slots = result.slots;

describe("install progress", () => {
  it("starts every item at 'to buy'", () => {
    expect(statusOf({}, slots[0]!.id)).toBe("to-buy");
  });

  it("setStatus returns a new map and drops the entry when set back to 'to buy'", () => {
    const a = setStatus({}, "x", "bought");
    expect(a).toEqual({ x: "bought" });
    expect(setStatus(a, "x", "to-buy")).toEqual({});
  });

  it("counts each stage cumulatively, per room", () => {
    const room = slots[0]!.roomId;
    const mine = slots.filter((s) => s.roomId === room);
    const p = { [mine[0]!.id]: "paired" as const, ...(mine[1] ? { [mine[1].id]: "bought" as const } : {}) };
    const r = roomProgress(mine, p);
    expect(r.total).toBe(mine.length);
    expect(r.paired).toBe(1);
    expect(r.bought).toBe(mine[1] ? 2 : 1);
  });

  it("leaves out items already bought, installed or paired", () => {
    const p = { [slots[0]!.id]: "bought" as const, [slots[1]!.id]: "paired" as const };
    const left = stillToBuy(slots, p).map((s) => s.id);
    expect(left).not.toContain(slots[0]!.id);
    expect(left).not.toContain(slots[1]!.id);
    expect(left).toHaveLength(slots.length - 2);
  });

  it("takes the test line from the connection guide", () => {
    const summary = choosePicks(result, 1, {}, {}, {});
    const guide = guideFor(result, summary);
    const d = guide.devices[0]!;
    expect(testLine(guide, d.slotId)).toMatch(/test it/i);
    expect(testLine(guide, "nope")).toBeNull();
  });

  it("is saved with each plan, and older saved plans load with none", () => {
    expect(newPlanData().progress).toEqual({});
    const old = newPlanData() as Partial<ReturnType<typeof newPlanData>>;
    delete old.progress;
    const store = { currentId: "a", plans: [{ id: "a", name: "A", updatedAt: "", data: old }] } as unknown as PlansStore;
    expect(parseStore(store)!.plans[0]!.data.progress).toEqual({});
  });
});
