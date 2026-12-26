import { describe, expect, it } from "vitest";
import {
  emptyPlan,
  fitBackground,
  hubRange,
  RANGE_NOTE,
  exteriorSides,
  isOutsideAt,
  moveRoom,
  resizeRoom,
  ROOM_W,
  sideOfOpening,
  snapRect,
  snapToWall,
  syncPlan,
  type Rect,
} from "./floorplan";

const rooms = [
  { id: "a", name: "Living" },
  { id: "b", name: "Bedroom" },
];

describe("syncPlan", () => {
  it("gives every room a rectangle and a starter door + windows, once", () => {
    const p = syncPlan(emptyPlan(), rooms);
    expect(Object.keys(p.rooms).sort()).toEqual(["a", "b"]);
    for (const id of ["a", "b"]) {
      const mine = p.openings.filter((o) => sideOfOpening(p.rooms[id]!, o));
      expect(mine.some((o) => o.kind === "door")).toBe(true);
      expect(mine.some((o) => o.kind === "window")).toBe(true);
    }
    expect(syncPlan(p, rooms)).toBe(p); // no changes → same object
  });

  it("doesn't re-add openings the user deleted", () => {
    const p = syncPlan(emptyPlan(), rooms);
    const cleared = { ...p, openings: [] };
    expect(syncPlan(cleared, rooms).openings).toEqual([]);
  });

  it("puts a new room to the right of the house and drops removed rooms", () => {
    const p = syncPlan(emptyPlan(), rooms);
    const p2 = syncPlan(p, [...rooms, { id: "c", name: "Office" }]);
    const maxX = Math.max(p.rooms.a!.x + p.rooms.a!.w, p.rooms.b!.x + p.rooms.b!.w);
    expect(p2.rooms.c!.x).toBe(maxX);
    const p3 = syncPlan(p2, [rooms[0]!]);
    expect(Object.keys(p3.rooms)).toEqual(["a"]);
  });
});

describe("geometry", () => {
  const a: Rect = { x: 0, y: 0, w: ROOM_W, h: 200 };
  const b: Rect = { x: ROOM_W, y: 0, w: ROOM_W, h: 200 };

  it("treats a shared wall as interior", () => {
    const ext = exteriorSides(a, [a, b]);
    expect(ext).toEqual({ top: true, right: false, bottom: true, left: true });
  });

  it("snaps an opening onto the nearest wall, kept fully on the wall", () => {
    expect(snapToWall({ x: 5, y: 90 }, [a], 40)).toEqual({ x: 0, y: 90, orient: "v" });
    expect(snapToWall({ x: 2, y: -30 }, [a], 40)).toEqual({ x: 20, y: 0, orient: "h" });
  });

  it("snaps a moved room to the grid and to neighbouring edges", () => {
    const moved = snapRect({ x: ROOM_W + 9, y: 3, w: ROOM_W, h: 200 }, [a], "move");
    expect(moved.x).toBe(ROOM_W);
    expect(moved.y).toBe(0);
  });

  it("enforces a minimum size when resizing", () => {
    const r = snapRect({ x: 0, y: 0, w: 20, h: 10 }, [], { right: true, bottom: true });
    expect(r.w).toBeGreaterThanOrEqual(120);
    expect(r.h).toBeGreaterThanOrEqual(100);
  });

  it("moving a room carries its doors and windows", () => {
    const p = syncPlan(emptyPlan(), rooms);
    const from = p.rooms.a!;
    const to = { ...from, x: from.x + 100, y: from.y + 50 };
    const moved = moveRoom(p, "a", to, from, p.openings);
    const before = p.openings.filter((o) => sideOfOpening(from, o)).length;
    expect(moved.openings.filter((o) => sideOfOpening(to, o)).length).toBe(before);
  });

  it("resizing keeps openings on the room's walls", () => {
    const p = syncPlan(emptyPlan(), rooms);
    const from = p.rooms.a!;
    const to = { ...from, w: 160, h: 130 };
    const resized = resizeRoom(p, "a", to, from, p.openings);
    const before = p.openings.filter((o) => sideOfOpening(from, o)).length;
    expect(resized.openings.filter((o) => sideOfOpening(to, o)).length).toBe(before);
  });
});

describe("isOutsideAt", () => {
  it("is false where another room is on the other side, even if most of the wall is exterior", () => {
    const top: Rect = { x: 0, y: 0, w: 320, h: 200 };
    const below: Rect = { x: -200, y: 200, w: 300, h: 200 }; // covers only the left part of top's bottom wall
    expect(isOutsideAt({ x: 50, y: 200 }, "bottom", [top, below])).toBe(false);
    expect(isOutsideAt({ x: 250, y: 200 }, "bottom", [top, below])).toBe(true);
  });
});

describe("floor plan image and hub range", () => {
  it("keeps an uploaded image and hub positions through syncPlan", () => {
    const base = syncPlan(emptyPlan(), rooms);
    const p = {
      ...base,
      background: { href: "data:image/jpeg;base64,AAAA", x: 0, y: 0, w: 640, h: 480, opacity: 0.5 },
      hubPos: { "hub-x": { x: 10, y: 20 } },
    };
    const again = syncPlan(p, [...rooms, { id: "c", name: "Office" }]);
    expect(again.background).toEqual(p.background);
    expect(again.hubPos).toEqual(p.hubPos);
  });

  it("fits an image to the house width, keeping its shape", () => {
    expect(fitBackground({ w: 2000, h: 1000 }, { x: 10, y: 20, w: 640, h: 240 })).toEqual({ x: 10, y: 20, w: 640, h: 320, opacity: 0.5 });
  });

  it("gives approximate indoor range for Thread, Zigbee and Z-Wave only, and says it's approximate", () => {
    expect(hubRange("zigbee")?.feet).toBeGreaterThan(0);
    expect(hubRange("thread")?.feet).toBeGreaterThan(0);
    expect(hubRange("zwave")?.feet).toBeGreaterThan(hubRange("zigbee")!.feet);
    expect(hubRange("wifi")).toBeNull();
    expect(RANGE_NOTE).toMatch(/approximate/i);
  });
});
