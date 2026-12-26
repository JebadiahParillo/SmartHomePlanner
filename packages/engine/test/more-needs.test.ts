import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { buildGuide } from "../src/guide";
import { defaultCatalog } from "../src/catalog";
import { oneRoom } from "./fixtures";

const NEW_NEEDS = ["leak-detection", "smoke-co-alarm", "smart-blinds", "garage-door", "ceiling-fan", "energy-monitoring"];
const ECOSYSTEMS = ["amazon-alexa", "apple-home", "google-home", "home-assistant", "smartthings"];

describe("more things to automate (#13)", () => {
  it("adds the six new needs", () => {
    for (const id of NEW_NEEDS) expect(defaultCatalog.needs.map((n) => n.id), id).toContain(id);
  });

  it("each new need has at least 3 products across at least 2 price tiers", () => {
    for (const id of NEW_NEEDS) {
      const need = defaultCatalog.needs.find((n) => n.id === id)!;
      const classes = [need.temporaryClass, need.permanentClass].filter(Boolean);
      const products = defaultCatalog.products.filter((p) => classes.includes(p.deviceClass));
      expect(products.length, id).toBeGreaterThanOrEqual(3);
      expect(new Set(products.map((p) => p.tier)).size, id).toBeGreaterThanOrEqual(2);
    }
  });

  it("every new need gets an offering in every ecosystem", () => {
    for (const eco of ECOSYSTEMS) {
      for (const id of NEW_NEEDS) {
        const r = plan(oneRoom([{ needId: id }]), eco);
        expect(r.offerings.length, `${eco} ${id}`).toBeGreaterThan(0);
        expect(r.offerings.filter((o) => o.recommended), `${eco} ${id}`).toHaveLength(1);
      }
    }
  });

  it("new products have example prices and no claimed datasheet check", () => {
    const classes = defaultCatalog.needs.filter((n) => NEW_NEEDS.includes(n.id)).flatMap((n) => [n.temporaryClass, n.permanentClass]);
    for (const p of defaultCatalog.products.filter((p) => classes.includes(p.deviceClass))) {
      expect(p.price.isExample, p.id).toBe(true);
      expect(p.datasheet, p.id).toBeNull();
    }
  });

  it("a ceiling fan control is an in-wall switch, so a home with no neutral skips ones that need it", () => {
    const r = plan(oneRoom([{ needId: "ceiling-fan", installPreference: "permanent" }], { hasNeutral: false }), "home-assistant");
    expect(r.offerings.length).toBeGreaterThan(0);
    expect(r.offerings.every((o) => !o.requiresNeutral)).toBe(true);
    expect(r.warnings.map((w) => w.code)).toContain("ELECTRICIAN");
  });

  it("a fan has no plug-in option: asking for temporary falls back with a warning", () => {
    const r = plan(oneRoom([{ needId: "ceiling-fan", installPreference: "temporary" }]), "home-assistant");
    expect(r.warnings.map((w) => w.code)).toContain("INSTALL_FALLBACK");
  });

  it("the whole-panel energy monitor is flagged for an electrician; a plug-in one is not", () => {
    const wired = plan(oneRoom([{ needId: "energy-monitoring", installPreference: "permanent" }]), "home-assistant");
    expect(wired.warnings.map((w) => w.code)).toContain("ELECTRICIAN");
    const plug = plan(oneRoom([{ needId: "energy-monitoring", installPreference: "temporary" }]), "home-assistant");
    expect(plug.warnings.map((w) => w.code)).not.toContain("ELECTRICIAN");
  });

  it("the guide tells people a smart smoke alarm does not replace code-required alarms", () => {
    const r = plan(oneRoom([{ needId: "smoke-co-alarm" }]), "home-assistant");
    const g = buildGuide(r);
    expect(g.devices[0]!.steps.join(" ")).toMatch(/building code|local code/i);
  });
});

describe("offerings say how they are powered", () => {
  it("battery replacement shades are not mains; fan controls are", () => {
    const shades = plan(oneRoom([{ needId: "smart-blinds", installPreference: "permanent" }]), "home-assistant");
    expect(shades.offerings.every((o) => o.power === "battery")).toBe(true);
    const fan = plan(oneRoom([{ needId: "ceiling-fan", installPreference: "permanent" }]), "home-assistant");
    expect(fan.offerings.every((o) => o.power === "mains")).toBe(true);
  });
});
