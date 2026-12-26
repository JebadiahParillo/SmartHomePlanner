import { describe, expect, it } from "vitest";
import { defaultCatalog } from "@shp/engine";
import { regionScope } from "./regionScope";

describe("regionScope", () => {
  it("says the planner is for the United States only while no other region has products", () => {
    const s = regionScope(defaultCatalog);
    expect(s.covered).toEqual(["United States"]);
    expect(s.headline).toBe("Covers the United States only for now.");
    expect(s.notYet.map((r) => r.name)).toEqual(["United Kingdom", "European Union", "Canada"]);
  });

  it("gives every uncovered region its differences, and the reason none are offered", () => {
    const s = regionScope(defaultCatalog);
    for (const r of s.notYet) expect(r.differences.length).toBeGreaterThan(0);
    expect(s.why).toMatch(/voltage/i);
    expect(s.why).toMatch(/source/i);
  });

  it("names a second region once a product is listed for it", () => {
    const uk = { ...defaultCatalog.products[0]!, id: "uk", regions: ["UK" as const], datasheet: "https://example.com/d" };
    const s = regionScope({ ...defaultCatalog, products: [...defaultCatalog.products, uk] });
    expect(s.covered).toEqual(["United States", "United Kingdom"]);
    expect(s.headline).toBe("Covers the United States and the United Kingdom.");
    expect(s.notYet.map((r) => r.name)).not.toContain("United Kingdom");
  });
});
