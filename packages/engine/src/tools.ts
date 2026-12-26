import { defaultCatalog } from "./catalog";
import type { Catalog } from "./schema";
import { ELECTRICIAN_MESSAGE, type PlanResult } from "./types";

export interface ToolItem {
  item: string;
  /** True only when every device that needs it lists it as optional. */
  optional: boolean;
  /** Names of the device types in this plan that need it. */
  usedFor: string[];
}
export interface ToolsAndSupplies {
  items: ToolItem[];
  /** Set when any device goes in a wall box or on the mains. */
  safetyNote: string | null;
}

/** Tools and supplies for the device types in the plan, required ones first. */
export function toolsAndSupplies(result: PlanResult, catalog: Catalog = defaultCatalog): ToolsAndSupplies {
  const classes = new Map(catalog.deviceClasses.map((c) => [c.id, c]));
  const items = new Map<string, ToolItem>();
  let wall = false;
  for (const s of result.slots) {
    const cls = s.deviceClass ? classes.get(s.deviceClass) : undefined;
    if (!cls) continue;
    if (s.installType === "permanent" && cls.isWallSwitch) wall = true;
    for (const t of cls.tools) {
      const have = items.get(t.item);
      if (!have) items.set(t.item, { item: t.item, optional: t.optional, usedFor: [cls.name] });
      else {
        have.optional &&= t.optional;
        if (!have.usedFor.includes(cls.name)) have.usedFor.push(cls.name);
      }
    }
  }
  const list = [...items.values()].sort((a, b) => Number(a.optional) - Number(b.optional));
  const mains = result.offerings.some((o) => o.recommended && o.installType === "permanent" && o.power === "mains");
  return {
    items: list,
    safetyNote: wall || mains ? `Turn the power off at the breaker before you open any wall box or switch, and check it is off with a voltage tester. ${ELECTRICIAN_MESSAGE}` : null,
  };
}
