import { describe, expect, it } from "vitest";
import { defaultCatalog } from "../src/catalog";
import { Product } from "../src/schema";
import { matterReadiness } from "../src/matter";
import { product } from "./fixtures";

describe("matterReadiness", () => {
  it("says 'claims Matter, unverified' for a Matter radio with no maker data, and invents no version", () => {
    for (const p of ["matter-wifi", "thread"] as const) {
      const m = matterReadiness(product({ id: "a", deviceClass: "x", protocols: [p] }));
      expect(m).toMatchObject({ status: "claimed", basis: "unchecked", version: null, source: null, checked: null });
    }
  });

  it("records nothing for products with no Matter radio", () => {
    const m = matterReadiness(product({ id: "a", deviceClass: "x", protocols: ["zigbee"] }));
    expect(m).toMatchObject({ status: "not-recorded", basis: "unchecked", version: null });
  });

  it("uses maker data with its version, source and date", () => {
    const m = matterReadiness(
      product({
        id: "a",
        deviceClass: "x",
        protocols: ["wifi"],
        matter: { status: "via-update", version: "1.2", note: "Update in the maker's app", source: "https://example.com/matter", checked: "2026-12-20" },
      }),
    );
    expect(m).toMatchObject({ status: "via-update", basis: "maker", version: "1.2", source: "https://example.com/matter", checked: "2026-12-20" });
  });

  it("always tells the buyer to check firmware before pairing", () => {
    for (const p of defaultCatalog.products) expect(matterReadiness(p).firmwareAdvice).toMatch(/firmware/i);
  });

  it("rejects a Matter fact with no source or date", () => {
    const base = { ...defaultCatalog.products[0] };
    expect(Product.safeParse({ ...base, matter: { status: "native" } }).success).toBe(false);
  });

  it("the shipped catalog has no maker-checked Matter fact without a source and date", () => {
    for (const p of defaultCatalog.products) {
      const m = matterReadiness(p);
      if (m.basis === "maker") {
        expect(m.source).toMatch(/^https:/);
        expect(m.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });
});
