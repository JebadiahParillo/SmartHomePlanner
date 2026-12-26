import type { PlanResult } from "@shp/engine";
import incentives from "../../../../data/incentives.json";
import type { PickSummary } from "./picks";

export interface Program {
  id: string;
  name: string;
  /** What the linked page says, in our words. */
  claim: string;
  /** Device classes the program may cover. */
  classes: string[];
  url: string;
  /** Query parameter that takes a ZIP, only if someone confirmed the page reads it. */
  zipParam: string | null;
  /** Date someone opened `url` and confirmed `claim`. Null: not checked yet. */
  checked: string | null;
}

export const PROGRAMS: Program[] = incentives.programs;

/** A rebate the person typed in from the program's own page. We never fill one in for them. */
export interface Entered {
  perDevice: number;
  /** Date they entered it. */
  on: string;
}
export type EnteredRebates = Record<string, Entered>;

export const isZip = (s: string): boolean => /^\d{5}$/.test(s);

/** The program's page, with the ZIP added only where the page is known to take one. The ZIP is only sent if the person clicks. */
export function finderUrl(p: Program, zip: string): string {
  if (!p.zipParam || !isZip(zip)) return p.url;
  return `${p.url}?${p.zipParam}=${zip}`;
}

export interface EligibleProgram {
  program: Program;
  slotIds: string[];
  devices: number;
}

/** Programs that might cover something in this plan, with the picked items they might cover. */
export function eligiblePrograms(result: PlanResult, summary: PickSummary): EligibleProgram[] {
  const rows: EligibleProgram[] = [];
  for (const program of PROGRAMS) {
    const slots = result.slots.filter((s) => s.deviceClass && program.classes.includes(s.deviceClass) && summary.picks.has(s.id));
    if (slots.length) rows.push({ program, slotIds: slots.map((s) => s.id), devices: slots.reduce((n, s) => n + s.quantity, 0) });
  }
  return rows;
}

const round = (n: number) => Math.round(n * 100) / 100;

export interface Net {
  rebates: number;
  net: number;
  lines: Array<{ program: Program; devices: number; amount: number; on: string }>;
}

/**
 * The one-time total after the rebates the person entered. Null if they entered none that apply.
 * A rebate can't exceed what the covered items cost, and a device is only counted against one program.
 */
export function netOfRebates(result: PlanResult, summary: PickSummary, entered: EnteredRebates): Net | null {
  const lines: Net["lines"] = [];
  const used = new Set<string>();
  for (const row of eligiblePrograms(result, summary)) {
    const e = entered[row.program.id];
    if (!e || !Number.isFinite(e.perDevice) || e.perDevice <= 0) continue;
    let devices = 0;
    let cost = 0;
    for (const id of row.slotIds) {
      if (used.has(id)) continue;
      used.add(id);
      const slot = result.slots.find((s) => s.id === id)!;
      devices += slot.quantity;
      cost += summary.picks.get(id)!.lineTotal;
    }
    if (!devices) continue;
    lines.push({ program: row.program, devices, amount: round(Math.min(e.perDevice * devices, cost)), on: e.on });
  }
  if (!lines.length) return null;
  const rebates = round(lines.reduce((n, l) => n + l.amount, 0));
  return { rebates, net: Math.max(0, round(summary.total - rebates)), lines };
}

/** Shown next to the ZIP box. Must match what the link really does. */
export const ZIP_NOTE =
  "Your ZIP is saved in this browser only, and is not in share links or exports. But the ENERGY STAR link includes it: when you open that link, ENERGY STAR receives your ZIP like any website you visit. Leave the box empty to open the page without it.";
