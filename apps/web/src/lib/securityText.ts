import { defaultCatalog, securityPlan, SECURITY_DISCLAIMER, type PlanResult, type SecurityPlan } from "@shp/engine";
import type { PickSummary } from "./picks";

/** The security parts in the picked products, or null when the plan has none. */
export function securityFor(result: PlanResult, summary: PickSummary): SecurityPlan | null {
  const rows = result.slots.flatMap((s) => {
    const pick = summary.picks.get(s.id);
    return pick ? [{ slotId: s.id, roomName: s.roomName, productId: pick.offering.productId, quantity: s.quantity }] : [];
  });
  const unfilled = (["siren", "keypad"] as const).filter((k) => result.slots.some((s) => s.needId === `alarm-${k}` && !summary.picks.has(s.id)));
  return securityPlan(rows, defaultCatalog, undefined, { unfilled });
}

const SUPPORT = { yes: "works with it", no: "does not work with it", "not checked": "not checked" } as const;
export const supportLabel = (s: keyof typeof SUPPORT) => SUPPORT[s];

/** Lines for the copied list. Monthly fees are listed apart and say they are outside the total. */
export function securityLines(s: SecurityPlan): string[] {
  const c = s.counts;
  const lines = ["Security parts:", `  - ${c.entrySensors} door/window sensor(s), ${c.keypads} keypad(s), ${c.sirens} siren(s), ${c.cameras} camera(s)/doorbell(s).`];
  for (const g of s.gaps) lines.push(`  - Missing: ${g}`);
  for (const m of s.monitoring) {
    lines.push(`  - ${m.brand} ${m.name}: $${m.monthly} a month (maker's page, checked ${m.checked}). Ongoing, not in the one-time total.`);
    for (const cam of m.cameras) lines.push(`      ${cam.name}: ${SUPPORT[cam.support]}`);
  }
  lines.push(`  ${s.monitoringNote}`, `  ${SECURITY_DISCLAIMER}`);
  return lines;
}
