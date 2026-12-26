import { defaultCatalog, matterReadiness, type MatterReadiness, type MatterStatus, type PlanResult } from "@shp/engine";
import type { PickSummary } from "./picks";

const products = new Map(defaultCatalog.products.map((p) => [p.id, p]));

export interface MatterRow extends MatterReadiness {
  slotId: string;
  productName: string;
  roomName: string;
  quantity: number;
}

export interface MatterGroup {
  status: MatterStatus;
  title: string;
  rows: MatterRow[];
}

export interface MatterView {
  rows: MatterRow[];
  groups: MatterGroup[];
}

const TITLES: Record<MatterStatus, string> = {
  native: "Matter out of the box (maker's page)",
  "via-update": "Matter after a firmware update (maker's page)",
  "via-bridge": "Matter only through a bridge (maker's page)",
  none: "No Matter, says the maker",
  claimed: "Claims Matter or Thread, unverified",
  "not-recorded": "No Matter support recorded",
};
const ORDER: MatterStatus[] = ["native", "via-update", "via-bridge", "none", "claimed", "not-recorded"];

/** Matter status for each pick in the plan. No money here, so the one-time total is untouched. */
export function matterView(result: PlanResult, summary: PickSummary): MatterView {
  const rows: MatterRow[] = [];
  for (const slot of result.slots) {
    const pick = summary.picks.get(slot.id);
    const product = pick && products.get(pick.offering.productId);
    if (!pick || !product) continue;
    rows.push({ ...matterReadiness(product), slotId: slot.id, productName: pick.offering.name, roomName: slot.roomName, quantity: slot.quantity });
  }
  const groups = ORDER.map((status) => ({ status, title: TITLES[status], rows: rows.filter((r) => r.status === status) })).filter((g) => g.rows.length);
  return { rows, groups };
}

/** One line for a row: version, source and date only when the maker's page supplied them. */
export function matterDetail(r: MatterRow): string {
  const bits = [r.version ? `Matter ${r.version}` : null, (r.basis === "maker" ? r.note : "") || null, r.checked ? `checked ${r.checked}` : "unverified"].filter(Boolean);
  return bits.join(" · ");
}

export const FIRMWARE_RULE = "Check the maker's app for a firmware update before you pair, and again if pairing fails.";

/** Plain-text version for Copy list. */
export function matterLines(v: MatterView): string[] {
  if (!v.rows.length) return [];
  const lines = ["Matter and firmware", "", FIRMWARE_RULE, ""];
  for (const g of v.groups) {
    lines.push(`${g.title}:`);
    for (const r of g.rows) lines.push(`  - ${r.quantity > 1 ? `${r.quantity} × ` : ""}${r.productName} (${r.roomName}): ${matterDetail(r)}`);
    lines.push("");
  }
  return lines;
}
