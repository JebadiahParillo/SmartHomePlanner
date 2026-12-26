import { describe, expect, it } from "vitest";
import { storeCaption, type PriceSnapshot } from "./snapshot";

const snap: PriceSnapshot = {
  generatedAt: "2026-12-28T09:00:00.000Z",
  source: "Google Shopping via SerpApi",
  prices: { a: { amount: 9.99, seller: "Walmart", url: "https://example.com/a", retrievedAt: "2026-12-28" } },
};

describe("storeCaption", () => {
  it("names the source, seller and date, and links the listing", () => {
    expect(storeCaption(snap, "a")).toEqual({
      text: "Google Shopping via SerpApi · Walmart · 2026-12-28",
      url: "https://example.com/a",
    });
  });
  it("is null when there is no snapshot or no listing for the product", () => {
    expect(storeCaption(null, "a")).toBeNull();
    expect(storeCaption(snap, "b")).toBeNull();
  });
});
