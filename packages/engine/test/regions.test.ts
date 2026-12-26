import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { defaultCatalog, validateCatalogReferences } from "../src/catalog";
import { regionCoverage, REGIONS, regionName } from "../src/regions";
import { catalogWith, oneRoom, product } from "./fixtures";

// Hubs are listed for every region here so only the product list decides what is offered.
const everywhere = (products: ReturnType<typeof product>[]) => ({ ...catalogWith(products), hubs: defaultCatalog.hubs.map((h) => ({ ...h, regions: ["US", "UK", "EU", "CA"] as ("US" | "UK" | "EU" | "CA")[] })) });
const plug = { needId: "lamp-control" };
const us = product({ id: "us-plug", deviceClass: "smart-plug" });
const uk = product({ id: "uk-plug", deviceClass: "smart-plug", regions: ["UK"], datasheet: "https://example.com/uk.pdf" });
const both = product({ id: "both-plug", deviceClass: "smart-plug", regions: ["US", "UK"], datasheet: "https://example.com/b.pdf" });

describe("regions", () => {
  it("plans for the US by default and never offers a UK-only product there", () => {
    const r = plan(oneRoom([plug]), "apple-home", catalogWith([us, uk]));
    expect(r.offerings.map((o) => o.productId)).toEqual(["us-plug"]);
    expect(r.region).toBe("US");
  });

  it("never offers a US-only product for the UK", () => {
    const r = plan(oneRoom([plug]), "apple-home", everywhere([us, uk]), { region: "UK" });
    expect(r.offerings.map((o) => o.productId)).toEqual(["uk-plug"]);
    expect(r.region).toBe("UK");
  });

  it("offers a product listed for both regions in each", () => {
    for (const region of ["US", "UK"] as const) {
      const r = plan(oneRoom([plug]), "apple-home", everywhere([both]), { region });
      expect(r.offerings.map((o) => o.productId)).toEqual(["both-plug"]);
    }
  });

  it("recommends nothing, and says so, where no product is listed for the region", () => {
    const r = plan(oneRoom([plug]), "apple-home", catalogWith([us]), { region: "EU" });
    expect(r.offerings).toEqual([]);
    expect(r.warnings.length).toBeGreaterThan(0);
  });

  it("hides hubs that are not listed for the region", () => {
    const c = { ...defaultCatalog, hubs: defaultCatalog.hubs.map((h) => ({ ...h, regions: ["US" as const] })) };
    const r = plan(oneRoom([plug]), "apple-home", { ...c, products: [uk] }, { region: "UK" });
    expect(r.requiredHubs).toEqual([]);
  });

  it("counts products per region and flags regions with none", () => {
    const rows = regionCoverage(catalogWith([us, both]));
    expect(rows.find((r) => r.id === "US")!.products).toBe(2);
    expect(rows.find((r) => r.id === "UK")!.products).toBe(1);
    expect(rows.find((r) => r.id === "EU")!.products).toBe(0);
  });

  it("every region has a name and at least one plain difference to check", () => {
    for (const r of REGIONS) {
      expect(regionName(r.id)).toBe(r.name);
      expect(r.differences.length).toBeGreaterThan(0);
    }
  });

  it("the shipped catalog is US-only: no product or hub claims another region", () => {
    for (const x of [...defaultCatalog.products, ...defaultCatalog.hubs]) expect(x.regions).toEqual(["US"]);
  });

  describe("catalog checks", () => {
    it("rejects a non-US product with no datasheet source", () => {
      const bad = product({ id: "bad", deviceClass: "smart-plug", regions: ["UK"] });
      expect(validateCatalogReferences(catalogWith([bad])).join("\n")).toContain("product bad: listed for UK needs a datasheet");
    });
    it("rejects a product with no region", () => {
      const bad = product({ id: "none", deviceClass: "smart-plug", regions: [] });
      expect(validateCatalogReferences(catalogWith([bad])).join("\n")).toContain("product none: lists no region");
    });
    it("accepts a sourced non-US product", () => {
      expect(validateCatalogReferences(catalogWith([uk])).filter((p) => p.includes("uk-plug"))).toEqual([]);
    });
  });
});
