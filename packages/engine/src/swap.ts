import { defaultCatalog } from "./catalog";
import type { Catalog, Product } from "./schema";
import { physicalCandidates } from "./rules/physical";
import { routesFor } from "./rules/protocol";

export interface Swap {
  from: Product;
  to: Product;
  /** Plain-language reason this one was chosen. */
  why: string;
}

/**
 * The closest replacement for a discontinued product in one ecosystem, or null when the product
 * is still sold, unknown, or has no replacement. A replacement is a product the planner itself would
 * offer for that slot: same device class and install type, no extra wiring needs, works with the ecosystem.
 * Closest means same tier first, then nearest price. Whether the old product is out of stock is not known.
 */
export function suggestSwap(productId: string, ecosystemId: string, catalog: Catalog = defaultCatalog): Swap | null {
  const from = catalog.products.find((p) => p.id === productId);
  const eco = catalog.ecosystems.find((e) => e.id === ecosystemId);
  const deviceClass = from && catalog.deviceClasses.find((d) => d.id === from.deviceClass);
  if (!from || !eco || !deviceClass || !from.discontinued) return null;

  const candidates = physicalCandidates(catalog.products, {
    deviceClass,
    installType: from.installType,
    // A product that needs no neutral must be replaced by one that needs none either.
    hasNeutral: from.requiresNeutral ? true : false,
    threeWay: from.supportsThreeWay,
  }).filter((p) => p.id !== from.id && routesFor(p, eco, catalog).length > 0);

  const rank = (p: Product) => [Number(p.tier !== from.tier), Math.abs(p.price.amount - from.price.amount)] as const;
  const to = [...candidates].sort((a, b) => rank(a)[0] - rank(b)[0] || rank(a)[1] - rank(b)[1])[0];
  if (!to) return null;

  const same = to.tier === from.tier ? `the same ${from.tier} tier` : `the closest tier available (${to.tier})`;
  return { from, to, why: `Same kind of device and install as ${from.name}, works with ${eco.name}, ${same}, nearest price.` };
}
