import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { layoutHouse, layoutRooms, ROOM_W } from "./layout";

const result = plan(sampleHome, "home-assistant");
const house = layoutHouse(result, sampleHome.rooms);

const inside = (d: { x: number; y: number }, b: { x: number; y: number; w: number; h: number }) =>
  d.x >= b.x && d.x <= b.x + b.w && d.y >= b.y && d.y <= b.y + b.h;

describe("house layout", () => {
  it("packs rooms into rows without overlap, garage wider", () => {
    const { rooms } = layoutRooms([
      { id: "a", name: "Living" },
      { id: "b", name: "Bed" },
      { id: "c", name: "Garage" },
      { id: "d", name: "Office" },
    ]);
    expect(rooms.find((r) => r.roomId === "c")!.w).toBeGreaterThan(ROOM_W);
    for (const a of rooms)
      for (const b of rooms)
        if (a !== b) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
  });

  it("marks exterior walls (top row has an exterior top, single row has exterior bottom)", () => {
    const { rooms } = layoutRooms([{ id: "a", name: "A" }, { id: "b", name: "B" }]);
    expect(rooms.every((r) => r.exterior.top && r.exterior.bottom)).toBe(true);
    expect(rooms[0]!.exterior.left && !rooms[0]!.exterior.right).toBe(true);
  });

  it("creates one icon per unit (capped) for every slot, with unique keys", () => {
    const expected = result.slots.reduce((n, s) => n + Math.min(s.quantity, 8), 0);
    const units = house.devices.filter((d) => !d.companion);
    expect(units).toHaveLength(expected);
    expect(new Set(house.devices.map((d) => d.key)).size).toBe(house.devices.length);
  });

  it("keeps indoor devices inside their room and outdoor ones outside", () => {
    for (const d of house.devices) {
      const room = house.rooms.find((r) => r.roomId === d.roomId)!;
      expect(inside(d, room), `${d.key} in=${!d.outdoor}`).toBe(!d.outdoor);
    }
  });

  it("adds a companion control for the 3-way living-room switch", () => {
    expect(house.devices.some((d) => d.companion && d.slotId === "living:dimmable-ceiling-light:0")).toBe(true);
  });

  it("puts the doorbell outside an exterior wall even when the room's inner door is interior", () => {
    const living = house.rooms.find((r) => r.roomId === "living")!;
    expect(living.door.exterior).toBe(false);
    expect(living.exterior[living.entry.side]).toBe(true);
    const bell = house.devices.find((d) => d.deviceClass === "video-doorbell")!;
    expect(bell.outdoor).toBe(true);
  });

  it("gives cameras and motion sensors a view cone", () => {
    const coned = house.devices.filter((d) => ["outdoor-camera", "motion-sensor", "video-doorbell"].includes(d.deviceClass ?? ""));
    expect(coned.length).toBeGreaterThan(0);
    expect(coned.every((d) => d.cone && d.cone.radius > 0)).toBe(true);
  });
});
