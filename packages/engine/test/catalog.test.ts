import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { oneRoom } from "./fixtures";
import { defaultCatalog, parseCatalog, validateCatalogReferences } from "../src/catalog";

describe("sample catalog", () => {
  it("parses against the schema", () => {
    expect(() => parseCatalog(defaultCatalog)).not.toThrow();
  });

  it("keeps the priceSearch flag on products so the price refresh can skip them", () => {
    expect(defaultCatalog.products.filter((p) => p.priceSearch === false).length).toBeGreaterThan(0);
  });

  it("has no broken cross-references", () => {
    expect(validateCatalogReferences(defaultCatalog)).toEqual([]);
  });

  it("covers the milestone scope", () => {
    expect(defaultCatalog.ecosystems.map((e) => e.id).sort()).toEqual(["amazon-alexa", "apple-home", "google-home", "home-assistant", "smartthings"]);
    expect(defaultCatalog.products.length).toBeGreaterThanOrEqual(30);
    const classes = new Set(defaultCatalog.products.map((p) => p.deviceClass));
    for (const c of ["smart-bulb", "smart-plug", "dimmer-switch", "onoff-switch", "contact-sensor", "motion-sensor", "thermostat", "smart-deadbolt", "indoor-camera", "outdoor-camera", "video-doorbell"]) {
      expect(classes, c).toContain(c);
    }
  });

  it("includes no-neutral and 3-way switches", () => {
    const switches = defaultCatalog.products.filter((p) => p.deviceClass.endsWith("-switch"));
    expect(switches.some((p) => !p.requiresNeutral)).toBe(true);
    expect(switches.some((p) => p.supportsThreeWay)).toBe(true);
  });

  it("marks every product with install type, lastVerified, and an example price", () => {
    for (const p of defaultCatalog.products) {
      expect(["temporary", "permanent"]).toContain(p.installType);
      expect(p.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(p.price.isExample, p.id).toBe(true);
    }
  });

  it("rejects a product with a bad date", () => {
    const bad = structuredClone(defaultCatalog);
    bad.products[0]!.lastVerified = "last week";
    expect(() => parseCatalog(bad)).toThrow();
  });

  it("reports an unknown bridge reference", () => {
    const bad = structuredClone(defaultCatalog);
    bad.products[0]!.requiresBridge = "hub-does-not-exist";
    expect(validateCatalogReferences(bad)).toContainEqual(expect.stringContaining("unknown bridge"));
  });
});

describe("verified entries match the manufacturer (US)", () => {
  it("Aqara H1 sold in the US needs a neutral wire (WS-USC03/04); the no-neutral model is EU-only", () => {
    const p = defaultCatalog.products.find((x) => x.id === "aqara-wall-switch-us")!;
    expect(p.requiresNeutral).toBe(true);
    expect(p.name).not.toMatch(/no neutral/i);
  });

  it("lists the Leviton D36HD (D26HD is discontinued) with neutral, 3-way, Wi-Fi", () => {
    expect(defaultCatalog.products.find((x) => x.id === "leviton-d26hd")).toBeUndefined();
    const p = defaultCatalog.products.find((x) => x.id === "leviton-d36hd")!;
    expect(p).toMatchObject({ requiresNeutral: true, supportsThreeWay: true, lastVerified: "2026-12-01" });
    expect(p.protocols).toContain("wifi");
  });

  it("a US home with no neutral wire can get a plain on/off ceiling-light switch (Lutron PD-5WS-DV)", () => {
    const r = plan(oneRoom([{ needId: "ceiling-light-onoff", installPreference: "permanent" }], { hasNeutral: false }), "home-assistant");
    expect(r.offerings.map((o) => o.productId)).toContain("lutron-caseta-pd5wsdv");
    expect(r.offerings.every((o) => !o.requiresNeutral)).toBe(true);
  });

  it("verified products carry a manufacturer datasheet link that reaches the plan", () => {
    const p = defaultCatalog.products.find((x) => x.id === "lutron-caseta-pd6wcl")!;
    expect(p.datasheet).toMatch(/^https:\/\/(assets|support)\.lutron\.com\//);
    const r = plan(oneRoom([{ needId: "dimmable-ceiling-light", installPreference: "permanent" }], { hasNeutral: false }), "home-assistant");
    expect(r.offerings.find((o) => o.productId === "lutron-caseta-pd6wcl")!.datasheet).toBe(p.datasheet);
  });

  it("products the maker has stopped selling are flagged and never recommended", () => {
    const ids = ["ring-stick-up-cam-battery", "wiz-tunable-white-a19", "ikea-tradfri-e26"];
    for (const id of ids) {
      expect(defaultCatalog.products.find((x) => x.id === id)!.discontinued, id).toBe(true);
    }
    const homes = [
      oneRoom([{ needId: "outdoor-camera" }]),
      oneRoom([{ needId: "lamp-control" }]),
    ];
    for (const eco of ["apple-home", "google-home", "home-assistant"]) {
      for (const h of homes) {
        for (const o of plan(h, eco).offerings) expect(ids, `${eco} ${o.productId}`).not.toContain(o.productId);
      }
    }
  });
});
