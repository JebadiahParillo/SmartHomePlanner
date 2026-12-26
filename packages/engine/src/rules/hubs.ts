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
export function selectHubs(demands: HubDemand[], hubById: Map<string, Hub>, opts: { fewest?: boolean } = {}): string[] {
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
  if (opts.fewest) {
    const exact = smallestCover(remaining, hubById, rank);
    if (exact) return exact;
  }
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

const MAX_EXACT_CANDIDATES = 16;

/**
 * Exact smallest set of hubs that covers every demand; among equally small sets, the cheapest,
 * then the one earliest in preference order. Returns null when there are too many candidate hubs
 * to search, so the caller falls back to the greedy answer.
 */
function smallestCover(demands: HubDemand[], hubById: Map<string, Hub>, rank: (id: string) => number): string[] | null {
  const candidates = [...new Set(demands.flatMap((d) => d.routes.flatMap((r) => r.hubOptions)))].sort();
  if (candidates.length > MAX_EXACT_CANDIDATES) return null;
  const covers = (set: string[], d: HubDemand) => d.routes.some((r) => r.hubOptions.some((h) => set.includes(h)));
  const price = (set: string[]) => set.reduce((s, id) => s + (hubById.get(id)?.price.amount ?? Infinity), 0);
  const score = (set: string[]) => set.reduce((s, id) => s + rank(id), 0);

  for (let size = 0; size <= candidates.length; size++) {
    let best: string[] | null = null;
    const walk = (start: number, set: string[]) => {
      if (set.length === size) {
        if (!demands.every((d) => covers(set, d))) return;
        if (!best || price(set) < price(best) || (price(set) === price(best) && score(set) < score(best))) best = [...set];
        return;
      }
      for (let i = start; i < candidates.length; i++) walk(i + 1, [...set, candidates[i]!]);
    };
    walk(0, []);
    if (best) return best;
  }
  return null;
}
