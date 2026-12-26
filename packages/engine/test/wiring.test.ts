import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { catalogWith, neutralDimmer, noNeutral3WayDimmer, noNeutralDimmer, oneRoom, wifiBulb } from "./fixtures";

const c = catalogWith([neutralDimmer, noNeutralDimmer, noNeutral3WayDimmer, wifiBulb]);
const ids = (r: ReturnType<typeof plan>) => r.offerings.map((o) => o.productId).sort();
const codes = (r: ReturnType<typeof plan>) => r.warnings.map((w) => w.code);

describe("neutral-wire rule", () => {
  const light = [{ needId: "dimmable-ceiling-light", installPreference: "permanent" as const }];

  it("no neutral → only switches that work without one", () => {
    const r = plan(oneRoom(light, { hasNeutral: false }), "home-assistant", c);
    expect(ids(r)).toEqual(["dimmer-no-neutral", "dimmer-no-neutral-3way"]);
    expect(r.offerings.every((o) => !o.requiresNeutral)).toBe(true);
    expect(codes(r)).not.toContain("NEUTRAL_UNKNOWN");
  });

  it("neutral present → all switches, no neutral warning", () => {
    const r = plan(oneRoom(light, { hasNeutral: true }), "home-assistant", c);
    expect(ids(r)).toEqual(["dimmer-needs-neutral", "dimmer-no-neutral", "dimmer-no-neutral-3way"]);
    expect(codes(r)).not.toContain("NEUTRAL_UNKNOWN");
  });

  it("neutral unknown → all switches plus a NEUTRAL_UNKNOWN warning", () => {
    const r = plan(oneRoom(light, { hasNeutral: "unknown" }), "home-assistant", c);
    expect(ids(r)).toHaveLength(3);
    expect(codes(r)).toContain("NEUTRAL_UNKNOWN");
  });

  it("neutral unknown → the recommended pick works either way, even if pricier", () => {
    const r = plan(oneRoom(light, { hasNeutral: "unknown" }), "home-assistant", c);
    const rec = r.offerings.find((o) => o.recommended)!;
    expect(rec.requiresNeutral).toBe(false);
    expect(rec.productId).toBe("dimmer-no-neutral");
  });

  it("neutral unknown with only neutral-needing switches → still recommends one, and warns", () => {
    const r = plan(oneRoom(light, { hasNeutral: "unknown" }), "home-assistant", catalogWith([neutralDimmer, wifiBulb]));
    expect(r.offerings.find((o) => o.recommended)!.requiresNeutral).toBe(true);
    expect(codes(r)).toContain("NEUTRAL_UNKNOWN");
  });

  it("neutral unknown → the safe pick is still offered when a cheaper neutral switch shares its tier", () => {
    const safeBudget = { ...noNeutralDimmer, id: "dimmer-safe-budget", tier: "budget" as const, price: { ...noNeutralDimmer.price, amount: 30 } };
    const r = plan(oneRoom(light, { hasNeutral: "unknown" }), "home-assistant", catalogWith([neutralDimmer, safeBudget]));
    const rec = r.offerings.filter((o) => o.recommended);
    expect(rec).toHaveLength(1);
    expect(rec[0]!.productId).toBe("dimmer-safe-budget");
  });

  it("neutral known to be present keeps the cheapest pick", () => {
    const r = plan(oneRoom(light, { hasNeutral: true }), "home-assistant", c);
    expect(r.offerings.find((o) => o.recommended)!.productId).toBe("dimmer-needs-neutral");
  });

  it("room setting overrides the home default", () => {
    const r = plan(
      oneRoom(light, { hasNeutral: false }, { installPreference: "temporary", hasNeutral: true }),
      "home-assistant",
      c,
    );
    expect(r.slots[0]!.hasNeutral).toBe(false);
    expect(ids(r)).not.toContain("dimmer-needs-neutral");
  });

  it("no neutral and no compatible switch → falls back to a temporary bulb", () => {
    const r = plan(oneRoom(light, { hasNeutral: false }), "home-assistant", catalogWith([neutralDimmer, wifiBulb]));
    expect(r.slots[0]!.installType).toBe("temporary");
    expect(ids(r)).toEqual(["bulb-wifi"]);
    const w = r.warnings.find((w) => w.code === "INSTALL_FALLBACK");
    expect(w?.message).toMatch(/wiring/);
  });
});

describe("3-way rule", () => {
  it("3-way + no neutral → only no-neutral switches that support 3-way", () => {
    const r = plan(
      oneRoom([{ needId: "dimmable-ceiling-light", installPreference: "permanent", threeWay: true }], { hasNeutral: false }),
      "home-assistant",
      c,
    );
    expect(ids(r)).toEqual(["dimmer-no-neutral-3way"]);
    expect(r.slots[0]!.threeWay).toBe(true);
    expect(codes(r)).toContain("THREE_WAY_WIRING");
  });

  it("not 3-way → 3-way support is not required", () => {
    const r = plan(oneRoom([{ needId: "dimmable-ceiling-light", installPreference: "permanent" }]), "home-assistant", c);
    expect(ids(r)).toContain("dimmer-no-neutral");
    expect(codes(r)).not.toContain("THREE_WAY_WIRING");
  });

  it("3-way is ignored for bulbs (temporary installs keep the wall switches)", () => {
    const r = plan(oneRoom([{ needId: "dimmable-ceiling-light", threeWay: true }]), "home-assistant", c);
    expect(r.slots[0]!.threeWay).toBe(false);
    expect(ids(r)).toEqual(["bulb-wifi"]);
  });

  it("3-way is ignored for needs that don't allow it", () => {
    const r = plan(oneRoom([{ needId: "lamp-control", threeWay: true }]), "home-assistant");
    expect(r.slots[0]!.threeWay).toBe(false);
  });
});
