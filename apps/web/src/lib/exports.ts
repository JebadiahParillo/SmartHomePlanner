import type { Home, PlanResult } from "@shp/engine";
import { fromParts, type SharedPlan } from "./share";
import { hasBans, type Bans } from "./expert";
import type { Pick, PickSummary } from "./picks";
import type { PriceSnapshot } from "./snapshot";
import { LINK_TYPE, buyLink } from "./shopping";

/** Everything the three exports are built from. */
export interface ExportInput {
  home: Home;
  ecosystemId: string;
  secondEcosystemId?: string | null;
  tier: number;
  fewestHubs: boolean;
  overrides: Record<string, string>;
  bans?: Bans;
  result: PlanResult;
  summary: PickSummary;
  /** The store price file, when the site has one; it gives the buy links. */
  snapshot?: PriceSnapshot | null;
}

const PRICE_TYPE: Record<Pick["priceSource"], string> = { example: "Example", store: "Store price", yours: "Your price" };
const num = (n: number) => String(Math.round(n * 100) / 100);

/** Quote a CSV cell, and stop a spreadsheet from running one that starts like a formula. */
function cell(v: string | number): string {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const row = (...v: Array<string | number>) => v.map(cell).join(",");

/** Shopping list that opens in a spreadsheet. Prices that are not real quotes say so on every row. */
export function csvList({ result, summary, snapshot = null }: ExportInput): string {
  const lines = [row("Room", "Item", "Brand", "Quantity", "Unit price (USD)", "Line total (USD)", "Price type", "Install", "Buy link", "Link type")];
  for (const h of summary.hubs) {
    const l = buyLink({ id: h.hubId, name: h.name }, snapshot);
    lines.push(row("Whole home", h.name, "", 1, num(h.price), num(h.price), "Example", "", l.url, LINK_TYPE[l.kind]));
  }
  for (const s of result.slots) {
    const p = summary.picks.get(s.id);
    if (!p) {
      lines.push(row(s.roomName, `${s.needLabel} (nothing found)`, "", s.quantity, "", "", "", "", "", ""));
      continue;
    }
    const l = buyLink({ id: p.offering.productId, name: p.offering.name, datasheet: p.offering.datasheet }, snapshot);
    lines.push(row(s.roomName, p.offering.name, p.offering.brand, s.quantity, num(p.unitPrice), num(p.lineTotal), PRICE_TYPE[p.priceSource], p.offering.installType, l.url, LINK_TYPE[l.kind]));
  }
  lines.push(row("", "Total", "", "", "", num(summary.total), "Example prices are not quotes", "", "", ""));
  return lines.join("\r\n") + "\r\n";
}

const FORMAT = "smart-home-planner";

/** The plan as a file that can be opened again, plus a readable list of what was picked. */
export function planJson({ home, ecosystemId, secondEcosystemId, tier, fewestHubs, overrides, bans, result, summary }: ExportInput): string {
  const items = result.slots.flatMap((s) => {
    const p = summary.picks.get(s.id);
    return p
      ? [{ room: s.roomName, need: s.needLabel, quantity: s.quantity, productId: p.offering.productId, name: p.offering.name, brand: p.offering.brand, unitPrice: p.unitPrice, lineTotal: p.lineTotal, priceType: p.priceSource, install: p.offering.installType }]
      : [];
  });
  const data = {
    format: FORMAT,
    version: 1,
    note: "Prices marked example are placeholders, not quotes.",
    plan: { home, ecosystemId, ...(secondEcosystemId ? { secondEcosystemId } : {}), tier, fewestHubs, overrides, ...(hasBans(bans) ? { bans } : {}) },
    hubs: summary.hubs.map((h) => ({ hubId: h.hubId, name: h.name, price: h.price })),
    items,
    total: summary.total,
  };
  return JSON.stringify(data, null, 2) + "\n";
}

/** Reads a file made by planJson. Only the `plan` part is trusted and re-checked. */
export function parsePlanJson(text: string): { ok: true; plan: SharedPlan } | { ok: false; message: string } {
  const bad = { ok: false as const, message: "That file isn't a Smart Home Planner plan." };
  try {
    const d = JSON.parse(text) as { format?: unknown; version?: unknown; plan?: { home?: unknown; ecosystemId?: unknown; tier?: unknown; fewestHubs?: unknown; overrides?: unknown; bans?: unknown; secondEcosystemId?: unknown } };
    if (d?.format !== FORMAT || d.version !== 1 || !d.plan) return bad;
    const r = fromParts({ h: d.plan.home, e: d.plan.ecosystemId, t: d.plan.tier, f: d.plan.fewestHubs, o: d.plan.overrides, b: d.plan.bans, s: d.plan.secondEcosystemId });
    return r.ok ? r : bad;
  } catch {
    return bad;
  }
}

const INTEGRATION: Record<string, string> = {
  zigbee: "Zigbee: add the ZHA integration (or Zigbee2MQTT) and a Zigbee coordinator",
  zwave: "Z-Wave: add the Z-Wave integration and a Z-Wave stick",
  thread: "Thread: add the Matter and Thread integrations; you need a Thread border router",
  "matter-wifi": "Matter: add the Matter integration and scan each device's code",
  "homekit-wifi": "HomeKit device: add the HomeKit Device integration",
  wifi: "Wi-Fi: add each brand's own integration (it is found automatically in Settings > Devices)",
  "vendor-rf": "Brand radio: add the brand's own hub integration",
};

/** A commented starter for Home Assistant: rooms to make as areas and devices to name. It holds no secrets. */
export function haStarter({ home, result, summary }: ExportInput): string {
  const q = (s: string) => JSON.stringify(s);
  const out = [
    `# Home Assistant starter for ${home.name}, made by Smart Home Planner.`,
    "# It holds nothing private: no logins and no keys.",
    "#",
    "# STILL MANUAL (Home Assistant cannot be set up from this file alone):",
    "#  1. Create each area below in Settings > Areas, labels & zones.",
    "#  2. Add each integration listed below in Settings > Devices & services.",
    "#  3. Pair each device, then rename it and assign its area as suggested.",
    "#  4. Set your own location, time zone and units in Settings > System > General.",
    "",
    "homeassistant:",
    `  name: ${q(home.name)}`,
    "",
    "# Areas to create:",
    ...[...new Set(result.slots.map((s) => s.roomName))].map((n) => `#   - ${n}`),
    "",
  ];
  const radios = new Set<string>();
  const byRoom = new Map<string, string[]>();
  for (const s of result.slots) {
    const p = summary.picks.get(s.id);
    if (!p) continue;
    radios.add(p.offering.protocolUsed);
    const list = byRoom.get(s.roomName) ?? [];
    for (let i = 1; i <= s.quantity; i++) {
      const label = s.quantity > 1 ? `${s.needLabel} ${i}` : s.needLabel;
      list.push(`#   - ${s.roomName} ${label}  (${p.offering.name})`);
    }
    byRoom.set(s.roomName, list);
  }
  out.push("# Devices to name, by area:");
  for (const [room, list] of byRoom) out.push(`# ${room}:`, ...list);
  out.push("", "# Integrations to add:");
  for (const r of radios) out.push(`#   - ${INTEGRATION[r] ?? r}`);
  for (const h of summary.hubs) out.push(`#   - Hub: ${h.name}`);
  out.push("");
  return out.join("\n");
}
