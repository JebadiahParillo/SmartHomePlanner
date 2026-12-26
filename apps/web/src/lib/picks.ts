import { defaultCatalog, type Offering, type PlanResult, type Tier } from "@shp/engine";

export const TIERS: Tier[] = ["budget", "mid", "premium"];
const hubById = new Map(defaultCatalog.hubs.map((h) => [h.id, h]));

export interface Pick {
  slotId: string;
  offering: Offering;
  unitPrice: number;
  /** True when the unit price is not the catalog example. */
  live: boolean;
  /** "store" is from the scheduled price snapshot, "yours" is a price the user applied or typed in. */
  priceSource: "example" | "store" | "yours";
  lineTotal: number;
  /** How many of this slot's units the user already owns (free). */
  ownedQuantity: number;
}

export interface PickedHub {
  hubId: string;
  name: string;
  price: number;
  /** Not in the engine's recommended hub list; added because of the user's picks. */
  extra: boolean;
  /** The user already has it; `price` is 0. */
  owned: boolean;
  /** Name of a speaker or display in the picks that is this hub. It is bought once, so the hub's price here is 0. */
  coveredBy: string | null;
}

export interface PickSummary {
  picks: Map<string, Pick>;
  hubs: PickedHub[];
  rooms: Array<{ roomId: string; roomName: string; total: number }>;
  hubsTotal: number;
  total: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Choose one offering per slot from the user's budget preference and manual picks, then total it up.
 * - `tierPref` 0..2 nudges toward budget/mid/premium; offerings that add a hub are avoided unless picked manually.
 * - `overrides` maps slotId → productId the user clicked.
 * - `livePrices` maps productId → unit price the user applied from a supplier or typed in.
 * - `storePrices` maps productId → unit price from the scheduled snapshot; the user's own price wins over it.
 * - `lowestPrice` takes the lowest-priced offering in every slot, ignoring budget level and extra hubs.
 */
export function choosePicks(
  result: PlanResult,
  tierPref: number,
  overrides: Record<string, string>,
  livePrices: Record<string, number>,
  storePrices: Record<string, number> = {},
  lowestPrice = false,
): PickSummary {
  const picks = new Map<string, Pick>();
  for (const slot of result.slots) {
    const offers = result.offerings.filter((o) => o.slotId === slot.id);
    if (!offers.length) continue;
    const manual = offers.find((o) => o.productId === overrides[slot.id]);
    const chosen =
      manual ??
      [...offers].sort((a, b) => {
        const price = (o: Offering) => livePrices[o.productId] ?? storePrices[o.productId] ?? o.unitPrice;
        if (lowestPrice) return price(a) - price(b) || TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier);
        const score = (o: Offering) => Math.abs(TIERS.indexOf(o.tier) - tierPref) + (o.needsExtraHub ? 10 : 0);
        return score(a) - score(b) || a.unitPrice - b.unitPrice;
      })[0]!;
    const yours = livePrices[chosen.productId];
    const store = storePrices[chosen.productId];
    const unitPrice = yours ?? store ?? chosen.unitPrice;
    const priceSource = yours !== undefined ? "yours" : store !== undefined ? "store" : "example";
    picks.set(slot.id, {
      slotId: slot.id,
      offering: chosen,
      unitPrice,
      live: priceSource !== "example",
      priceSource,
      lineTotal: round(unitPrice * (slot.quantity - chosen.ownedQuantity)),
      ownedQuantity: chosen.ownedQuantity,
    });
  }

  const recommendedHubs = new Set(result.requiredHubs.map((h) => h.hubId));
  const hubIds = new Set<string>();
  for (const p of picks.values()) if (p.offering.via.kind === "hub") hubIds.add(p.offering.via.hubId);
  for (const p of picks.values()) if (p.offering.secondVia?.kind === "hub") hubIds.add(p.offering.secondVia.hubId);
  const hubs: PickedHub[] = [...hubIds].map((id) => {
    const h = hubById.get(id)!;
    const owned = result.ownedHubs.includes(id);
    const coveredBy = [...picks.values()].find((p) => p.offering.actsAsHub === id)?.offering.name ?? null;
    return { hubId: id, name: h.name, price: owned || coveredBy ? 0 : h.price.amount, extra: !recommendedHubs.has(id), owned, coveredBy };
  });

  const rooms = result.totals.rooms.map((r) => ({
    roomId: r.roomId,
    roomName: r.roomName,
    total: round(
      result.slots.filter((s) => s.roomId === r.roomId).reduce((sum, s) => sum + (picks.get(s.id)?.lineTotal ?? 0), 0),
    ),
  }));
  const hubsTotal = round(hubs.reduce((s, h) => s + h.price, 0));
  return { picks, hubs, rooms, hubsTotal, total: round(rooms.reduce((s, r) => s + r.total, 0) + hubsTotal) };
}
