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
