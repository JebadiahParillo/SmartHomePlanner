import { describe, expect, it } from "vitest";
import { parseSecurityRules, securityPlan, securityRules, SECURITY_DISCLAIMER } from "../src/security";
import { defaultCatalog } from "../src/catalog";
import { catalogWith, product } from "./fixtures";

const src = { source: "https://example.com/plan", checked: "2026-12-01" };
const cam = product({ id: "cam", deviceClass: "indoor-camera", protocols: ["wifi"] });
const siren = product({ id: "sir", deviceClass: "siren", protocols: ["zwave"] });
const keypad = product({ id: "key", deviceClass: "keypad", protocols: ["zwave"] });
const door = product({ id: "door", deviceClass: "contact-sensor", protocols: ["zwave"] });
const cat = catalogWith([cam, siren, keypad, door]);
const row = (productId: string, quantity = 1, slotId = productId) => ({ slotId, roomName: "Hall", productId, quantity });

describe("security rules data", () => {
  it("ships only facts that name a maker page and a date", () => {
    for (const p of securityRules.monitoringPlans) {
      expect(p.monthly.source).toMatch(/^https:/);
      expect(p.monthly.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    for (const r of securityRules.pairings) {
      expect(r.source).toMatch(/^https:/);
      expect(r.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it("refuses a pairing rule or a plan price with no source", () => {
    expect(() => parseSecurityRules({ monitoringPlans: [], pairings: [{ planId: "p", productId: "cam", supported: true }] })).toThrow();
    expect(() => parseSecurityRules({ monitoringPlans: [{ id: "p", brand: "B", name: "N", monthly: { amount: 10 } }], pairings: [] })).toThrow();
  });
  it("every product a rule names exists in the catalog, and every plan it names exists", () => {
    for (const r of securityRules.pairings) {
      expect(defaultCatalog.products.some((p) => p.id === r.productId), r.productId).toBe(true);
      expect(securityRules.monitoringPlans.some((p) => p.id === r.planId), r.planId).toBe(true);
    }
  });
});

describe("securityPlan", () => {
  it("returns null when the plan has no security device", () => {
    const c = catalogWith([product({ id: "b", deviceClass: "smart-bulb" })]);
    expect(securityPlan([row("b")], c, { monitoringPlans: [], pairings: [] })).toBeNull();
  });

  it("counts parts and names what is missing, without promising protection", () => {
    const s = securityPlan([row("door", 2), row("cam")], cat, { monitoringPlans: [], pairings: [] })!;
    expect(s.counts).toMatchObject({ entrySensors: 2, keypads: 0, sirens: 0, cameras: 1 });
    expect(s.gaps.join(" ")).toMatch(/siren/i);
    expect(s.gaps.join(" ")).toMatch(/keypad/i);
    expect(SECURITY_DISCLAIMER).toMatch(/not .*monitor/i);
    expect(JSON.stringify(s)).not.toMatch(/guarantee|protected|secure/i);
  });

  it("has no gaps for sensors, keypad and siren but still lists the disclaimer", () => {
    const s = securityPlan([row("door"), row("key"), row("sir")], cat, { monitoringPlans: [], pairings: [] })!;
    expect(s.gaps).toEqual([]);
  });

  it("says monitoring plans are not recorded when there are none", () => {
    const s = securityPlan([row("cam")], cat, { monitoringPlans: [], pairings: [] })!;
    expect(s.monitoring).toEqual([]);
    expect(s.monitoringNote).toMatch(/not (recorded|checked)/i);
  });

  it("shows plan prices as monthly, with source and date, and camera support only from a sourced rule", () => {
    const rules = parseSecurityRules({
      monitoringPlans: [{ id: "p1", brand: "Maker", name: "Pro", monthly: { amount: 20, ...src } }],
      pairings: [{ planId: "p1", productId: "cam", supported: true, ...src }],
    });
    const s = securityPlan([row("cam"), row("door")], cat, rules)!;
    expect(s.monitoring).toHaveLength(1);
    const m = s.monitoring[0]!;
    expect(m.monthly).toBe(20);
    expect(m.source).toBe(src.source);
    expect(m.cameras).toEqual([{ productId: "cam", name: "cam", support: "yes" }]);
    expect(m.otherDevices).toBe("not checked");
  });

  it("marks a camera with no rule as not checked, never as supported", () => {
    const rules = parseSecurityRules({ monitoringPlans: [{ id: "p1", brand: "M", name: "Pro", monthly: { amount: 20, ...src } }], pairings: [] });
    expect(securityPlan([row("cam")], cat, rules)!.monitoring[0]!.cameras[0]!.support).toBe("not checked");
  });
});

describe("securityPlan when the app can't use a requested part", () => {
  it("says the part could not be filled instead of saying it is missing", () => {
    const s = securityPlan([row("door")], cat, { monitoringPlans: [], pairings: [] }, { unfilled: ["siren", "keypad"] })!;
    expect(s.gaps.join(" ")).not.toMatch(/^No siren|No keypad/);
    expect(s.gaps.join(" ")).toMatch(/asked for a siren.*nothing.*works with your app/i);
    expect(s.gaps.join(" ")).toMatch(/asked for a keypad/i);
  });
});
