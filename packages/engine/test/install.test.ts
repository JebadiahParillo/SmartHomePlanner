import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { ELECTRICIAN_MESSAGE } from "../src/types";
import { catalogWith, neutralDimmer, oneRoom, product, wifiBulb } from "./fixtures";

const plug = product({ id: "plug", deviceClass: "smart-plug", protocols: ["wifi"], power: "plug" });
const outlet = product({ id: "outlet", deviceClass: "in-wall-outlet", protocols: ["wifi"], installType: "permanent", power: "mains", requiresNeutral: true });
const deadbolt = product({ id: "deadbolt", deviceClass: "smart-deadbolt", protocols: ["wifi"], installType: "permanent", power: "battery" });
const c = catalogWith([plug, outlet, deadbolt, neutralDimmer, wifiBulb]);

describe("install-type rule", () => {
  it("uses the home default when nothing else is set", () => {
    const r = plan(oneRoom([{ needId: "lamp-control" }]), "home-assistant", c);
    expect(r.slots[0]!.installType).toBe("temporary");
    expect(r.offerings.map((o) => o.productId)).toEqual(["plug"]);
  });

  it("room preference overrides the default", () => {
    const r = plan(oneRoom([{ needId: "lamp-control" }], { installPreference: "permanent" }), "home-assistant", c);
    expect(r.offerings.map((o) => o.productId)).toEqual(["outlet"]);
  });

  it("need preference overrides the room", () => {
    const r = plan(
      oneRoom([{ needId: "lamp-control", installPreference: "temporary" }], { installPreference: "permanent" }),
      "home-assistant",
      c,
    );
    expect(r.offerings.map((o) => o.productId)).toEqual(["plug"]);
  });

  it("only offers products of the resolved install type", () => {
    const r = plan(oneRoom([{ needId: "dimmable-ceiling-light", installPreference: "permanent" }]), "home-assistant", c);
    expect(r.offerings.every((o) => o.installType === "permanent")).toBe(true);
  });

  it("falls back to the other type with a warning when the need has no option of the preferred type", () => {
    const sensor = product({ id: "sensor", deviceClass: "contact-sensor", protocols: ["wifi"] });
    const r = plan(oneRoom([{ needId: "door-window-open", installPreference: "permanent" }]), "home-assistant", catalogWith([sensor]));
    expect(r.slots[0]).toMatchObject({ requestedInstallType: "permanent", installType: "temporary" });
    expect(r.warnings.map((w) => w.code)).toEqual(["INSTALL_FALLBACK"]);
  });
});

describe("electrician flag", () => {
  it("flags permanent mains-powered installs", () => {
    const r = plan(oneRoom([{ needId: "lamp-control", installPreference: "permanent" }]), "home-assistant", c);
    const w = r.warnings.find((w) => w.code === "ELECTRICIAN");
    expect(w?.message).toContain(ELECTRICIAN_MESSAGE);
    expect(w?.message).toContain("may require a licensed electrician");
  });

  it("does not flag temporary installs", () => {
    const r = plan(oneRoom([{ needId: "lamp-control" }]), "home-assistant", c);
    expect(r.warnings.map((w) => w.code)).not.toContain("ELECTRICIAN");
  });

  it("does not flag permanent battery devices (deadbolt)", () => {
    const r = plan(oneRoom([{ needId: "door-lock", installPreference: "permanent" }]), "home-assistant", c);
    expect(r.offerings.map((o) => o.productId)).toEqual(["deadbolt"]);
    expect(r.warnings.map((w) => w.code)).not.toContain("ELECTRICIAN");
  });
});
