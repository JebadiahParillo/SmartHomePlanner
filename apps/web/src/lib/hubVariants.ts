import { defaultCatalog, plan, type Home } from "@shp/engine";
import { choosePicks } from "./picks";

export interface HubVariant {
  hubs: number;
  hubNames: string[];
  /** Everything you'd buy: devices plus hubs. Sample prices, not quotes. */
  total: number;
}

export interface HubVariants {
  hubLight: HubVariant;
  cheapest: HubVariant;
  /** "Cheapest" only when it really costs less than the hub-light plan. */
  cheapestLabel: "Cheapest" | "Same price";
  explanation: string;
}

const hubName = new Map(defaultCatalog.hubs.map((h) => [h.id, h.name]));
const round = (n: number) => Math.round(n * 100) / 100;
const plural = (n: number) => `${n} hub${n === 1 ? "" : "s"}`;

/**
 * Two ways to buy the same home: with the fewest hubs, or with the lowest-priced device in every slot
 * even if that needs more hubs. Uses the example prices in the catalog.
 */
export function hubVariants(home: Home, ecosystemId: string, tierPref: number): HubVariants {
  const light = plan(home, ecosystemId, defaultCatalog, { fewestHubs: true });
  const picked = choosePicks(light, tierPref, {}, {});
  const hubLight: HubVariant = {
    hubs: picked.hubs.length,
    hubNames: picked.hubs.map((h) => h.name),
    total: picked.total,
  };

  const base = plan(home, ecosystemId, defaultCatalog);
  let devices = 0;
  const hubIds = new Set<string>();
  for (const slot of base.slots) {
    const offers = base.offerings.filter((o) => o.slotId === slot.id);
    if (!offers.length) continue;
    const cheapestOffer = [...offers].sort((a, b) => a.unitPrice - b.unitPrice)[0]!;
    devices += cheapestOffer.unitPrice * slot.quantity;
    if (cheapestOffer.via.kind === "hub") hubIds.add(cheapestOffer.via.hubId);
  }
  const hubCost = [...hubIds].reduce((s, id) => s + (defaultCatalog.hubs.find((h) => h.id === id)?.price.amount ?? 0), 0);
  const cheapest: HubVariant = {
    hubs: hubIds.size,
    hubNames: [...hubIds].map((id) => hubName.get(id) ?? id),
    total: round(devices + hubCost),
  };

  const cheaper = cheapest.total < hubLight.total;
  const explanation = cheaper
    ? `Hub-light buys ${plural(hubLight.hubs)} and keeps setup simple. Cheapest saves about $${round(hubLight.total - cheapest.total)} by taking the lowest-priced device everywhere, but needs ${plural(cheapest.hubs)}. Prices are examples.`
    : `Hub-light is also the cheapest way to buy this home, so there is nothing to trade off. Prices are examples.`;
  return { hubLight, cheapest, cheapestLabel: cheaper ? "Cheapest" : "Same price", explanation };
}
