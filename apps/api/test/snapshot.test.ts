import { beforeEach, describe, expect, it } from "vitest";
import { clearPriceCache } from "../src/prices";
import { buildPriceSnapshot } from "../src/snapshot";
import type { FetchLike } from "../src/types";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const plug = { id: "tapo-p125m", brand: "TP-Link", name: "TP-Link Tapo P125M Matter Mini Plug" };
const bulb = { id: "wiz-a19", brand: "WiZ", name: "WiZ Tunable White A19" };
const old = { id: "old-thing", brand: "Acme", name: "Acme Old Plug", discontinued: true };
const now = new Date("2026-12-24T12:00:00Z");

beforeEach(() => clearPriceCache());

describe("buildPriceSnapshot", () => {
  it("keeps the cheapest matching single-unit listing per product (ignoring a cheaper-looking 2-pack), with store, link and date", async () => {
    const fetchImpl: FetchLike = async (url) => {
      if (url.includes("Tapo")) {
        return json({
          shopping_results: [
            { title: "TP-Link Tapo P125M Matter Mini Plug", extracted_price: 14.99, product_link: "https://a.example/1", source: "Walmart" },
            { title: "TP-Link Tapo P125M Matter Mini Plug 2-pack", extracted_price: 12.5, product_link: "https://a.example/2", source: "Best Buy" },
          ],
        });
      }
      return json({ shopping_results: [] });
    };
    const snap = await buildPriceSnapshot([plug, bulb], { SERPAPI_KEY: "k" }, fetchImpl, now);
    expect(snap.generatedAt).toBe("2026-12-24T12:00:00.000Z");
    expect(snap.source).toBe("Google Shopping via SerpApi");
    expect(snap.prices[plug.id]).toMatchObject({ amount: 14.99, seller: "Walmart", url: "https://a.example/1", retrievedAt: "2026-12-24" });
    expect(snap.prices[bulb.id]).toBeUndefined();
  });

  it("skips discontinued products and survives a failing search", async () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = async (url) => {
      calls.push(url);
      return json({ error: "rate limited" }, 429);
    };
    const snap = await buildPriceSnapshot([plug, old], { SERPAPI_KEY: "k" }, fetchImpl, now);
    expect(calls).toHaveLength(1);
    expect(snap.prices).toEqual({});
    expect(snap.failed).toEqual([plug.id]);
  });

  it("does not spend a search on products flagged priceSearch: false", async () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = async (url) => {
      calls.push(url);
      return json({ shopping_results: [] });
    };
    const checked = { ...plug, priceSearch: true };
    const unchecked = { ...bulb, priceSearch: false };
    await buildPriceSnapshot([checked, unchecked], { SERPAPI_KEY: "k" }, fetchImpl, now);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("Tapo");
  });

  it("refuses to run without a SerpApi key", async () => {
    await expect(buildPriceSnapshot([plug], {}, async () => json({}), now)).rejects.toThrow(/SERPAPI_KEY/);
  });
});
