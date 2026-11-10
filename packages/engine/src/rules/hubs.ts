import type { Hub } from "../schema";
import type { Route } from "./protocol";

/** A slot that cannot be served natively: any route's hub options would make it work. */
export interface HubDemand {
  slotId: string;
  routes: Route[];
}

/**
 * Hub rule: choose the smallest practical set of hubs so every demanding slot has at least one
 * working route. Greedy set cover: repeatedly pick the hub that unblocks the most remaining slots;
 * ties go to the hub listed earliest in the ecosystem/product preference order, then the cheaper hub.
 * Each hub is returned at most once.
 */
export function selectHubs(demands: HubDemand[], hubById: Map<string, Hub>): string[] {
  const covers = (hubId: string, d: HubDemand) => d.routes.some((r) => r.hubOptions.includes(hubId));
  const rank = (hubId: string) => {
    let best = Infinity;
    for (const d of demands)
      for (const r of d.routes) {
        const i = r.hubOptions.indexOf(hubId);
        if (i >= 0 && i < best) best = i;
      }
    return best;
  };

  let remaining = demands.filter((d) => d.routes.length > 0);
  const chosen: string[] = [];
  while (remaining.length) {
    const candidates = [...new Set(remaining.flatMap((d) => d.routes.flatMap((r) => r.hubOptions)))];
    const scored = candidates
      .map((id) => ({
        id,
        count: remaining.filter((d) => covers(id, d)).length,
        rank: rank(id),
        price: hubById.get(id)?.price.amount ?? Infinity,
      }))
      .sort((a, b) => b.count - a.count || a.rank - b.rank || a.price - b.price || a.id.localeCompare(b.id));
    const pick = scored[0];
    if (!pick || pick.count === 0) break;
    chosen.push(pick.id);
    remaining = remaining.filter((d) => !covers(pick.id, d));
  }
  return chosen;
}
