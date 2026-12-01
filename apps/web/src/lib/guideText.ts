import { buildGuide, type Guide, type PlanResult } from "@shp/engine";
import type { PickSummary } from "./picks";

/** The connection guide for the devices the user picked (not just the recommended ones). */
export function guideFor(result: PlanResult, summary: PickSummary): Guide {
  const chosen: Record<string, string> = {};
  for (const [slotId, pick] of summary.picks) chosen[slotId] = pick.offering.productId;
  return buildGuide(result, undefined, chosen);
}

/** Plain-text version for Copy list. */
export function guideLines(guide: Guide): string[] {
  const lines = ["How to connect everything", ""];
  if (guide.hubs.length) {
    lines.push("Hubs (set these up first):");
    for (const h of guide.hubs) {
      lines.push(`  ${h.name}`);
      h.steps.forEach((s, i) => lines.push(`    ${i + 1}. ${s}`));
    }
    lines.push("");
  }
  for (const room of guide.rooms) {
    lines.push(`${room.roomName}:`);
    for (const d of guide.devices.filter((x) => x.roomId === room.roomId)) {
      lines.push(`  ${d.name}`);
      d.steps.forEach((s, i) => lines.push(`    ${i + 1}. ${s}`));
    }
    lines.push("  Checklist:");
    for (const c of room.checklist) lines.push(`    [ ] ${c}`);
    lines.push("");
  }
  return lines;
}
