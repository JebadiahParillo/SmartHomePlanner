import { describe, expect, it } from "vitest";
import { MIN_H, MIN_W, type FloorPlan } from "./floorplan";
import { STEP, arrowDelta, nudgeDevice, nudgeHub, nudgeOpening, nudgeRoom, resizeRoomBy } from "./nudge";

const plan = (): FloorPlan => ({
  rooms: { a: { x: 0, y: 0, w: 320, h: 240 }, b: { x: 320, y: 0, w: 320, h: 240 } },
  openings: [
    { id: "d1", kind: "door", x: 160, y: 240, orient: "h", len: 46 },
    { id: "w1", kind: "window", x: 0, y: 100, orient: "v", len: 52 },
  ],
  seeded: [],
});

describe("arrowDelta", () => {
  it("maps arrow keys to one step", () => {
    expect(arrowDelta("ArrowLeft")).toEqual({ dx: -STEP, dy: 0 });
    expect(arrowDelta("ArrowRight")).toEqual({ dx: STEP, dy: 0 });
    expect(arrowDelta("ArrowUp")).toEqual({ dx: 0, dy: -STEP });
    expect(arrowDelta("ArrowDown")).toEqual({ dx: 0, dy: STEP });
  });
  it("ignores other keys", () => {
    expect(arrowDelta("Tab")).toBeNull();
    expect(arrowDelta("a")).toBeNull();
  });
});

describe("nudging without a mouse", () => {
  it("moves a room and the doors and windows on its walls", () => {
    const p = nudgeRoom(plan(), "a", 0, STEP);
    expect(p.rooms.a).toEqual({ x: 0, y: STEP, w: 320, h: 240 });
    expect(p.openings.find((o) => o.id === "d1")!.y).toBe(240 + STEP);
    expect(p.openings.find((o) => o.id === "w1")!.y).toBe(100 + STEP);
  });
  it("leaves the plan alone for an unknown room", () => {
    const p = plan();
    expect(nudgeRoom(p, "zzz", STEP, 0)).toBe(p);
  });
  it("resizes a room from its right and bottom edges, keeping a minimum size", () => {
    const p = resizeRoomBy(plan(), "a", STEP, STEP);
    expect(p.rooms.a).toEqual({ x: 0, y: 0, w: 320 + STEP, h: 240 + STEP });
    const tiny = resizeRoomBy(plan(), "a", -1000, -1000);
    expect(tiny.rooms.a).toMatchObject({ w: MIN_W, h: MIN_H });
  });
  it("slides a door along its wall and snaps it back onto a wall", () => {
    const p = nudgeOpening(plan(), "d1", STEP, 0);
    const o = p.openings.find((x) => x.id === "d1")!;
    expect(o.x).toBe(160 + STEP);
    expect(o.y).toBe(240);
  });
  it("moves a device by an offset from its room, starting from where it is drawn", () => {
    expect(nudgeDevice({}, "k", { dx: 40, dy: 30 }, STEP, 0)).toEqual({ k: { dx: 40 + STEP, dy: 30 } });
    expect(nudgeDevice({ k: { dx: 5, dy: 5 } }, "k", { dx: 99, dy: 99 }, -STEP, STEP)).toEqual({ k: { dx: 5 - STEP, dy: 5 + STEP } });
  });
  it("moves a hub from where it currently is", () => {
    expect(nudgeHub({}, "h", { x: 100, y: 100 }, STEP, -STEP)).toEqual({ h: { x: 100 + STEP, y: 100 - STEP } });
  });
});
