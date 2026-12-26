import { describe, expect, it } from "vitest";
import { defaultCatalog, plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { buildTrail } from "./trail";

const build = (eco: string, tier = 1, overrides: Record<string, string> = {}) => {
  const result = plan(sampleHome, eco);
  const summary = choosePicks(result, tier, overrides, {});
  return { result, summary, trail: buildTrail(result, summary) };
};

describe("buildTrail", () => {
  it("names the app the plan was built for", () => {
    const { trail } = build("apple-home");
    expect(trail.app).toBe(defaultCatalog.ecosystems.find((e) => e.id === "apple-home")!.name);
  });

  it("puts every picked device on exactly one branch, with the engine's route", () => {
    const { result, summary, trail } = build("apple-home");
    const listed = trail.branches.flatMap((b) => b.devices.map((d) => d.slotId)).sort();
    expect(listed).toEqual([...summary.picks.keys()].sort());
    for (const b of trail.branches)
      for (const d of b.devices) {
        const o = summary.picks.get(d.slotId)!.offering;
        expect(b.hub?.id ?? null).toBe(o.via.kind === "hub" ? o.via.hubId : null);
        expect(b.protocolId).toBe(o.protocolUsed);
      }
    expect(result.slots.length).toBeGreaterThan(0);
  });

  it("branches through a hub only for devices the engine routed through one", () => {
    const { trail, summary } = build("apple-home");
    expect([...new Set(trail.branches.filter((b) => b.hub).map((b) => b.hub!.id))].sort()).toEqual(
      [...new Set(summary.hubs.map((h) => h.hubId))].sort(),
    );
  });

  it("gives each device the rules that were checked, from the catalog facts", () => {
    const { trail } = build("home-assistant");
    for (const b of trail.branches)
      for (const d of b.devices) {
        expect(d.checks.length).toBeGreaterThanOrEqual(2);
        expect(d.checks.some((c) => /works with|connects/i.test(c.text))).toBe(true);
      }
  });

  it("flags what the buyer must check and never counts it as passed", () => {
    const { trail } = build("home-assistant");
    const all = trail.branches.flatMap((b) => b.devices.flatMap((d) => d.checks));
    expect(trail.passed).toBe(all.filter((c) => c.status === "ok").length);
    expect(trail.total).toBe(all.length);
    expect(trail.toCheck.length).toBe(all.filter((c) => c.status === "check").length);
    // sample home has permanent mains installs: the electrician flag must show up here too
    expect(trail.toCheck.join(" ")).toMatch(/electrician/i);
  });

  it("does not claim a device's specs were verified when its datasheet is missing", () => {
    const { trail, summary } = build("home-assistant");
    const unverified = [...summary.picks.values()].filter((p) => !p.offering.datasheet).length;
    expect(trail.unverified).toBe(unverified);
    for (const b of trail.branches)
      for (const d of b.devices) {
        const o = summary.picks.get(d.slotId)!.offering;
        expect(d.verified).toBe(Boolean(o.datasheet));
      }
  });

  it("follows the user's picks, including one that adds a hub", () => {
    const slot = "living:dimmable-ceiling-light:0";
    const { trail } = build("apple-home", 1, { [slot]: "lutron-caseta-pd6wcl" });
    const branch = trail.branches.find((b) => b.devices.some((d) => d.slotId === slot))!;
    expect(branch.hub?.id).toBe("hub-lutron-caseta-bridge");
  });
});
