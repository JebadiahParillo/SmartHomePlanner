import type { Guide, Slot } from "@shp/engine";

/** Where one item is on its way from the shopping list to working in the home. */
export type Status = "to-buy" | "bought" | "installed" | "paired";
/** slotId → status. An item with no entry is still "to buy". */
export type Progress = Record<string, Status>;

export const STATUSES: Array<{ id: Status; label: string }> = [
  { id: "to-buy", label: "To buy" },
  { id: "bought", label: "Bought" },
  { id: "installed", label: "Installed" },
  { id: "paired", label: "Paired" },
];
const RANK: Record<Status, number> = { "to-buy": 0, bought: 1, installed: 2, paired: 3 };

export const statusOf = (p: Progress, slotId: string): Status => p[slotId] ?? "to-buy";

export function setStatus(p: Progress, slotId: string, status: Status): Progress {
  const { [slotId]: _old, ...rest } = p;
  return status === "to-buy" ? rest : { ...rest, [slotId]: status };
}

/** How many of these items have reached each stage (or gone past it). */
export function roomProgress(slots: Slot[], p: Progress) {
  const reached = (s: Status) => slots.filter((x) => RANK[statusOf(p, x.id)] >= RANK[s]).length;
  return { total: slots.length, bought: reached("bought"), installed: reached("installed"), paired: reached("paired") };
}

/** Items you have not bought yet. */
export const stillToBuy = (slots: Slot[], p: Progress): Slot[] => slots.filter((s) => statusOf(p, s.id) === "to-buy");

/** The last step in a device's connection guide is its "test it" line. */
export function testLine(guide: Guide, slotId: string): string | null {
  return guide.devices.find((d) => d.slotId === slotId)?.steps.at(-1) ?? null;
}
