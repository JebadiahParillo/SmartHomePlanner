import { describe, expect, it } from "vitest";
import { PRICE_MISMATCHES, storeCaption, withoutMismatches, type PriceSnapshot } from "./snapshot";

const snap: PriceSnapshot = {
  generatedAt: "2026-12-28T09:00:00.000Z",
  source: "Google Shopping via SerpApi",
  prices: { a: { amount: 9.99, seller: "Walmart", url: "https://example.com/a", retrievedAt: "2026-12-28" } },
};

describe("storeCaption", () => {
  it("names the source, seller and date, and links the listing", () => {
    expect(storeCaption(snap, "a")).toMatchObject({
      text: "Google Shopping via SerpApi · Walmart · 2026-12-28",
      url: "https://example.com/a",
    });
  });
  it("labels a Google Shopping page plainly and a store page as the listing", () => {
    const g: PriceSnapshot = { ...snap, prices: { g: { amount: 1, url: "https://www.google.com/search?ibp=oshop&q=x", retrievedAt: "2026-12-28" } } };
    expect(storeCaption(g, "g")!.linkLabel).toBe("see on Google Shopping");
    expect(storeCaption(snap, "a")!.linkLabel).toBe("see listing");
  });
  it("is null when there is no snapshot or no listing for the product", () => {
    expect(storeCaption(null, "a")).toBeNull();
    expect(storeCaption(snap, "b")).toBeNull();
  });
});

describe("withoutMismatches", () => {
  it("drops listed products so they fall back to example prices, and keeps the rest", () => {
    const [bad] = Object.keys(PRICE_MISMATCHES);
    const both: PriceSnapshot = { ...snap, prices: { ...snap.prices, [bad!]: { amount: 1, url: "https://example.com/b", retrievedAt: "2026-12-28" } } };
    const out = withoutMismatches(both);
    expect(out.prices[bad!]).toBeUndefined();
    expect(out.prices.a).toBeDefined();
  });
});
