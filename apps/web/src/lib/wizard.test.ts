import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import {
  KITS,
  ROOM_TEMPLATES,
  NEED_COPY,
  blockerFor,
  countOf,
  emptyHome,
  hasWiredSwitch,
  homeFromKit,
  nextRoomName,
  roomFromTemplate,
  setCount,
  setHousing,
  setWiringOk,
  leaseReminderFor,
  swapToWired,
} from "./wizard";

const living = ROOM_TEMPLATES.find((t) => t.id === "living")!;

describe("wizard helpers", () => {
  it("describes every catalog need in plain language", async () => {
    const { defaultCatalog } = await import("@shp/engine");
    for (const n of defaultCatalog.needs) expect(NEED_COPY[n.id], n.id).toBeTruthy();
  });

  it("filters template devices by the chosen goals", () => {
    const lightsOnly = roomFromTemplate(living, ["lights"], []);
    expect(lightsOnly.needs.map((n) => n.needId)).not.toContain("thermostat");
    const all = roomFromTemplate(living, ["lights", "comfort"], []);
    expect(all.needs.map((n) => n.needId)).toContain("thermostat");
  });

  it("always plugs lamps in, even in a wired room", () => {
    const r = roomFromTemplate(living, [], []);
    expect(r.needs.find((n) => n.needId === "lamp-control")?.installPreference).toBe("temporary");
  });

  it("sets, updates and removes a device count", () => {
    let r = roomFromTemplate(living, ["lights"], []);
    r = setCount(r, "motion-detection", 2);
    expect(countOf(r, "motion-detection")).toBe(2);
    r = setCount(r, "dimmable-ceiling-light", 3);
    expect(countOf(r, "dimmable-ceiling-light")).toBe(3);
    expect(r.needs[0]!.needId).toBe("dimmable-ceiling-light"); // keeps its position
    r = setCount(r, "motion-detection", 0);
    expect(countOf(r, "motion-detection")).toBe(0);
  });

  it("only asks wiring questions when a light will be wired in", () => {
    const home = emptyHome("temporary");
    const r = roomFromTemplate(living, ["lights"], []);
    expect(hasWiredSwitch(r, home)).toBe(false);
    expect(hasWiredSwitch({ ...r, installPreference: "permanent" }, home)).toBe(true);
  });

  it("blocks moving on with no rooms or no devices", () => {
    expect(blockerFor("rooms", emptyHome())).toBeTruthy();
    expect(blockerFor("devices", { ...emptyHome(), rooms: [{ id: "x", name: "X", needs: [] }] })).toBeTruthy();
    expect(blockerFor("devices", sampleHome)).toBeNull();
  });

  it("numbers repeated rooms", () => {
    const bed = ROOM_TEMPLATES.find((t) => t.id === "bedroom")!;
    expect(nextRoomName(bed, [{ name: "Bedroom" }])).toBe("Bedroom 2");
  });

  it("every starter kit produces a plan with unique room ids in every ecosystem", () => {
    for (const kit of KITS) {
      const home = homeFromKit(kit);
      expect(new Set(home.rooms.map((r) => r.id)).size).toBe(home.rooms.length);
      for (const eco of ["home-assistant", "apple-home", "google-home", "amazon-alexa", "smartthings"]) {
        const result = plan(home, eco);
        expect(result.slots.length, `${kit.id}/${eco}`).toBeGreaterThan(0);
      }
    }
  });
});

describe("phone step label", () => {
  it("names the step and its place in the sequence", async () => {
    const { stepLabel } = await import("./wizard");
    expect(stepLabel("start")).toBe("Step 1 of 4 · Start");
    expect(stepLabel("devices")).toBe("Step 3 of 4 · Devices");
    expect(stepLabel("plan")).toBe("Step 4 of 4 · Your plan");
  });
});

describe("renter / owner profile", () => {
  it("renters preselect no wiring, owners preselect wiring", () => {
    const base = emptyHome("permanent");
    expect(setHousing(base, "rent").defaults).toMatchObject({ housing: "rent", installPreference: "temporary" });
    expect(setHousing(emptyHome(), "own").defaults).toMatchObject({ housing: "own", installPreference: "permanent" });
  });

  it("an owner who is not comfortable with wiring gets no-wiring defaults", () => {
    const own = setHousing(emptyHome(), "own");
    expect(setWiringOk(own, false).defaults.installPreference).toBe("temporary");
    expect(setWiringOk(own, true).defaults.installPreference).toBe("permanent");
  });

  it("hides nothing: changing the profile leaves rooms and per-room choices alone", () => {
    const home = homeFromKit(KITS.find((k) => k.id === "whole")!);
    home.rooms[0]!.installPreference = "permanent";
    const renter = setHousing(home, "rent");
    expect(renter.rooms).toEqual(home.rooms);
  });

  it("shows the lease reminder only for renters", () => {
    expect(leaseReminderFor(setHousing(emptyHome(), "rent"))).toMatch(/lease/i);
    expect(leaseReminderFor(setHousing(emptyHome(), "own"))).toBeNull();
    expect(leaseReminderFor(emptyHome())).toBeNull();
  });

  it("swaps one room back to wired without touching the others", () => {
    const home = setHousing(homeFromKit(KITS.find((k) => k.id === "renter")!), "rent");
    const out = swapToWired(home, home.rooms[0]!.id);
    expect(out.rooms[0]!.installPreference).toBe("permanent");
    expect(out.rooms[1]!.installPreference).toBeUndefined();
  });
});
