import { describe, expect, it } from "vitest";
import { plan, sampleHome, type Offering } from "@shp/engine";
import { compareOffers, MAX_COMPARE, toggleCompare } from "./compare";

const result = plan(sampleHome, "home-assistant");
const slotWithChoices = result.slots.find((s) => result.offerings.filter((o) => o.slotId === s.id).length >= 2)!;
const offers = result.offerings.filter((o) => o.slotId === slotWithChoices.id);

describe("compareOffers", () => {
  it("makes one column per product and a row per spec", () => {
    const t = compareOffers(offers.slice(0, 2));
    expect(t.columns.map((c) => c.productId)).toEqual(offers.slice(0, 2).map((o) => o.productId));
    for (const row of t.rows) expect(row.cells).toHaveLength(2);
    expect(t.rows.map((r) => r.label)).toEqual(
      expect.arrayContaining(["Price", "Connects with", "Needs a hub", "Power", "Neutral wire", "3-way", "Last checked"]),
    );
  });

  it("fills cells from the offering's own fields", () => {
    const o = offers[0]!;
    const t = compareOffers([o]);
    const price = t.rows.find((r) => r.label === "Price")!.cells[0]!;
    expect(price.text).toContain(String(Math.trunc(o.unitPrice)));
    const neutral = t.rows.find((r) => r.label === "Neutral wire")!.cells[0]!;
    expect(neutral.text).toBe(o.requiresNeutral ? "Required" : "Not needed");
  });

  it("marks specs as unverified when the product has no datasheet", () => {
    const base = offers[0]!;
    const unchecked: Offering = { ...base, datasheet: null };
    const checked: Offering = { ...base, datasheet: "https://example.com/spec" };
    const t = compareOffers([unchecked, checked]);
    const specRows = t.rows.filter((r) => r.kind === "spec");
    expect(specRows.length).toBeGreaterThan(0);
    for (const r of specRows) {
      expect(r.cells[0]!.verified).toBe(false);
      expect(r.cells[1]!.verified).toBe(true);
    }
    expect(t.columns[0]!.verified).toBe(false);
    expect(t.columns[1]!.datasheet).toBe("https://example.com/spec");
  });

  it("never marks the example price as a verified fact", () => {
    const o: Offering = { ...offers[0]!, datasheet: "https://example.com/spec", priceIsExample: true };
    const price = compareOffers([o]).rows.find((r) => r.label === "Price")!.cells[0]!;
    expect(price.verified).toBe(false);
    expect(price.note).toMatch(/example/i);
  });

  it("flags the cells that differ between products", () => {
    const a = offers[0]!;
    const b: Offering = { ...a, productId: "x", requiresNeutral: !a.requiresNeutral };
    const t = compareOffers([a, b]);
    expect(t.rows.find((r) => r.label === "Neutral wire")!.differs).toBe(true);
    expect(t.rows.find((r) => r.label === "Power")!.differs).toBe(false);
  });
});

describe("toggleCompare", () => {
  it("adds, removes, and stops at the limit", () => {
    expect(MAX_COMPARE).toBe(3);
    let s: string[] = [];
    s = toggleCompare(s, "a");
    s = toggleCompare(s, "b");
    s = toggleCompare(s, "c");
    expect(s).toEqual(["a", "b", "c"]);
    expect(toggleCompare(s, "d")).toEqual(["a", "b", "c"]);
    expect(toggleCompare(s, "b")).toEqual(["a", "c"]);
  });
});
