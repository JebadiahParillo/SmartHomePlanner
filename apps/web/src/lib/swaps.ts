import { defaultCatalog, suggestSwap } from "@shp/engine";

export interface SwapNotice {
  slotId: string;
  oldId: string;
  oldName: string;
  swapId: string | null;
  swapName: string | null;
  why: string;
}

/**
 * Picks the user made that are now discontinued. The planner no longer offers them, so each one
 * is listed here with the closest replacement, instead of the pick quietly changing.
 */
export function discontinuedPicks(overrides: Record<string, string>, ecosystemId: string): SwapNotice[] {
  const out: SwapNotice[] = [];
  for (const [slotId, productId] of Object.entries(overrides)) {
    const old = defaultCatalog.products.find((p) => p.id === productId);
    if (!old?.discontinued) continue;
    const s = suggestSwap(productId, ecosystemId);
    out.push({
      slotId,
      oldId: old.id,
      oldName: old.name,
      swapId: s?.to.id ?? null,
      swapName: s?.to.name ?? null,
      why: s?.why ?? "No other product in the catalog fits this slot and ecosystem.",
    });
  }
  return out;
}
