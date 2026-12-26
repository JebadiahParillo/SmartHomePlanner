import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { clearPriceCache, isLikelyMatch, livePrices, searchQueryFor } from "../src/prices";
import { amazon, resetAmazonThrottle, resetAmazonToken } from "../src/suppliers/amazon";
import { bestbuy } from "../src/suppliers/bestbuy";
import { ebay, resetEbayToken } from "../src/suppliers/ebay";
import { googleShopping } from "../src/suppliers/googleShopping";
import type { FetchLike } from "../src/types";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Fake fetch that routes by URL substring and records calls. */
function fakeFetch(routes: Record<string, () => Response>) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fn: FetchLike = async (url, init) => {
    calls.push({ url, init });
    const hit = Object.entries(routes).find(([k]) => url.includes(k));
    if (!hit) throw new Error(`unexpected fetch ${url}`);
    return hit[1]();
  };
  return { fn, calls };
}

const plug = { brand: "TP-Link", name: "TP-Link Tapo P125M Matter Mini Plug" };

beforeEach(() => {
  clearPriceCache();
  resetEbayToken();
  resetAmazonToken();
  resetAmazonThrottle();
});

describe("search helpers", () => {
  it("builds a query without parenthesised notes or a duplicated brand", () => {
    expect(searchQueryFor({ brand: "Lutron", name: "Lutron Caséta Smart Dimmer (PD-6WCL)" })).toBe("Lutron Caséta Smart Dimmer");
    expect(searchQueryFor({ brand: "Eve", name: "Energy" })).toBe("Eve Energy");
  });

  it("keeps listings that mention the brand and most key words", () => {
    expect(isLikelyMatch("TP-Link Tapo P125M Mini Smart Plug, Matter", plug)).toBe(true);
    expect(isLikelyMatch("Generic Matter plug P125M", plug)).toBe(false);
    expect(isLikelyMatch("TP-Link Deco Mesh Router", plug)).toBe(false);
  });
});

describe("isLikelyMatch, stricter", () => {
  const echo = { brand: "Amazon", name: "Echo Dot (5th Gen)" };
  const zen76 = { brand: "Zooz", name: "Zooz ZEN76 S2 Z-Wave Dimmer" };
  it("needs every model number in the title, not just half the words", () => {
    expect(isLikelyMatch("Zooz ZEN77 V3.0 Z-Wave Plus 700 Series S2 Smart Dimmer", zen76)).toBe(false);
    expect(isLikelyMatch("Zooz ZEN76 S2 Z-Wave Dimmer Switch", zen76)).toBe(true);
  });
  it("rejects bundles, kids editions, mounts and refurbished units the product name doesn't mention", () => {
    expect(isLikelyMatch("Amazon Echo Dot Kids", echo)).toBe(false);
    expect(isLikelyMatch("Amazon Echo Dot 5th Gen Wall Mount", echo)).toBe(false);
    expect(isLikelyMatch("Amazon Echo Dot 5th Gen 3-pack bundle", echo)).toBe(false);
    expect(isLikelyMatch("Amazon Echo Dot 5th Gen Refurbished", echo)).toBe(false);
    expect(isLikelyMatch("Amazon Echo Dot 5th Gen Smart Speaker", echo)).toBe(true);
  });
  it("allows an excluded word when the product name itself has it", () => {
    expect(isLikelyMatch("Lutron Caseta Smart Dimmer & Remote Kit", { brand: "Lutron", name: "Caseta Dimmer Kit" })).toBe(true);
  });
});

describe("Best Buy adapter", () => {
  it("ANDs keyword terms, sends the key as apiKey, and maps products", async () => {
    const { fn, calls } = fakeFetch({
      "api.bestbuy.com": () =>
        json({ products: [{ sku: 1, name: "TP-Link Tapo P125M Matter Mini Plug", salePrice: 14.99, url: "https://bestbuy.example/1", onlineAvailability: true }] }),
    });
    const offers = await bestbuy.search("TP-Link Tapo P125M", { BESTBUY_API_KEY: "k" }, fn);
    expect(calls[0]!.url).toContain("/v1/products(search=TP-Link&search=Tapo&search=P125M)?");
    expect(calls[0]!.url).toContain("apiKey=k");
    expect(offers).toEqual([
      expect.objectContaining({ supplier: "bestbuy", price: 14.99, url: "https://bestbuy.example/1", inStock: true }),
    ]);
  });

  it("throws on HTTP errors", async () => {
    const { fn } = fakeFetch({ "api.bestbuy.com": () => new Response("Forbidden", { status: 403 }) });
    await expect(bestbuy.search("x", { BESTBUY_API_KEY: "bad" }, fn)).rejects.toThrow(/HTTP 403/);
  });
});

