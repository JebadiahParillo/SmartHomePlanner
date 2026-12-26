import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { plainNotes } from "./notes";

describe("plainNotes", () => {
  const notes = plainNotes(plan(sampleHome, "home-assistant"));

  it("groups warnings into one note per kind, must-know first", () => {
    expect(new Set(notes.map((n) => n.code)).size).toBe(notes.length);
    const firstFyi = notes.findIndex((n) => n.level === "fyi");
    if (firstFyi >= 0) expect(notes.slice(firstFyi).every((n) => n.level === "fyi")).toBe(true);
  });

  it("keeps the licensed-electrician flag and names the items in plain words", () => {
    const e = notes.find((n) => n.code === "ELECTRICIAN")!;
    expect(e.title).toMatch(/licensed electrician/);
    expect(e.items).toContain("Living room: video doorbell");
  });
});

describe("plainNotes with two ecosystems", () => {
  const r = plan(sampleHome, "apple-home", undefined, { secondEcosystemId: "amazon-alexa" });
  const notes = plainNotes(r);

  it("says in plain words what is lost, and names the items", () => {
    const n = notes.find((x) => x.code === "SECOND_ECOSYSTEM_LIMITS")!;
    expect(n.level).toBe("fyi");
    expect(n.detail).toMatch(/Matter/);
    expect(n.items.length).toBeGreaterThan(0);
  });

  it("flags items that work in only one app as must-read", () => {
    const n = notes.find((x) => x.code === "UNSUPPORTED_SECOND_ECOSYSTEM")!;
    expect(n.level).toBe("must");
    expect(n.items).toContain("Garage: outdoor camera");
  });
});

describe("plainNotes for wall box and load checks", () => {
  const home = {
    name: "t",
    defaults: { installPreference: "permanent" as const, hasNeutral: true as const },
    rooms: [{ id: "r", name: "Hall", needs: [{ needId: "dimmable-ceiling-light", quantity: 1, threeWay: true, fourWay: true }] }],
  };
  it("explains 4-way, box depth and load in plain words, always pointing to an electrician or the maker", () => {
    const codes = ["FOUR_WAY"] as const;
    const notes = plainNotes(plan(home, "home-assistant"));
    for (const c of codes) expect(notes.find((n) => n.code === c)?.detail).toMatch(/electrician/i);
    const unknown = plainNotes(plan({ ...home, rooms: [{ ...home.rooms[0]!, needs: [{ needId: "dimmable-ceiling-light", quantity: 1 }] }] }, "home-assistant"));
    expect(unknown.find((n) => n.code === "BOX_DEPTH_UNKNOWN")?.detail).toMatch(/electrician/i);
    expect(unknown.find((n) => n.code === "BOX_DEPTH_UNKNOWN")?.detail).not.toMatch(/open the|take .* apart/i);
    expect(unknown.find((n) => n.code === "LOAD_UNCHECKED")?.detail).toMatch(/maker/i);
  });
});
