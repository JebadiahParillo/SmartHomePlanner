import type { PlanResult } from "@shp/engine";
import type { PickSummary } from "./picks";
import { phaseOf, type Phases } from "./phases";
import { statusOf, type Progress } from "./progress";
import type { PriceSnapshot } from "./snapshot";

/** "listing" is a refreshed store page, "maker" the maker's own page (not a store), "search" a store search. */
export type LinkKind = "listing" | "maker" | "search";

export interface BuyLink {
  url: string;
  kind: LinkKind;
  /** Short link text that says what the link is. */
  label: string;
  /** One line under the price: where the price and link came from. */
  note: string;
}

/** Store search by product name. No affiliate or tracking parameters. */
export const searchUrl = (name: string) => `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(name)}`;

const isWeb = (u: unknown): u is string => typeof u === "string" && /^https?:\/\//i.test(u);

/** The best link for a product: refreshed listing, else the maker's page, else a store search. */
export function buyLink(item: { id: string; name: string; datasheet?: string | null }, snapshot: PriceSnapshot | null): BuyLink {
  const p = snapshot?.prices[item.id];
  if (snapshot && p && isWeb(p.url)) {
    const google = /^https?:\/\/(www\.)?google\./.test(p.url);
    const date = p.retrievedAt;
    return google
      ? { url: p.url, kind: "listing", label: "Buy: Google Shopping", note: `Store price from ${date}, a keyword match: check the listing is the right product` }
      : { url: p.url, kind: "listing", label: "Buy: store listing", note: `Store price from ${date}, a keyword match: check the listing is the right product` };
  }
  if (isWeb(item.datasheet)) return { url: item.datasheet, kind: "maker", label: "Maker's page (not a store)", note: "Example price, no store listing yet" };
  return { url: searchUrl(item.name), kind: "search", label: "Search stores", note: "Example price, no store listing yet" };
}

export const LINK_TYPE: Record<LinkKind, string> = { listing: "Store listing", maker: "Maker page", search: "Store search" };

export interface ShopRow {
  key: string;
  slotId: string | null;
  productId: string;
  name: string;
  brand: string;
  /** How many to buy, after the ones you own. */
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  priceNote: string;
  link: BuyLink;
  bought: boolean;
  later: boolean;
}

export interface ShoppingList {
  hubs: ShopRow[];
  rooms: Array<{ roomId: string; roomName: string; rows: ShopRow[] }>;
}

/** One row per thing to buy, with a link on each. Owned items and hubs that are another pick are left out. */
export function shoppingList(result: PlanResult, summary: PickSummary, snapshot: PriceSnapshot | null, progress: Progress, phases: Phases): ShoppingList {
  const hubs: ShopRow[] = summary.hubs
    .filter((h) => !h.owned && !h.coveredBy)
    .map((h) => {
      const link = buyLink({ id: h.hubId, name: h.name }, snapshot);
      const store = !!snapshot?.prices[h.hubId];
      return { key: `hub:${h.hubId}`, slotId: null, productId: h.hubId, name: h.name, brand: "", quantity: 1, unitPrice: h.price, lineTotal: h.price, priceNote: store ? link.note : "Example price, no store listing yet", link, bought: false, later: false };
    });
  const rooms = summary.rooms.map((r) => {
    const rows: ShopRow[] = [];
    for (const s of result.slots.filter((x) => x.roomId === r.roomId)) {
      const p = summary.picks.get(s.id);
      if (!p) continue;
      const quantity = s.quantity - p.ownedQuantity;
      if (quantity <= 0) continue;
      const link = buyLink({ id: p.offering.productId, name: p.offering.name, datasheet: p.offering.datasheet }, snapshot);
      const priceNote = p.priceSource === "yours" ? "Your price" : p.priceSource === "store" ? link.note : "Example price, no store listing yet";
      rows.push({
        key: s.id,
        slotId: s.id,
        productId: p.offering.productId,
        name: p.offering.name,
        brand: p.offering.brand,
        quantity,
        unitPrice: p.unitPrice,
        lineTotal: p.lineTotal,
        priceNote,
        link,
        bought: statusOf(progress, s.id) !== "to-buy",
        later: phaseOf(phases, s.id) === "later",
      });
    }
    return { roomId: r.roomId, roomName: r.roomName, rows };
  });
  return { hubs, rooms: rooms.filter((r) => r.rows.length) };
}