describe("eBay adapter", () => {
  const env = { EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "secret" };
  const routes = {
    "/identity/v1/oauth2/token": () => json({ access_token: "tok", expires_in: 7200 }),
    "/buy/browse/v1/item_summary/search": () =>
      json({ itemSummaries: [{ title: "TP-Link Tapo P125M", price: { value: "12.50", currency: "USD" }, itemWebUrl: "https://ebay.example/i", condition: "New" }] }),
  };

  it("gets a client-credentials token, then searches with it", async () => {
    const { fn, calls } = fakeFetch(routes);
    const offers = await ebay.search("TP-Link Tapo P125M", env, fn);
    expect(calls[0]!.init?.method).toBe("POST");
    expect(String(calls[0]!.init?.body)).toContain("grant_type=client_credentials");
    expect((calls[0]!.init?.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from("id:secret").toString("base64")}`);
    expect((calls[1]!.init?.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect(offers[0]).toMatchObject({ supplier: "ebay", price: 12.5, currency: "USD" });
  });

  it("reuses the cached token", async () => {
    const { fn, calls } = fakeFetch(routes);
    await ebay.search("a", env, fn);
    await ebay.search("b", env, fn);
    expect(calls.filter((c) => c.url.includes("oauth2/token"))).toHaveLength(1);
  });

  it("uses the sandbox host when EBAY_ENV=sandbox", async () => {
    const { fn, calls } = fakeFetch(routes);
    await ebay.search("a", { ...env, EBAY_ENV: "sandbox" }, fn);
    expect(calls.every((c) => c.url.startsWith("https://api.sandbox.ebay.com"))).toBe(true);
  });
});

describe("Amazon Creators API adapter", () => {
  const env = { AMAZON_CREATORS_CLIENT_ID: "cid", AMAZON_CREATORS_CLIENT_SECRET: "cs", AMAZON_PARTNER_TAG: "tag-20" };
  const item = {
    asin: "B0TEST",
    detailPageURL: "https://www.amazon.com/dp/B0TEST?tag=tag-20",
    itemInfo: { title: { displayValue: "TP-Link Tapo P125M Matter Plug" } },
    offersV2: { listings: [{ price: { money: { amount: 11.99, currency: "USD" } } }] },
  };

  it("requests a token with JSON body and searches with partner tag and marketplace header", async () => {
    const { fn, calls } = fakeFetch({
      "api.amazon.com/auth/o2/token": () => json({ access_token: "Atc|x", expires_in: 3600 }),
      "creatorsapi.amazon/catalog/v1/searchItems": () => json({ searchResult: { items: [item] } }),
    });
    const offers = await amazon.search("TP-Link Tapo P125M", env, fn);
    expect(JSON.parse(String(calls[0]!.init?.body))).toMatchObject({ grant_type: "client_credentials", scope: "creatorsapi::default" });
    const headers = calls[1]!.init?.headers as Record<string, string>;
    expect(headers["x-marketplace"]).toBe("www.amazon.com");
    expect(JSON.parse(String(calls[1]!.init?.body))).toMatchObject({ partnerTag: "tag-20", keywords: "TP-Link Tapo P125M" });
    expect(offers).toEqual([expect.objectContaining({ supplier: "amazon", price: 11.99, url: item.detailPageURL })]);
  });

  it("accepts the itemsResult wrapper and skips items with no price", async () => {
    const { fn } = fakeFetch({
      "auth/o2/token": () => json({ access_token: "t", expires_in: 3600 }),
      searchItems: () => json({ itemsResult: { items: [item, { ...item, asin: "B0NOPRICE", offersV2: undefined }] } }),
    });
    const offers = await amazon.search("q", env, fn);
    expect(offers.map((o) => o.price)).toEqual([11.99]);
  });

  it("is not configured without a partner tag", () => {
    expect(amazon.isConfigured({ ...env, AMAZON_PARTNER_TAG: "" })).toBe(false);
  });
});

describe("Google Shopping (SerpApi) adapter", () => {
  it("sends engine, q, gl and api_key, and maps store, price and link", async () => {
    const { fn, calls } = fakeFetch({
      "serpapi.com/search.json": () =>
        json({
          shopping_results: [
            { title: "TP-Link Tapo P125M", source: "Best Buy", price: "$12.99", extracted_price: 12.99, product_link: "https://g.example/1", thumbnail: "t" },
            { title: "No price", source: "X", product_link: "https://g.example/2" },
          ],
        }),
    });
    const offers = await googleShopping.search("TP-Link Tapo P125M", { SERPAPI_KEY: "sk" }, fn);
    const url = new URL(calls[0]!.url);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ engine: "google_shopping", q: "TP-Link Tapo P125M", gl: "us", api_key: "sk" });
    expect(offers).toEqual([
      expect.objectContaining({ supplier: "google-shopping", price: 12.99, seller: "Best Buy", url: "https://g.example/1" }),
    ]);
  });

  it("prefers a direct store link when the result has one", async () => {
    const { fn } = fakeFetch({
      "serpapi.com": () =>
        json({
          shopping_results: [
            { title: "TP-Link Tapo P125M", source: "Best Buy", extracted_price: 12.99, product_link: "https://g.example/1", link: "https://store.example/p125m" },
          ],
        }),
    });
    const offers = await googleShopping.search("q", { SERPAPI_KEY: "sk" }, fn);
    expect(offers[0]).toMatchObject({ url: "https://store.example/p125m" });
  });

  it("surfaces SerpApi's error message", async () => {
    const { fn } = fakeFetch({ "serpapi.com": () => json({ error: "Invalid API key." }, 401) });
    await expect(googleShopping.search("q", { SERPAPI_KEY: "bad" }, fn)).rejects.toThrow(/Invalid API key/);
  });
});

describe("livePrices", () => {
  it("reports unconfigured suppliers with a setup link and never calls them", async () => {
    const fn = vi.fn<FetchLike>();
    const { results } = await livePrices(plug, {}, fn);
    expect(results.map((r) => r.status)).toEqual(["not-configured", "not-configured", "not-configured", "not-configured"]);
    expect(fn).not.toHaveBeenCalled();
  });

  it("filters loose matches and packs, sorts by price, caches, and isolates supplier errors", async () => {
    const { fn, calls } = fakeFetch({
      "api.bestbuy.com": () =>
        json({
          products: [
            { sku: 1, name: "TP-Link Tapo P125M Matter Mini Plug 2-pack", salePrice: 24.99, url: "u1" },
            { sku: 2, name: "TP-Link Tapo P125M Matter Mini Plug", salePrice: 12.99, url: "u2" },
            { sku: 3, name: "Outlet cover plate", salePrice: 2.99, url: "u3" },
          ],
        }),
      "/identity/v1/oauth2/token": () => new Response("bad creds", { status: 401 }),
    });
    const env = { BESTBUY_API_KEY: "k", EBAY_CLIENT_ID: "id", EBAY_CLIENT_SECRET: "s" };
    const first = await livePrices(plug, env, fn);
    const bb = first.results.find((r) => r.supplier === "bestbuy")!;
    expect(bb.status === "ok" && bb.offers.map((o) => o.url)).toEqual(["u2"]); // the 2-pack is no longer a match: its price is not one unit's
    expect(first.results.find((r) => r.supplier === "ebay")!.status).toBe("error");

    const second = await livePrices(plug, env, fn);
    const bb2 = second.results.find((r) => r.supplier === "bestbuy")!;
    expect(bb2.status === "ok" && bb2.cached).toBe(true);
    expect(calls.filter((c) => c.url.includes("bestbuy"))).toHaveLength(1);
  });
});

describe("HTTP API", () => {
  it("lists supplier status without exposing keys", async () => {
    const res = await createApp({ BESTBUY_API_KEY: "super-secret" }).request("/api/suppliers");
    const text = await res.text();
    expect(text).not.toContain("super-secret");
    expect(JSON.parse(text)).toContainEqual(expect.objectContaining({ id: "bestbuy", configured: true }));
  });

  it("returns 404 for an unknown product and results for a known one", async () => {
    const app = createApp({});
    expect((await app.request("/api/prices/nope")).status).toBe(404);
    const body = (await (await app.request("/api/prices/tapo-p125m")).json()) as { query: string; results: unknown[] };
    expect(body.query).toBe("TP-Link Tapo P125M Matter Mini Plug");
    expect(body.results).toHaveLength(4);
  });
});
