import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { sampleHome } from "../src/sample-home";
import { defaultCatalog } from "../src/catalog";
import { toolsAndSupplies } from "../src/tools";
import { ELECTRICIAN_MESSAGE } from "../src/types";
import type { Home } from "../src/schema";

const home = (needs: Array<{ needId: string; installPreference?: "temporary" | "permanent" }>, hasNeutral = true): Home => ({
  name: "T",
  defaults: { installPreference: "temporary", hasNeutral: "unknown" },
  rooms: [{ id: "r", name: "Room", hasNeutral, needs: needs.map((n) => ({ ...n, quantity: 1 })) }],
});

describe("tools and supplies", () => {
  it("lists nothing for a plug-in smart plug", () => {
    const r = toolsAndSupplies(plan(home([{ needId: "lamp-control" }]), "home-assistant"));
    expect(r.items.filter((i) => !i.optional)).toEqual([]);
    expect(r.safetyNote).toBeNull();
  });

  it("comes from device-class data, merges repeats and says which devices need each item", () => {
    const r = toolsAndSupplies(plan(sampleHome, "home-assistant"));
    const names = r.items.map((i) => i.item);
    expect(new Set(names).size).toBe(names.length);
    const classes = new Set(plan(sampleHome, "home-assistant").slots.map((s) => s.deviceClassName));
    for (const i of r.items) for (const u of i.usedFor) expect(classes.has(u)).toBe(true);
    for (const c of defaultCatalog.deviceClasses) expect(Array.isArray(c.tools)).toBe(true);
  });

  it("adds a breaker safety note, with the electrician flag, for in-wall installs", () => {
    const r = toolsAndSupplies(plan(home([{ needId: "ceiling-light-onoff", installPreference: "permanent" }]), "home-assistant"));
    expect(r.items.map((i) => i.item)).toContain("Non-contact voltage tester");
    expect(r.safetyNote).toMatch(/breaker/i);
    expect(r.safetyNote).toContain(ELECTRICIAN_MESSAGE);
  });

  it("marks an item optional only when every device that needs it treats it as optional", () => {
    // Ladder is optional for a wall switch but required for an outdoor camera.
    const both = toolsAndSupplies(plan(home([{ needId: "ceiling-light-onoff", installPreference: "permanent" }, { needId: "outdoor-camera" }]), "home-assistant"));
    expect(both.items.find((i) => i.item === "Step ladder")!.optional).toBe(false);
    const wallOnly = toolsAndSupplies(plan(home([{ needId: "ceiling-light-onoff", installPreference: "permanent" }]), "home-assistant"));
    expect(wallOnly.items.find((i) => i.item === "Step ladder")!.optional).toBe(true);
  });
});
