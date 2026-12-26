import { defaultCatalog, plan, type Home } from "@shp/engine";
import { applyBans, NO_BANS, type Bans } from "./expert";
import { choosePicks, type PickSummary } from "./picks";

export interface HubVariant {
  hubs: number;
  hubNames: string[];
  /** Everything you'd buy: devices plus hubs, exactly what the plan shows when you pick this. */
  total: number;
}

export interface HubVariants {
  hubLight: HubVariant;
  cheapest: HubVariant;
  /** "Cheapest" only when it really costs less than the hub-light plan. */
  cheapestLabel: "Cheapest" | "Lowest device prices";
  explanation: string;
}

const round = (n: number) => Math.round(n * 100) / 100;
const plural = (n: number) => `${n} hub${n === 1 ? "" : "s"}`;

/**
 * The picks for a home under one hub choice. The plan page, share links and the comparison card all
 * use this, so a total on the card is the total you get after tapping it.
 * `fewestHubs`: plan with the fewest hubs. Otherwise: the lowest-priced device in every slot.
 */
export function picksFor(
  home: Home,
  ecosystemId: string,
  fewestHubs: boolean,
  tierPref: number,
  overrides: Record<string, string>,
  livePrices: Record<string, number>,
  storePrices: Record<string, number>,
  bans: Bans = NO_BANS,
  secondEcosystemId?: string | null,
): PickSummary {
  const result = plan(home, ecosystemId, applyBans(defaultCatalog, bans), { fewestHubs, ...(secondEcosystemId ? { secondEcosystemId } : {}) });
  return choosePicks(result, tierPref, overrides, livePrices, storePrices, !fewestHubs);
}

const variant = (s: PickSummary): HubVariant => ({ hubs: s.hubs.length, hubNames: s.hubs.map((h) => h.name), total: s.total });

/** Both ways to buy the same home, priced like the plan page prices them (before any manual picks). */
export function hubVariants(
  home: Home,
  ecosystemId: string,
  tierPref: number,
  livePrices: Record<string, number>,
  storePrices: Record<string, number>,
  bans: Bans = NO_BANS,
  secondEcosystemId?: string | null,
): HubVariants {
  const hubLight = variant(picksFor(home, ecosystemId, true, tierPref, {}, livePrices, storePrices, bans, secondEcosystemId));
  const cheapest = variant(picksFor(home, ecosystemId, false, tierPref, {}, livePrices, storePrices, bans, secondEcosystemId));
  const cheaper = cheapest.total < hubLight.total;
  const explanation = cheaper
    ? `Hub-light buys ${plural(hubLight.hubs)} and keeps setup simple. Cheapest saves about $${round(hubLight.total - cheapest.total)} by taking the lowest-priced device everywhere, but needs ${plural(cheapest.hubs)}.`
    : `Hub-light is also the cheapest way to buy this home, so there is nothing to trade off. The other choice takes the lowest-priced device everywhere, which needs ${plural(cheapest.hubs)} and costs more once hubs are counted.`;
  return { hubLight, cheapest, cheapestLabel: cheaper ? "Cheapest" : "Lowest device prices", explanation };
}
