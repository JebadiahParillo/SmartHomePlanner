import type { MeshAdvice, MeshFact } from "@shp/engine";
import { money } from "../components/controls";

/** Where a rule's number comes from, in words. */
export function sourceLabel(f: MeshFact): string {
  if (!f.source) return f.basis === "spec" ? "Spec, source missing" : "Rule of thumb, no source";
  return f.checked ? `${f.basis === "spec" ? "Spec" : "Rule of thumb"}, checked ${f.checked}` : `${f.basis === "spec" ? "Spec" : "Rule of thumb"}, source not yet checked`;
}

/** Lines for the copied list and the printout. Empty when no Thread, Zigbee or Z-Wave device is in the plan. */
export function meshLines(a: MeshAdvice): string[] {
  if (!a.protocols.length) return [];
  const lines = ["Mesh coverage (approximate):"];
  for (const p of a.protocols) lines.push(`  - ${p.label}: ${p.reason}`);
  for (const r of a.repeaters) lines.push(`  - ${r.quantity} × ${r.name}: ${money(r.lineTotal)} (example price; ${r.kind === "border-router" ? "extra border router" : "repeater"}, not in the total above)`);
  lines.push(`  ${a.disclaimer}`);
  return lines;
}
