import { describe, expect, it } from "vitest";
import { plan, sampleHome } from "@shp/engine";
import { choosePicks } from "./picks";
import { buyLink, searchUrl, shoppingList } from "./shopping";
import type { PriceSnapshot } from "./snapshot";
import { csvList, type ExportInput } from "./exports";

const result = plan(sampleHome, "home-assistant");
const snap = (prices: PriceSnapshot["prices"]): PriceSnapshot => ({ generatedAt: "2026-12-28T09:00:00Z", source: "SerpApi", prices });
const prod = { id: "p1", name: "Acme Bulb A19", brand: "Acme", datasheet: null as string | null };

describe("buyLink", () => {
  it("uses the refreshed listing first, and says whether it is a Google Shopping page", () => {
    const direct = buyLink(prod, snap({ p1: { amount: 9, url: "https://store.example/bulb", retrievedAt: "2026-12-28" } }));
    expect(direct).toMatchObject({ kind: "listing", url: "https://store.example/bulb" });
    expect(direct.note).toContain("2026-12-28");
    const google = buyLink(prod, snap({ p1: { amount: 9, url: "https://www.google.com/shopping/product/1", retrievedAt: "2026-12-28" } }));
    expect(google.kind).toBe("listing");
    expect(google.label).toMatch(/Google Shopping/);
  });

  it("falls back to the maker page, then to a store search, and always has a link", () => {
    expect(buyLink({ ...prod, datasheet: "https://acme.example/bulb" }, null)).toMatchObject({ kind: "maker", url: "https://acme.example/bulb" });
    const s = buyLink(prod, null);
    expect(s.kind).toBe("search");
    expect(s.url).toBe(searchUrl("Acme Bulb A19"));
    expect(s.note).toMatch(/no store listing yet/i);
  });

  it("ignores a listing link that is not http(s)", () => {
    expect(buyLink(prod, snap({ p1: { amount: 9, url: "javascript:alert(1)", retrievedAt: "2026-12-28" } })).kind).toBe("search");
  });

  it("adds no affiliate or tracking parameters to a search link", () => {
    expect(searchUrl("Acme Bulb")).toBe("https://www.google.com/search?tbm=shop&q=Acme%20Bulb");
  });
});

describe("shoppingList", () => {
  const summary = choosePicks(result, 1, {}, {});

  it("has one row per item to buy, each with a link, grouped by room", () => {
    const list = shoppingList(result, summary, null, {}, {});
    const rows = list.rooms.flatMap((r) => r.rows);
    expect(rows.length).toBe(summary.picks.size);
    for (const r of rows) {
      expect(r.link.url).toMatch(/^https?:\/\//);
      expect(r.priceNote).toMatch(/example price/i);
    }
    expect(list.hubs.length).toBe(summary.hubs.length);
    for (const h of list.hubs) expect(h.link.url).toMatch(/^https?:\/\//);
  });

  it("uses the store listing for a product that has one and says it is a store price", () => {
    const first = [...summary.picks.values()][0]!;
    const id = first.offering.productId;
    const s = snap({ [id]: { amount: 10, url: "https://store.example/x", retrievedAt: "2026-12-28" } });
    const sum = choosePicks(result, 1, {}, {}, { [id]: 10 });
    const row = shoppingList(result, sum, s, {}, {}).rooms.flatMap((r) => r.rows).find((r) => r.productId === id)!;
    expect(row.link).toMatchObject({ kind: "listing", url: "https://store.example/x" });
    expect(row.priceNote).toMatch(/store price/i);
  });

  it("leaves out items you already own, marks bought and later items", () => {
    const slot = result.slots[0]!;
    const list = shoppingList(result, summary, null, { [slot.id]: "bought" }, { [slot.id]: "later" });
    const row = list.rooms.flatMap((r) => r.rows).find((r) => r.slotId === slot.id)!;
    expect(row.bought).toBe(true);
    expect(row.later).toBe(true);
    const owned = structuredClone(summary);
    const p = owned.picks.get(slot.id)!;
    p.ownedQuantity = slot.quantity;
    expect(shoppingList(result, owned, null, {}, {}).rooms.flatMap((r) => r.rows).some((r) => r.slotId === slot.id)).toBe(false);
  });
});

describe("CSV carries the links", () => {
  it("adds a buy link and its type to every item row", () => {
    const summary = choosePicks(result, 1, {}, {});
    const i: ExportInput = { home: sampleHome, ecosystemId: "home-assistant", tier: 1, fewestHubs: true, overrides: {}, result, summary };
    const rows = csvList(i).trim().split("\r\n");
    expect(rows[0]).toMatch(/,Buy link,Link type$/);
    expect(rows[1]).toMatch(/https:\/\/www\.google\.com\/search\?tbm=shop/);
    expect(rows[1]).toMatch(/Store search$/);
  });
});
