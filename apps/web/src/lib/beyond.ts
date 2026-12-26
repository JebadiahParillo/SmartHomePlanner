import { defaultCatalog, runningFacts, summarizeRunning, type PlanResult, type RunningFacts, type RunningSummary } from "@shp/engine";
import type { PickSummary } from "./picks";

const products = new Map(defaultCatalog.products.map((p) => [p.id, p]));

export interface BeyondRow {
  slotId: string;
  roomName: string;
  needLabel: string;
  productName: string;
  quantity: number;
  facts: RunningFacts;
}

export interface Beyond {
  rows: BeyondRow[];
  summary: RunningSummary;
}

/** What each picked device depends on or costs after purchase. Counts only: nothing here feeds the one-time total. */
export function beyondThePrice(result: PlanResult, summary: PickSummary): Beyond {
  const rows: BeyondRow[] = [];
  for (const slot of result.slots) {
    const pick = summary.picks.get(slot.id);
    const product = pick && products.get(pick.offering.productId);
    if (!pick || !product) continue;
    rows.push({
      slotId: slot.id,
      roomName: slot.roomName,
      needLabel: slot.needLabel,
      productName: pick.offering.name,
      quantity: slot.quantity,
      facts: runningFacts(product, pick.offering.protocolUsed),
    });
  }
  return { rows, summary: summarizeRunning(rows) };
}

/** For each pick that isn't local-first, a product for that slot that is (slotId → productId). Cheapest first. */
export function localSwaps(result: PlanResult, summary: PickSummary): Map<string, string> {
  const swaps = new Map<string, string>();
  for (const slot of result.slots) {
    const pick = summary.picks.get(slot.id);
    if (!pick) continue;
    const isLocal = (productId: string, protocol: Parameters<typeof runningFacts>[1]) => {
      const p = products.get(productId);
      return !!p && runningFacts(p, protocol).cloud.value === "local";
    };
    if (isLocal(pick.offering.productId, pick.offering.protocolUsed)) continue;
    const alt = result.offerings
      .filter((o) => o.slotId === slot.id && !o.needsExtraHub && isLocal(o.productId, o.protocolUsed))
      .sort((a, b) => a.unitPrice - b.unitPrice)[0];
    if (alt) swaps.set(slot.id, alt.productId);
  }
  return swaps;
}
