import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { importFromHa, roomsFromImport } from "./haImport";

const areas = [
  { area_id: "living_room", name: "Living Room" },
  { area_id: "kitchen", name: "Kitchen" },
  { area_id: "empty", name: "Attic" },
];
const devices = [
  { id: "d1", name: "Ceiling lights", area_id: "living_room" },
  { id: "d2", name: "Front door sensor", area_id: "kitchen" },
  { id: "d3", name: "Weird gadget", area_id: "kitchen" },
];
const entities = [
  { entity_id: "light.living_main", device_id: "d1" },
  { entity_id: "light.living_lamp", device_id: "d1" },
  { entity_id: "binary_sensor.front_door", device_id: "d2", original_device_class: "door" },
  { entity_id: "sensor.weird_temp", device_id: "d3" },
  { entity_id: "lock.back", area_id: "kitchen", name: "Back lock" },
];

describe("import from Home Assistant", () => {
  it("makes rooms from areas and matches devices through their entities", () => {
    const r = importFromHa(JSON.stringify({ areas, devices, entities }));
    if (!r.ok) throw new Error(r.message);
    expect(r.rooms.map((x) => x.name)).toEqual(["Living Room", "Kitchen", "Attic"]);
    const living = r.rooms[0]?.found;
    expect(living).toEqual([{ needId: "ceiling-light-onoff", label: "Ceiling light on/off", count: 2 }]);
    const kitchen = r.rooms[1]?.found.map((f) => f.needId).sort();
    expect(kitchen).toEqual(["door-lock", "door-window-open"]);
  });

  it("lists devices it cannot match instead of guessing", () => {
    const r = importFromHa(JSON.stringify({ areas, devices, entities }));
    expect(r.ok && r.unmatched).toEqual(["Weird gadget"]);
  });

  it("reads the files Home Assistant keeps in .storage (wrapped in data.*)", () => {
    const wrap = (key: string, items: unknown[]) => ({ version: 1, key, data: { [key]: items } });
    const r = importFromHa(JSON.stringify({
      "core.area_registry": wrap("areas", areas),
      "core.device_registry": wrap("devices", devices),
      "core.entity_registry": wrap("entities", entities),
    }));
    expect(r.ok && r.rooms.length).toBe(3);
  });

  it("rejects files that are not an export, and non-JSON", () => {
    expect(importFromHa("not json").ok).toBe(false);
    expect(importFromHa(JSON.stringify({ hello: 1 })).ok).toBe(false);
    expect(importFromHa(JSON.stringify({ areas: [] })).ok).toBe(false);
  });

  it("ignores hostile names and keeps them as plain text", () => {
    const r = importFromHa(JSON.stringify({ areas: [{ area_id: "x", name: "<img src=x onerror=alert(1)>" }, { area_id: 5 }, null], devices: [] }));
    expect(r.ok && r.rooms.map((x) => x.name)).toEqual(["<img src=x onerror=alert(1)>"]);
  });

  it("turns the import into rooms with unique ids, skipping names already in the home", () => {
    const r = importFromHa(JSON.stringify({ areas, devices, entities }));
    if (!r.ok) throw new Error(r.message);
    const out = roomsFromImport(r.rooms, [{ id: "kitchen", name: "Kitchen", needs: [] }]);
    expect(out.rooms.map((x) => x.name)).toEqual(["Living Room", "Attic"]);
    expect(out.skipped).toEqual(["Kitchen"]);
    expect(out.rooms.every((x) => x.needs.length === 0)).toBe(true);
  });

  it("never sends anything over the network", () => {
    const src = readFileSync(new URL("./haImport.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
  });
});
