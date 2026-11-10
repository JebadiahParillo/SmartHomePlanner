import { describe, expect, it } from "vitest";
import { plan } from "../src/plan";
import { catalogWith, oneRoom, product } from "./fixtures";

const plug = (id: string, tier: "budget" | "mid" | "premium", amount: number) =>
  product({ id, deviceClass: "smart-plug", protocols: ["wifi"], power: "plug", tier, price: { amount, currency: "USD", isExample: true } });

describe("offerings and totals", () => {
  const c = catalogWith([plug("b1", "budget", 10), plug("b2", "budget", 12), plug("m1", "mid", 20), plug("p1", "premium", 40), plug("p2", "premium", 35)]);
  const r = plan(oneRoom([{ needId: "lamp-control", quantity: 2 }]), "home-assistant", c);

  it("offers one per tier, cheapest first within a tier, ordered budget → premium", () => {
    expect(r.offerings.map((o) => o.productId)).toEqual(["b1", "m1", "p2"]);
  });

  it("marks exactly one offering as recommended (the cheapest compatible)", () => {
    expect(r.offerings.filter((o) => o.recommended).map((o) => o.productId)).toEqual(["b1"]);
  });

  it("multiplies by quantity and flags prices as examples", () => {
    expect(r.offerings[0]).toMatchObject({ unitPrice: 10, lineTotal: 20, priceIsExample: true });
    expect(r.totals.priceIsExample).toBe(true);
  });

  it("totals the low/high/recommended range per room and for the home", () => {
    expect(r.totals.rooms[0]).toMatchObject({ low: 20, high: 70, recommended: 20 });
    expect(r.totals.home).toEqual({ low: 20, high: 70, recommended: 20 });
  });

  it("fills to 3 offerings from the same tier when fewer tiers exist", () => {
    const only = catalogWith([plug("a", "budget", 1), plug("b", "budget", 2), plug("c", "budget", 3), plug("d", "budget", 4)]);
    const r2 = plan(oneRoom([{ needId: "lamp-control" }]), "home-assistant", only);
    expect(r2.offerings.map((o) => o.productId)).toEqual(["a", "b", "c"]);
  });
});
